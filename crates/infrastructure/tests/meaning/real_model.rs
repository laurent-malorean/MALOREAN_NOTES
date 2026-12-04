//! Le contrat sur le VRAI petit modèle, joué à la main seulement (`#[ignore]`) : il faut que le
//! modèle soit sur ce Mac, dans le dossier des modèles de l'application ou dans le cache de
//! Hugging Face ; sinon le test échoue en le disant (il ne réussit jamais sans rien vérifier).
//! `cargo test -p infrastructure --test meaning real_ -- --ignored --nocapture`.
//! Les vecteurs de référence ont été calculés avec Python (`sentence-transformers`) sur des
//! textes neutres.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::path::{Path, PathBuf};

use application::Embedder;
use application::testing::meaning_contract::{embedder_meaning_contract, embedder_shape_contract};
use domain::{MeaningModel, MeaningVector};
use infrastructure::CandleEmbedder;
use serde_json::Value;

pub(crate) const MODEL: MeaningModel = MeaningModel::Small;

/// Le dossier est-il celui du modèle, entier (chaque fichier de la bonne taille) ?
fn is_whole(folder: &Path) -> bool {
    MODEL.files().iter().all(|info| {
        fs::metadata(folder.join(info.file().name())).is_ok_and(|m| m.len() == info.size())
    })
}

/// Le vrai modèle sur ce Mac, s'il y est : celui de l'application, sinon celui du cache de
/// Hugging Face (la révision choisie, ou n'importe quelle autre).
fn real_model_folder() -> Option<PathBuf> {
    let home = PathBuf::from(std::env::var_os("HOME")?);
    let application = home.join("Library/Application Support/com.malorean.notes/models/e5-small");
    let cache =
        home.join(".cache/huggingface/hub/models--intfloat--multilingual-e5-small/snapshots");
    let snapshots = fs::read_dir(cache)
        .into_iter()
        .flatten()
        .map(|e| e.unwrap().path());
    std::iter::once(application)
        .chain(snapshots)
        .find(|folder| is_whole(folder))
}

/// Le vrai modèle, que le test demande : il échoue, en disant où le mettre, s'il n'est pas là.
pub(crate) fn required_model_folder() -> PathBuf {
    let folder = real_model_folder();
    assert!(
        folder.is_some(),
        "le modèle E5 petit n'est ni dans le dossier des modèles de l'application ni dans le \
         cache de Hugging Face de ce Mac : le télécharger d'abord (réglages, onglet Index)"
    );
    folder.unwrap()
}

fn reference(values: &Value) -> MeaningVector {
    let numbers = values.as_array().unwrap().iter();
    MeaningVector::new(numbers.map(|n| n.as_f64().unwrap() as f32).collect()).unwrap()
}

#[test]
#[ignore = "demande le modèle E5 petit sur ce Mac (dossier des modèles de l'application ou cache de Hugging Face) ; à lancer à la main : cargo test -p infrastructure --test meaning real_ -- --ignored --nocapture"]
fn the_real_small_model_keeps_the_contracts_and_matches_the_python_vectors() {
    let folder = required_model_folder();
    let embedder = CandleEmbedder::load(MODEL, &folder).unwrap();
    embedder_shape_contract(&embedder);
    embedder_meaning_contract(&embedder);

    let data: Value = serde_json::from_str(include_str!("reference_e5_small.json")).unwrap();
    let mut segments: Vec<String> = data["segments"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s.as_str().unwrap().to_owned())
        .collect();
    segments.push("Une phrase très longue, pour dépasser la limite de 512 jetons. ".repeat(60));
    let expected = data["segment_vectors"].as_array().unwrap();
    assert_eq!(segments.len(), expected.len());
    for ((text, ours), python) in segments
        .iter()
        .zip(embedder.embed_segments(&segments).unwrap())
        .zip(expected)
    {
        let similarity = ours.similarity(&reference(python));
        assert!(similarity >= 0.999, "{similarity} pour « {} »", &text[..20]);
    }
    for (query, python) in data["queries"]
        .as_array()
        .unwrap()
        .iter()
        .zip(data["query_vectors"].as_array().unwrap())
    {
        let ours = embedder.embed_query(query.as_str().unwrap()).unwrap();
        let similarity = ours.similarity(&reference(python));
        assert!(similarity >= 0.999, "{similarity} pour la question {query}");
    }
}

/// Les mesures qui fondent le seuil de proximité (fiche 0143) : avec le vrai petit modèle, une
/// question sans rapport reste sous le seuil face à des segments qui ont du texte ; la même
/// question et le titre seul d'une fiche du CRM le dépassent, ce que le sens ne doit pas proposer.
#[test]
#[ignore = "demande le modèle E5 petit sur ce Mac (dossier des modèles de l'application ou cache de Hugging Face) ; à lancer à la main : cargo test -p infrastructure --test meaning real_ -- --ignored --nocapture"]
fn the_real_small_model_keeps_unrelated_questions_under_the_similarity_threshold() {
    let folder = required_model_folder();
    let embedder = CandleEmbedder::load(MODEL, &folder).unwrap();
    let segments: Vec<String> = [
        "Recette de la tarte aux pommes\n\nÉplucher les pommes, étaler la pâte, ajouter le sucre et le beurre, cuire quarante minutes.",
        "Liste de courses\n\nLait, œufs, farine, pommes, pain, fromage, café.",
        "Notes de réunion du lundi > Décisions\n\nPlanning : livraison repoussée d'une semaine. Budget à revoir.",
        "Voyage à Lisbonne > Jour 1\n\nArrivée en fin de matinée, tram 28 jusqu'à l'Alfama.",
    ]
    .iter()
    .map(|text| (*text).to_owned())
    .collect();
    let vectors = embedder.embed_segments(&segments).unwrap();
    let best = |question: &str| {
        let question = embedder.embed_query(question).unwrap();
        vectors
            .iter()
            .map(|vector| vector.similarity(&question))
            .fold(f32::MIN, f32::max)
    };
    let threshold = embedder.min_similarity();
    for unrelated in [
        "football",
        "déclaration d'impôts",
        "physique quantique",
        "zxqvw",
    ] {
        let score = best(unrelated);
        assert!(score < threshold, "{unrelated} : {score}");
    }
    for related in ["tarte aux pommes", "décisions prises en réunion"] {
        let score = best(related);
        assert!(score >= threshold, "{related} : {score}");
    }
    let title_only = embedder
        .embed_segments(&["CRM > Clément\n\n".to_owned()])
        .unwrap();
    let crm = embedder.embed_query("CRM").unwrap();
    assert!(title_only[0].similarity(&crm) >= threshold);
}
