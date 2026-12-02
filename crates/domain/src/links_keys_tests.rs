//! Les clés des liens : un lien qui désigne un contenu a toujours la clé de son nom.

use super::*;

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn index() -> LinkIndex {
    LinkIndex::new([
        (path("courses.md"), "Courses".to_owned()),
        (path("Idées/été.md"), "Été à Lisbonne".to_owned()),
        (path("Plan du projet.canvas"), "ignoré".to_owned()),
        (path("Labo/levures.md"), "Levures".to_owned()),
    ])
    .with_notebooks([path("Labo/levures.md")])
}

#[test]
fn the_key_of_a_name_has_no_case_accent_or_extra_space() {
    let links = index();
    assert_eq!(links.key_of(&path("courses.md")).unwrap(), "courses");
    assert_eq!(
        links.key_of(&path("Idées/été.md")).unwrap(),
        "ete a lisbonne"
    );
    assert_eq!(link_keys("  ÉTÉ   à  LISBONNE "), ["ete a lisbonne"]);
}

#[test]
fn a_canvas_has_its_own_key() {
    let links = index();
    assert_eq!(
        links.key_of(&path("Plan du projet.canvas")).unwrap(),
        "canvas:plan du projet"
    );
    assert!(link_keys("plan du projet.canvas").contains(&"canvas:plan du projet".to_owned()));
    assert!(!link_keys("plan du projet").contains(&"canvas:plan du projet".to_owned()));
}

#[test]
fn an_unknown_content_has_no_key() {
    assert_eq!(index().key_of(&path("autre.md")), None);
}

#[test]
fn a_target_with_a_folder_carries_its_name_and_its_whole_text() {
    assert_eq!(link_keys("Vieux/Courses"), ["courses", "vieux/courses"]);
}

#[test]
fn a_link_to_an_entry_also_carries_the_key_of_its_notebook() {
    assert_eq!(link_keys("Levures#0007"), ["levures", "levures#0007"]);
}

#[test]
fn every_link_that_designates_a_content_carries_its_key() {
    let links = index();
    let targets = [
        "courses",
        "COURSES ",
        "Idées/Courses",
        "été à lisbonne",
        "Idées/été à lisbonne",
        "Plan du projet.canvas",
        "Levures#0007",
        "levures",
    ];
    for target in targets {
        let Some(designated) = links.resolve(target).designated().cloned() else {
            continue;
        };
        let key = links.key_of(&designated).unwrap();
        assert!(
            link_keys(target).contains(&key),
            "{target} désigne {designated:?} sans porter {key}"
        );
    }
}

#[test]
fn a_title_with_a_slash_is_found_by_its_whole_text() {
    let links = LinkIndex::new([(path("a.md"), "Oui/Non".to_owned())]);
    let designated = links.resolve("Oui/Non").designated().cloned();
    assert_eq!(designated, Some(path("a.md")));
    assert!(link_keys("Oui/Non").contains(&links.key_of(&path("a.md")).unwrap()));
}

#[test]
fn a_note_writes_all_its_links_and_an_action_only_those_of_its_notes_text_and_comments() {
    assert_eq!(
        written_targets("# A\n[[Courses]] puis [[Plan|le plan]]"),
        ["Courses", "Plan"]
    );
    let action = "---\ntype: crm-action\npersonnes: ['[[jean]]']\nnotes: ['[[Plan]]']\n---\n# Devis\n\nVoir [[Suite]].";
    assert_eq!(written_targets(action), ["Plan", "Suite"]);
}

#[test]
fn the_links_an_index_keeps_are_written_once_with_each_key() {
    assert_eq!(
        indexed_links("[[Courses]] [[courses]] [[Courses]]"),
        [
            ("Courses".to_owned(), "courses".to_owned()),
            ("courses".to_owned(), "courses".to_owned()),
        ]
    );
    assert!(indexed_links("rien").is_empty());
}
