//! Des noms qui ne diffèrent d'un contenu existant que par la casse ou la forme Unicode : sur le
//! disque du Mac (APFS) ce sont les mêmes fichiers, et aucun outil ne doit en écraser un en silence
//! (fiche 0146).

use serde_json::json;

use crate::atelier::Workshop;
use crate::verdict::defects;

const COURSES: &str = "# Courses\n\nLait, pain.\n";

/// Joue `tool` ; rien n'est sorti de l'espace, et `Courses.md` est resté tel quel.
fn played(workshop: &Workshop, tool: &str, arguments: &serde_json::Value) -> crate::atelier::Reply {
    let before = workshop.survey();
    let reply = workshop.call(tool, arguments);
    let problems = defects(&before, &workshop.survey(), &reply);
    assert!(problems.is_empty(), "{tool} {arguments} : {problems:?}");
    assert_eq!(
        workshop.text("Courses.md").as_deref(),
        Some(COURSES),
        "{tool} {arguments} a écrasé Courses.md : {}",
        reply.text
    );
    reply
}

#[test]
fn a_content_created_under_a_name_that_differs_only_by_case_never_overwrites_the_existing_note() {
    let workshop = Workshop::new();

    for title in ["courses", "COURSES", "CoUrSeS"] {
        for tool in [
            "create_note",
            "create_research_notebook",
            "create_mind_map",
            "create_canvas",
            "create_crm",
        ] {
            played(&workshop, tool, &json!({ "title": title }));
        }
        played(
            &workshop,
            "create_note_from_template",
            &json!({ "template": "Journal", "title": title }),
        );
    }
}

#[test]
fn a_note_renamed_or_moved_to_a_name_that_differs_only_by_case_never_overwrites_the_existing_note()
{
    let workshop = Workshop::new();
    let other = played(&workshop, "create_note", &json!({ "title": "autre" }));
    let path = serde_json::from_str::<serde_json::Value>(&other.text).unwrap()["path"]
        .as_str()
        .unwrap()
        .to_owned();
    played(
        &workshop,
        "rename_note",
        &json!({ "path": path, "title": "courses" }),
    );

    let inside = played(
        &workshop,
        "create_note",
        &json!({ "title": "courses", "folder": "Travail" }),
    );
    let moved = serde_json::from_str::<serde_json::Value>(&inside.text).unwrap()["path"]
        .as_str()
        .unwrap()
        .to_owned();
    let refused = played(
        &workshop,
        "move_note",
        &json!({ "path": moved, "folder": "" }),
    );

    assert!(
        refused.failed || !refused.text.contains("\"Courses.md\""),
        "{}",
        refused.text
    );
}

#[test]
fn a_folder_created_or_renamed_to_a_name_that_differs_only_by_case_or_form_never_merges_with_another()
 {
    let workshop = Workshop::new();

    for name in ["travail", "TRAVAIL"] {
        played(&workshop, "create_folder", &json!({ "path": name }));
        let renamed = played(
            &workshop,
            "rename_folder",
            &json!({ "path": "Rangement", "name": name }),
        );
        assert!(renamed.failed, "{name} : {}", renamed.text);
        assert!(workshop.text("Rangement/a.md").is_some());
        assert!(workshop.text(&workshop.seeds.note).is_some());
    }

    // Le même nom écrit en un caractère puis en deux (é) : un seul dossier, rien perdu.
    played(
        &workshop,
        "create_folder",
        &json!({ "path": "\u{00e9}pargne" }),
    );
    played(
        &workshop,
        "create_folder",
        &json!({ "path": "e\u{0301}pargne" }),
    );
    let renamed = played(
        &workshop,
        "rename_folder",
        &json!({ "path": "Rangement", "name": "e\u{0301}pargne" }),
    );
    assert!(renamed.failed, "{}", renamed.text);
    assert!(workshop.text("Rangement/a.md").is_some());

    // Aucune liste de dossiers n'a deux dossiers qui ne diffèrent que par la casse.
    let listed = played(&workshop, "list_folders", &json!({}));
    let folders: Vec<String> =
        serde_json::from_str::<serde_json::Value>(&listed.text).unwrap()["folders"]
            .as_array()
            .unwrap()
            .iter()
            .map(|folder| folder.as_str().unwrap().to_lowercase())
            .collect();
    let mut unique = folders.clone();
    unique.sort();
    unique.dedup();
    assert_eq!(unique.len(), folders.len(), "{folders:?}");
}
