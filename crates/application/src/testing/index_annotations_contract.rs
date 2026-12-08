//! Le contrat des annotations dans l'index des mots : joué à l'identique sur l'index en mémoire et
//! sur le vrai. L'index range le texte sans annotations puis le texte de chaque annotation : ni
//! identifiant, ni marque, ni définition n'est cherché (`doc/specs/annotations.md`, § 2.4).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::search::SearchQuery;
use domain::{ContentType, Modified, NotePath};

use crate::{IndexedNote, NoteIndex, NoteStamp};

const MODEL: &str = "# Courses\n\nLe client a refusé le ==devis de mars==[^a-7k2q] pour des raisons de budget.\n\n[^a-7k2q]: Vérifier le délai\n";

fn note(name: &str, content: &str) -> IndexedNote {
    IndexedNote {
        stamp: NoteStamp {
            path: NotePath::parse(name).unwrap(),
            modified: Modified(1),
            size: content.len() as u64 + 1,
        },
        content: content.to_owned(),
    }
}

/// Les notes que l'index trouve pour `query`, triées.
fn found(index: &impl NoteIndex, query: &str) -> Vec<String> {
    let query = SearchQuery::parse(query).unwrap();
    let mut paths: Vec<String> = index
        .search(&query, &ContentType::ALL)
        .unwrap()
        .into_iter()
        .map(|(note, _)| note.path().to_path())
        .collect();
    paths.sort();
    paths
}

/// Joue le contrat des annotations ; `empty_index` fabrique un index vide à chaque appel.
pub fn index_annotations_contract<I: NoteIndex>(empty_index: impl Fn() -> I) {
    the_identifier_and_the_marks_are_not_searched(&empty_index());
    the_text_of_an_annotation_is_searched_like_the_text_of_the_note(&empty_index());
    a_passage_is_searched_without_its_marks(&empty_index());
    a_result_gives_back_the_written_text(&empty_index());
    a_changed_or_removed_annotation_is_searched_no_more(&empty_index());
    what_is_not_an_annotation_is_searched_as_written(&empty_index());
}

fn the_identifier_and_the_marks_are_not_searched(index: &impl NoteIndex) {
    index.put(&[note("a.md", MODEL)]).unwrap();
    for query in ["7k2q", "a-7k2q", "==", "[^a-7k2q]"] {
        assert!(found(index, query).is_empty(), "{query}");
    }
}

fn the_text_of_an_annotation_is_searched_like_the_text_of_the_note(index: &impl NoteIndex) {
    index.put(&[note("a.md", MODEL)]).unwrap();
    assert_eq!(found(index, "délai"), ["a.md"]);
    assert_eq!(found(index, "verifier"), ["a.md"]);
    assert_eq!(found(index, "VÉRIFIER le"), ["a.md"]);
    assert_eq!(found(index, "devis délai"), ["a.md"]);
    assert!(found(index, "délai introuvable").is_empty());
}

fn a_passage_is_searched_without_its_marks(index: &impl NoteIndex) {
    index.put(&[note("a.md", MODEL)]).unwrap();
    assert_eq!(found(index, "mars pour des"), ["a.md"]);
    assert_eq!(found(index, "devis budget"), ["a.md"]);
}

fn a_result_gives_back_the_written_text(index: &impl NoteIndex) {
    index.put(&[note("a.md", MODEL)]).unwrap();
    let query = SearchQuery::parse("délai").unwrap();
    let found = index.search(&query, &ContentType::ALL).unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].1, MODEL);
}

fn a_changed_or_removed_annotation_is_searched_no_more(index: &impl NoteIndex) {
    index.put(&[note("a.md", MODEL)]).unwrap();
    let changed = MODEL.replace("le délai", "le budget");
    index.put(&[note("a.md", &changed)]).unwrap();
    assert!(found(index, "délai").is_empty());
    assert_eq!(found(index, "budget"), ["a.md"]);
    let removed = "# Courses\n\nLe client a refusé le devis de mars pour des raisons de budget.\n";
    index.put(&[note("a.md", removed)]).unwrap();
    assert!(found(index, "vérifier").is_empty());
}

fn what_is_not_an_annotation_is_searched_as_written(index: &impl NoteIndex) {
    let content = "# Notes\n\nTexte[^1] et ==abc== fin.\n\n[^1]: source\n";
    index.put(&[note("b.md", content)]).unwrap();
    assert_eq!(found(index, "source"), ["b.md"]);
    assert_eq!(found(index, "abc"), ["b.md"]);
    assert_eq!(found(index, "=="), ["b.md"]);
    assert_eq!(found(index, "[^1]"), ["b.md"]);
    let notebook =
        "---\ntype: cahier-de-recherche\n---\n# Labo\n\n==x==[^a-1111]\n\n[^a-1111]: texte\n";
    index.put(&[note("labo.md", notebook)]).unwrap();
    assert_eq!(found(index, "a-1111"), ["labo.md"]);
}
