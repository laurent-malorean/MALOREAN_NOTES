//! Un lien écrit dans un contenu vers un nom qu'il partage avec d'autres vise ce contenu lui-même
//! (fiche 0107).

use super::*;

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn entry(notebook: &str, number: usize) -> Resolution {
    Resolution::Entry {
        notebook: path(notebook),
        number,
    }
}

/// Deux cahiers de même titre dans un même dossier, une note qui porte aussi ce titre, et deux
/// notes de titre homonyme dans deux dossiers.
fn links() -> LinkIndex {
    LinkIndex::new([
        (path("Labo/cahier-de-recherche.md"), "Cahier".to_owned()),
        (path("Labo/cahier-de-recherche-2.md"), "Cahier".to_owned()),
        (path("Labo/autre.md"), "Autre".to_owned()),
        (path("A/idee.md"), "Idée".to_owned()),
        (path("B/idee.md"), "Idée".to_owned()),
    ])
    .with_notebooks([
        path("Labo/cahier-de-recherche.md"),
        path("Labo/cahier-de-recherche-2.md"),
    ])
}

#[test]
fn a_link_to_an_entry_written_in_a_notebook_aims_at_that_notebook_though_another_shares_its_name() {
    let links = links();
    let first = path("Labo/cahier-de-recherche.md");
    let second = path("Labo/cahier-de-recherche-2.md");
    assert_eq!(
        links.resolve_from("Cahier#0003", &first),
        entry("Labo/cahier-de-recherche.md", 3)
    );
    assert_eq!(
        links.resolve_from("Cahier#0003", &second),
        entry("Labo/cahier-de-recherche-2.md", 3)
    );
}

#[test]
fn a_link_to_oneself_without_an_entry_aims_at_the_content_that_holds_it() {
    let links = links();
    let second = path("Labo/cahier-de-recherche-2.md");
    assert_eq!(
        links.resolve_from("Cahier", &second),
        Resolution::Found(second.clone())
    );
    let idea = path("B/idee.md");
    assert_eq!(
        links.resolve_from("idée", &idea),
        Resolution::Found(idea.clone())
    );
}

#[test]
fn a_link_written_elsewhere_stays_ambiguous() {
    let links = links();
    let other = path("Labo/autre.md");
    let both = Resolution::Ambiguous(vec![
        path("Labo/cahier-de-recherche.md"),
        path("Labo/cahier-de-recherche-2.md"),
    ]);
    assert_eq!(links.resolve_from("Cahier#0003", &other), both);
    assert_eq!(links.resolve_from("Cahier", &other), both);
    assert_eq!(links.resolve("Cahier#0003"), both);
}

#[test]
fn a_note_that_is_not_a_notebook_never_receives_an_entry_of_its_own() {
    let links = links();
    // « Idée » est ambigu, et la note qui porte le lien en est une : sans cahier, pas d'entrée.
    assert_eq!(
        links.resolve_from("Idée#0001", &path("B/idee.md")),
        Resolution::Missing
    );
}

#[test]
fn a_folder_written_in_front_still_decides() {
    let links = links();
    let second = path("Labo/cahier-de-recherche-2.md");
    assert_eq!(
        links.resolve_from("Idée", &second),
        Resolution::Ambiguous(vec![path("A/idee.md"), path("B/idee.md")])
    );
    assert_eq!(
        links.resolve_from("A/Idée", &second),
        Resolution::Found(path("A/idee.md"))
    );
}

#[test]
fn without_ambiguity_the_source_changes_nothing() {
    let links = links();
    let second = path("Labo/cahier-de-recherche-2.md");
    assert_eq!(
        links.resolve_from("Autre", &second),
        Resolution::Found(path("Labo/autre.md"))
    );
    assert_eq!(links.resolve_from("Absent", &second), Resolution::Missing);
}
