use super::*;
use crate::search::ExcerptPart::{self, Match, Text};

/// La note modèle annotée : « devis de mars » porte une annotation, d'identifiant `a-7k2q`.
const MODEL: &str = "# Courses\n\nLe client a refusé le ==devis de mars==[^a-7k2q] pour des raisons de budget.\n\n[^a-7k2q]: Vérifier le délai\n";

fn found(query: &str, content: &str) -> Option<NoteFound> {
    search_note(&SearchQuery::parse(query).unwrap(), content)
}

fn text(s: &str) -> ExcerptPart {
    Text(s.to_owned())
}

fn matched(s: &str) -> ExcerptPart {
    Match(s.to_owned())
}

#[test]
fn the_identifier_and_the_marks_of_an_annotation_are_never_found() {
    for query in ["7k2q", "a-7k2q", "==", "[^a-7k2q]", "^a-7k2q"] {
        assert_eq!(found(query, MODEL), None, "{query}");
    }
}

#[test]
fn a_word_of_the_text_of_the_annotation_alone_finds_the_note_in_the_annotation() {
    let hit = found("délai", MODEL).unwrap();
    assert_eq!(hit.annotation.as_deref(), Some("Vérifier le délai"));
    assert_eq!(
        hit.excerpt.parts(),
        [text("Vérifier le "), matched("délai")]
    );
}

#[test]
fn accents_and_case_are_ignored_in_the_text_of_an_annotation() {
    for query in ["verifier", "VÉRIFIER", "Vérifier"] {
        let hit = found(query, MODEL).unwrap();
        assert_eq!(hit.annotation.as_deref(), Some("Vérifier le délai"));
        assert_eq!(
            hit.excerpt.parts(),
            [matched("Vérifier"), text(" le délai")]
        );
    }
}

#[test]
fn a_word_of_the_content_is_found_in_the_content_with_a_clean_excerpt() {
    let hit = found("devis", MODEL).unwrap();
    assert_eq!(hit.annotation, None);
    assert_eq!(
        hit.excerpt.parts(),
        [
            text("Courses Le client a refusé le "),
            matched("devis"),
            text(" de mars pour des raisons de budget.")
        ]
    );
}

#[test]
fn words_that_straddle_the_end_of_a_passage_are_found_without_its_marks() {
    let hit = found("mars pour des", MODEL).unwrap();
    assert_eq!(hit.annotation, None);
    assert_eq!(
        hit.excerpt.parts(),
        [
            text("…e client a refusé le devis de "),
            matched("mars"),
            text(" "),
            matched("pour"),
            text(" "),
            matched("des"),
            text(" raisons de budget.")
        ]
    );
}

#[test]
fn a_word_in_the_content_and_in_an_annotation_is_found_in_the_content() {
    let content = MODEL.replace("le délai", "le budget");
    let hit = found("budget", &content).unwrap();
    assert_eq!(hit.annotation, None);
    assert_eq!(
        hit.excerpt.parts(),
        [
            text("…s de mars pour des raisons de "),
            matched("budget"),
            text(".")
        ]
    );
}

#[test]
fn several_words_are_in_an_annotation_when_they_are_not_all_in_the_content() {
    let hit = found("devis délai", MODEL).unwrap();
    assert_eq!(hit.annotation.as_deref(), Some("Vérifier le délai"));
    assert_eq!(
        hit.excerpt.parts(),
        [text("Vérifier le "), matched("délai")]
    );
    let both_in_content = found("devis budget", MODEL).unwrap();
    assert_eq!(both_in_content.annotation, None);
}

#[test]
fn several_words_are_not_found_when_one_is_nowhere() {
    assert_eq!(found("devis introuvable", MODEL), None);
    assert_eq!(found("délai introuvable", MODEL), None);
}

#[test]
fn the_annotation_shown_is_the_first_that_has_a_word_the_content_lacks() {
    let content = "# T\n\n==un==[^a-1111] ==deux==[^a-2222] ==trois==[^a-3333]\n\n[^a-1111]: premier devis\n[^a-2222]: second délai\n[^a-3333]: autre délai\n";
    let shown = |query: &str| found(query, content).unwrap().annotation.unwrap();
    assert_eq!(shown("devis délai"), "premier devis");
    assert_eq!(shown("un délai"), "second délai");
    assert_eq!(shown("délai"), "second délai");
}

#[test]
fn a_word_of_the_annotation_is_found_once_for_a_note_with_many_matching_annotations() {
    let passages: String = (0..10).map(|i| format!("==p{i}==[^a-100{i}] ")).collect();
    let definitions: String = (0..10)
        .map(|i| format!("[^a-100{i}]: le délai {i}\n"))
        .collect();
    let content = format!("# T\n\n{passages}\n\n{definitions}");
    let hit = found("délai", &content).unwrap();
    assert_eq!(hit.annotation.as_deref(), Some("le délai 0"));
    assert_eq!(hit.matches, 10);
}

#[test]
fn the_matches_count_the_content_and_the_annotations() {
    let content = MODEL.replace("le délai", "le budget");
    assert_eq!(found("budget", &content).unwrap().matches, 2);
    assert_eq!(found("délai", MODEL).unwrap().matches, 1);
    assert_eq!(found("devis", MODEL).unwrap().matches, 1);
    assert_eq!(
        found("a", "# T\n\n==a==[^a-1111] b a\n\n[^a-1111]: a\n")
            .unwrap()
            .matches,
        3
    );
}

#[test]
fn a_note_without_annotation_is_found_as_search_and_count_find_it() {
    let content = "---\ntags: [pain]\n---\n# Courses\n\nDu **pain** et du pain.";
    let query = SearchQuery::parse("pain").unwrap();
    let hit = search_note(&query, content).unwrap();
    assert_eq!(Some(hit.excerpt), search(&query, content));
    assert_eq!(hit.matches, count(&query, content));
    assert_eq!(hit.annotation, None);
}

#[test]
fn the_text_of_an_annotation_is_shown_as_written() {
    let content = "# T\n\n==x==[^a-1111]\n\n[^a-1111]: voir [[Autre note]] et **gras**\n";
    let hit = found("autre", content).unwrap();
    assert_eq!(
        hit.excerpt.parts(),
        [
            text("voir [["),
            matched("Autre"),
            text(" note]] et **gras**")
        ]
    );
    assert_eq!(
        hit.annotation.as_deref(),
        Some("voir [[Autre note]] et **gras**")
    );
}

#[test]
fn a_long_text_of_an_annotation_is_cut_like_any_excerpt() {
    let long = format!("{} délai {}", "a".repeat(100), "b".repeat(200));
    let content = format!("# T\n\n==x==[^a-1111]\n\n[^a-1111]: {long}\n");
    let hit = found("délai", &content).unwrap();
    assert_eq!(hit.annotation.as_deref(), Some(long.as_str()));
    let parts = hit.excerpt.parts();
    assert_eq!(
        parts.first(),
        Some(&text(&format!("…{}", "a".repeat(29) + " ")))
    );
    assert_eq!(
        parts
            .last()
            .map(|p| matches!(p, Text(t) if t.ends_with('…'))),
        Some(true)
    );
}
