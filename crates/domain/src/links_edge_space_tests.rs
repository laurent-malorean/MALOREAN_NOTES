//! Les liens et les noms de dossier à espace de bord (fiche 0161) : un lien ordinaire ne change pas ;
//! un lien qui précise un dossier compare les dossiers par leurs mots, donc `Matériel ` et
//! `Matériel` ne se distinguent pas par un lien.

use super::*;

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

#[test]
fn a_note_in_a_folder_with_an_edge_space_is_linked_by_its_title_like_any_other() {
    let links = LinkIndex::new([
        (path("Matériel /plan.md"), "Plan".to_owned()),
        (path(&format!("{DEEP}/ma note .md")), "Ma note".to_owned()),
    ]);
    assert_eq!(
        links.resolve("Plan"),
        Resolution::Found(path("Matériel /plan.md"))
    );
    assert_eq!(
        links.resolve("  Ma note  "),
        Resolution::Found(path(&format!("{DEEP}/ma note .md")))
    );
    assert_eq!(links.written(&path("Matériel /plan.md")).unwrap(), "Plan");
}

const DEEP: &str = "Matériel /Sous /Niveau 3 /Niveau 4 ";

#[test]
fn a_link_cannot_tell_two_folders_that_differ_by_an_edge_space() {
    let (spaced, bare) = (path("Matériel /plan.md"), path("Matériel/plan.md"));
    let links = LinkIndex::new([
        (spaced.clone(), "Plan".to_owned()),
        (bare.clone(), "Plan".to_owned()),
    ]);
    // Le nom seul est ambigu, et préciser le dossier ne départage pas : ses mots sont les mêmes.
    for target in ["Plan", "Matériel/Plan", "Matériel /Plan"] {
        assert_eq!(
            links.resolve(target),
            Resolution::Ambiguous(vec![&spaced, &bare].into_iter().cloned().collect()),
            "{target}"
        );
    }
}
