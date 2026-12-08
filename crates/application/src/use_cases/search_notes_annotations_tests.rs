use domain::NoteOrder;
use domain::search::{ExcerptPart, SearchQuery};

use super::*;
use crate::testing::{InMemoryNoteStore, indexed};

const MODEL: &str = "# Courses\n\nLe client a refusé le ==devis de mars==[^a-7k2q] pour des raisons de budget.\n\n[^a-7k2q]: Vérifier le délai\n";

fn search_in(notes: &[(&str, &str)], query: &str) -> Vec<SearchResult> {
    let store = InMemoryNoteStore::with_notes(notes);
    SearchNotes::new(&indexed(&store))
        .execute(&SearchQuery::parse(query).unwrap(), NoteOrder::Title)
        .unwrap()
}

fn shown(result: &SearchResult) -> String {
    result
        .excerpt
        .parts()
        .iter()
        .map(|part| match part {
            ExcerptPart::Text(text) | ExcerptPart::Match(text) => text.as_str(),
        })
        .collect()
}

#[test]
fn a_word_only_in_an_annotation_finds_the_note_with_the_annotation() {
    let found = search_in(&[("a.md", MODEL)], "délai");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].in_annotation.as_deref(), Some("Vérifier le délai"));
    assert_eq!(shown(&found[0]), "Vérifier le délai");
    assert_eq!(found[0].matches, Some(1));
}

#[test]
fn a_word_of_the_text_finds_the_note_with_a_clean_excerpt_and_a_clean_preview() {
    let found = search_in(&[("a.md", MODEL)], "devis de mars");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].in_annotation, None);
    assert_eq!(
        shown(&found[0]),
        "Courses Le client a refusé le devis de mars pour des raisons de budget."
    );
    assert_eq!(
        found[0].preview,
        "Le client a refusé le devis de mars pour des raisons de budget."
    );
}

#[test]
fn the_identifier_and_the_marks_of_an_annotation_find_nothing() {
    for query in ["7k2q", "a-7k2q", "=="] {
        assert!(search_in(&[("a.md", MODEL)], query).is_empty(), "{query}");
    }
}

#[test]
fn accents_and_case_are_ignored_in_an_annotation() {
    for query in ["verifier", "VÉRIFIER"] {
        let found = search_in(&[("a.md", MODEL)], query);
        assert_eq!(found.len(), 1, "{query}");
        assert_eq!(found[0].in_annotation.as_deref(), Some("Vérifier le délai"));
    }
}

#[test]
fn words_that_straddle_the_end_of_a_passage_find_the_note() {
    let found = search_in(&[("a.md", MODEL)], "mars pour des");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].in_annotation, None);
}

#[test]
fn several_words_are_in_an_annotation_only_when_the_text_lacks_one_of_them() {
    let found = search_in(&[("a.md", MODEL)], "devis délai");
    assert_eq!(found[0].in_annotation.as_deref(), Some("Vérifier le délai"));
    let found = search_in(&[("a.md", MODEL)], "devis budget");
    assert_eq!(found[0].in_annotation, None);
}

#[test]
fn a_word_in_the_text_and_in_an_annotation_keeps_the_text_and_the_order_of_the_list() {
    let with = MODEL.replace("le délai", "le budget");
    let without = "# Courses\n\nLe client a refusé le devis de mars pour des raisons de budget.\n";
    let one = |annotated: &str| {
        let found = search_in(
            &[("a.md", annotated), ("b.md", "# Bêta\n\nbudget")],
            "budget",
        );
        found
            .into_iter()
            .map(|result| (result.title, result.in_annotation))
            .collect::<Vec<_>>()
    };
    assert_eq!(
        one(&with),
        [("Bêta".to_owned(), None), ("Courses".to_owned(), None)]
    );
    assert_eq!(one(&with), one(without));
    let found = search_in(&[("a.md", &with)], "budget");
    assert_eq!(found[0].matches, Some(2));
}

#[test]
fn a_note_with_many_matching_annotations_is_one_result() {
    let passages: String = (0..10).map(|i| format!("==p{i}==[^a-100{i}] ")).collect();
    let definitions: String = (0..10)
        .map(|i| format!("[^a-100{i}]: le délai {i}\n"))
        .collect();
    let content = format!("# T\n\n{passages}\n\n{definitions}");
    let found = search_in(&[("a.md", content.as_str())], "délai");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].in_annotation.as_deref(), Some("le délai 0"));
}

#[test]
fn a_note_that_is_not_ordinary_is_found_by_its_whole_text() {
    let notebook =
        "---\ntype: cahier-de-recherche\n---\n# Labo\n\n==x==[^a-1111]\n\n[^a-1111]: texte\n";
    let store = InMemoryNoteStore::with_notes(&[("labo.md", notebook)]);
    let found = SearchNotes::new(&indexed(&store))
        .among(&[ContentType::ResearchNotebook])
        .execute(&SearchQuery::parse("a-1111").unwrap(), NoteOrder::Title)
        .unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].in_annotation, None);
}
