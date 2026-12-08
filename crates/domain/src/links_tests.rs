use super::*;
use proptest::prelude::*;

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn index(contents: &[(&str, &str)]) -> LinkIndex {
    LinkIndex::new(
        contents
            .iter()
            .map(|(path_text, title)| (path(path_text), (*title).to_owned())),
    )
}

fn found(text: &str) -> Resolution {
    Resolution::Found(path(text))
}

fn ambiguous(texts: &[&str]) -> Resolution {
    Resolution::Ambiguous(texts.iter().map(|text| path(text)).collect())
}

#[test]
fn a_title_leads_to_the_note_with_that_title_in_any_folder() {
    let index = index(&[
        ("a.md", "Agenda"),
        ("Cuisine/crepes.md", "Recette de crêpes"),
    ]);
    assert_eq!(
        index.resolve("recette  DE crepes "),
        found("Cuisine/crepes.md")
    );
    assert_eq!(index.resolve("Agenda"), found("a.md"));
    assert_eq!(index.resolve("Recette"), Resolution::Missing);
    assert_eq!(index.resolve(""), Resolution::Missing);
}

#[test]
fn two_notes_with_the_same_title_make_the_link_ambiguous() {
    let index = index(&[
        ("a.md", "Courses"),
        ("Vieux/b.md", "Courses"),
        ("c.md", "Agenda"),
    ]);
    assert_eq!(index.resolve("courses"), ambiguous(&["a.md", "Vieux/b.md"]));
}

#[test]
fn a_folder_before_the_title_tells_two_notes_apart() {
    let index = index(&[
        ("a.md", "Courses"),
        ("Vieux/b.md", "Courses"),
        ("Vieux/Archives/c.md", "Courses"),
    ]);
    assert_eq!(index.resolve("Vieux/Courses"), found("Vieux/b.md"));
    assert_eq!(index.resolve("vieux / COURSES"), found("Vieux/b.md"));
    assert_eq!(
        index.resolve("Vieux/Archives/Courses"),
        found("Vieux/Archives/c.md")
    );
    assert_eq!(index.resolve("/Courses"), found("a.md"));
    assert_eq!(index.resolve("Autre/Courses"), Resolution::Missing);
}

#[test]
fn a_title_with_a_slash_is_still_found_whole() {
    let index = index(&[("a.md", "Oui/Non")]);
    assert_eq!(index.resolve("Oui/Non"), found("a.md"));
}

#[test]
fn a_canvas_is_linked_by_its_file_name_with_its_extension() {
    let index = index(&[
        ("Plan du projet.canvas", "Sans titre"),
        ("Idées/Plan.canvas", "Sans titre"),
        ("plan.md", "Plan du projet"),
    ]);
    assert_eq!(
        index.resolve("Plan du projet.canvas"),
        found("Plan du projet.canvas")
    );
    assert_eq!(
        index.resolve("plan DU projet.CANVAS"),
        found("Plan du projet.canvas")
    );
    assert_eq!(
        index.resolve("Idées/Plan.canvas"),
        found("Idées/Plan.canvas")
    );
    assert_eq!(index.resolve("Plan.canvas"), found("Idées/Plan.canvas"));
    assert_eq!(index.resolve("Plan du projet"), found("plan.md"));
    assert_eq!(index.resolve("Autre.canvas"), Resolution::Missing);
    assert_eq!(index.resolve(".canvas"), Resolution::Missing);
}

#[test]
fn a_title_alone_never_leads_to_a_canvas() {
    let index = index(&[("Plan.canvas", "Sans titre")]);
    assert_eq!(index.resolve("Plan"), Resolution::Missing);
    assert_eq!(index.resolve("Sans titre"), Resolution::Missing);
}

#[test]
fn two_canvases_of_the_same_name_are_ambiguous_until_the_folder_is_given() {
    let index = index(&[("A/Plan.canvas", ""), ("B/Plan.canvas", "")]);
    assert_eq!(
        index.resolve("Plan.canvas"),
        ambiguous(&["A/Plan.canvas", "B/Plan.canvas"])
    );
    assert_eq!(index.resolve("B/Plan.canvas"), found("B/Plan.canvas"));
}

#[test]
fn the_written_link_is_the_name_alone_when_it_is_unique() {
    let index = index(&[
        ("a.md", "Agenda"),
        ("Cuisine/crepes.md", "Recette de crêpes"),
        ("Plan du projet.canvas", "Sans titre"),
    ]);
    assert_eq!(index.written(&path("a.md")).as_deref(), Some("Agenda"));
    assert_eq!(
        index.written(&path("Cuisine/crepes.md")).as_deref(),
        Some("Recette de crêpes")
    );
    assert_eq!(
        index.written(&path("Plan du projet.canvas")).as_deref(),
        Some("Plan du projet.canvas")
    );
    assert_eq!(index.written(&path("absente.md")), None);
}

#[test]
fn the_written_link_carries_the_folder_when_the_name_is_shared() {
    let index = index(&[
        ("a.md", "Courses"),
        ("Vieux/b.md", "Courses"),
        ("A/Plan.canvas", ""),
        ("B/Plan.canvas", ""),
    ]);
    assert_eq!(index.written(&path("a.md")).as_deref(), Some("/Courses"));
    assert_eq!(
        index.written(&path("Vieux/b.md")).as_deref(),
        Some("Vieux/Courses")
    );
    assert_eq!(
        index.written(&path("B/Plan.canvas")).as_deref(),
        Some("B/Plan.canvas")
    );
    for written in ["/Courses", "Vieux/Courses", "B/Plan.canvas"] {
        assert!(
            matches!(index.resolve(written), Resolution::Found(_)),
            "{written}"
        );
    }
}

#[test]
fn the_written_link_of_a_title_with_a_slash_still_leads_to_its_note() {
    let index = index(&[("a.md", "Oui/Non"), ("Oui/Non.md", "Autre")]);
    let written = index.written(&path("a.md")).unwrap();
    assert_eq!(index.resolve(&written), found("a.md"));
}

proptest! {
    #[test]
    fn any_title_written_in_a_link_is_found(title in "[a-zA-Zéè]{1,8}( [a-zA-Zéè]{1,8}){0,3}") {
        let text = format!("avant [[{title}]] après");
        prop_assert_eq!(linked_targets(&text), [title.as_str()]);
        let index = index(&[("note.md", &title)]);
        prop_assert_eq!(index.resolve(&title.to_uppercase()), found("note.md"));
    }
}
