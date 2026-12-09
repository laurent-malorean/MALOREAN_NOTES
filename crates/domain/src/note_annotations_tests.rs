use super::*;
use crate::search::SearchQuery;

const ANNOTATED: &str =
    "# Courses\n\nLe ==devis de mars==[^a-7k2q] est refusé.\n\n[^a-7k2q]: Vérifier le délai\n";

fn note(path: &str, content: &str) -> NoteSummary {
    NoteSummary::new(NotePath::parse(path).unwrap(), content, Modified(0))
}

fn query(text: &str) -> SearchQuery {
    SearchQuery::parse(text).unwrap()
}

#[test]
fn an_ordinary_note_is_indexed_without_annotations_then_with_their_texts() {
    let summary = note("courses.md", ANNOTATED);
    assert_eq!(
        summary.indexed_text(ANNOTATED),
        "# Courses\n\nLe devis de mars est refusé.\n\n\nVérifier le délai"
    );
    assert_eq!(
        summary.text_without_annotations(ANNOTATED),
        "# Courses\n\nLe devis de mars est refusé.\n\n"
    );
}

#[test]
fn the_text_returned_with_a_result_stays_the_written_text() {
    let summary = note("courses.md", ANNOTATED);
    assert_eq!(summary.searched_text(ANNOTATED), ANNOTATED);
}

#[test]
fn a_note_that_is_not_ordinary_is_never_read_for_annotations() {
    let content = "---\ntype: cahier-de-recherche\n---\n# Labo\n\n==x==[^a-1111] [[Plan]]\n\n[^a-1111]: texte\n";
    let notebook = note("labo.md", content);
    assert_eq!(notebook.content_type(), ContentType::ResearchNotebook);
    assert_eq!(
        notebook.indexed_text(content),
        notebook.searched_text(content)
    );
    assert_eq!(notebook.text_without_annotations(content), content);
    assert_eq!(notebook.indexed_links(content), indexed_links(content));
    let found = notebook.found_in(&query("texte"), content).unwrap();
    assert_eq!(found.annotation, None);
    assert_eq!(found.matches, 1);
    assert_eq!(found.excerpt, search(&query("texte"), content).unwrap());
    assert_eq!(
        notebook
            .found_in(&query("a-1111"), content)
            .unwrap()
            .matches,
        2
    );
}

#[test]
fn an_ordinary_note_is_found_in_its_text_or_in_an_annotation() {
    let summary = note("courses.md", ANNOTATED);
    assert_eq!(summary.found_in(&query("a-7k2q"), ANNOTATED), None);
    assert_eq!(summary.found_in(&query("=="), ANNOTATED), None);
    let in_annotation = summary.found_in(&query("délai"), ANNOTATED).unwrap();
    assert_eq!(
        in_annotation.annotation.as_deref(),
        Some("Vérifier le délai")
    );
    let in_text = summary.found_in(&query("devis"), ANNOTATED).unwrap();
    assert_eq!(in_text.annotation, None);
}

#[test]
fn the_links_of_an_ordinary_note_are_read_without_the_text_of_its_annotations() {
    let content =
        "# A\n\nVoir ==[[Plan]] ici==[^a-1111] et [[Courses]].\n\n[^a-1111]: voir [[Autre note]]\n";
    let summary = note("a.md", content);
    let targets: Vec<String> = summary
        .indexed_links(content)
        .into_iter()
        .map(|(target, _)| target)
        .collect();
    assert_eq!(targets, ["Courses", "Plan"]);
}

#[test]
fn a_link_written_in_a_passage_stays_a_link() {
    let content = "# A\n\n==[[Plan]]==[^a-1111]\n\n[^a-1111]: texte\n";
    let links = note("a.md", content).indexed_links(content);
    assert_eq!(links, [("Plan".to_owned(), "plan".to_owned())]);
}
