//! La concordance entre les outils publiés et les essais d'attaque : ajouter un outil, ou un champ,
//! sans que l'attaque le couvre fait échouer la barrière. La liste des outils et de leurs champs
//! vient du catalogue que le serveur publie, jamais d'une liste recopiée ici.

use std::collections::BTreeSet;

use crate::atelier::Workshop;
use crate::champs::{Kind, classified_names, fields_of};
use crate::exceptions;

/// Les outils publiés, avec le nom de chacun de leurs champs.
fn published() -> Vec<(String, Vec<String>)> {
    Workshop::new()
        .tools()
        .iter()
        .map(|tool| {
            let name = tool["name"].as_str().unwrap_or_default().to_owned();
            let fields = fields_of(tool).into_iter().map(|f| f.name).collect();
            (name, fields)
        })
        .collect()
}

#[test]
fn every_field_of_every_published_tool_is_classified_for_the_attack() {
    let unknown: Vec<String> = published()
        .into_iter()
        .flat_map(|(tool, fields)| {
            fields
                .into_iter()
                .filter(|field| crate::champs::kind_of(field).is_none())
                .map(move |field| format!("{tool}.{field}"))
        })
        .collect();
    assert!(
        unknown.is_empty(),
        "champs que personne n'a classés dans `champs.rs` (ils désignent un contenu, un nom, une adresse ou rien) : {unknown:?}"
    );
}

#[test]
fn no_classified_field_is_left_that_no_published_tool_has() {
    let used: BTreeSet<String> = published()
        .into_iter()
        .flat_map(|(_, fields)| fields)
        .collect();
    let stale: Vec<&str> = classified_names()
        .filter(|name| !used.contains(*name))
        .collect();
    assert!(
        stale.is_empty(),
        "champs classés dans `champs.rs` qu'aucun outil publié n'a plus : {stale:?}"
    );
}

#[test]
fn a_path_a_name_or_an_address_is_text_so_the_attack_reaches_it() {
    let missed: Vec<String> = Workshop::new()
        .tools()
        .iter()
        .flat_map(|tool| {
            let name = tool["name"].as_str().unwrap_or_default().to_owned();
            fields_of(tool)
                .into_iter()
                .filter(|field| {
                    !field.text
                        && field
                            .kind
                            .is_some_and(|kind| !matches!(kind, Kind::Free | Kind::Reference))
                })
                .map(move |field| format!("{name}.{}", field.name))
        })
        .collect();
    assert!(
        missed.is_empty(),
        "chemins, noms ou adresses qui ne sont pas du texte : l'attaque ne les atteint pas (seule une référence peut être un nombre : rang, jour) : {missed:?}"
    );
}

#[test]
fn a_tool_with_a_field_to_attack_exists_and_the_matrix_has_work_to_do() {
    let attackable = published_attackable();
    assert!(
        attackable.len() >= 60,
        "trop peu d'outils attaquables : {}",
        attackable.len()
    );
}

/// Les outils qui ont au moins un champ texte à attaquer.
fn published_attackable() -> Vec<String> {
    Workshop::new()
        .tools()
        .iter()
        .filter(|tool| {
            fields_of(tool)
                .iter()
                .any(|f| f.text && f.kind.is_some_and(|kind| kind != Kind::Free))
        })
        .map(|tool| tool["name"].as_str().unwrap_or_default().to_owned())
        .collect()
}

#[test]
fn every_exception_names_a_published_tool_and_one_of_its_attacked_fields_with_a_reason() {
    let published = published();
    let mut wrong = Vec::new();
    for exception in exceptions::all() {
        let known = published
            .iter()
            .find(|(tool, _)| *tool == exception.tool)
            .is_some_and(|(_, fields)| fields.contains(&exception.field));
        let attacked =
            crate::champs::kind_of(&exception.field).is_some_and(|kind| kind != Kind::Free);
        if !known || !attacked || exception.reason.len() < 20 {
            wrong.push(format!("{} | {}", exception.tool, exception.field));
        }
    }
    assert!(
        wrong.is_empty(),
        "exceptions périmées ou sans raison dans `exceptions.txt` : {wrong:?}"
    );
}

#[test]
fn no_published_tool_writes_outside_the_workspace_by_a_destination_of_its_own() {
    // Une exportation n'a pas d'outil (décision 0147) : l'emplacement vient de la fenêtre
    // d'enregistrement de l'utilisateur, jamais d'un argument d'IA. Un outil ou un champ qui
    // porterait une destination doit être pensé et essayé (`exports.rs`) avant d'exister.
    const FORBIDDEN: [&str; 6] = [
        "destination",
        "export",
        "output",
        "target_path",
        "save_as",
        "dest",
    ];
    let found: Vec<String> = published()
        .into_iter()
        .flat_map(|(tool, fields)| {
            let tool_itself = FORBIDDEN
                .iter()
                .any(|word| tool.contains(word))
                .then(|| tool.clone());
            let in_fields = fields
                .into_iter()
                .filter(|field| FORBIDDEN.iter().any(|word| field.contains(word)))
                .map(move |field| format!("{tool}.{field}"));
            tool_itself.into_iter().chain(in_fields).collect::<Vec<_>>()
        })
        .collect();
    assert!(
        found.is_empty(),
        "outil ou champ qui porte une destination : {found:?}"
    );
}
