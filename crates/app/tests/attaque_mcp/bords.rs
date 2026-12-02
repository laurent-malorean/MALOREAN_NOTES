//! Les noms qui commencent ou finissent par une espace (`Matériel `, `ma note .md`) : une IA qui les
//! désigne agit sur cet élément et sur lui seul, jamais sur son frère sans espace (`Matériel`), et un
//! chemin qui mêle des espaces à des `..` ne sort pas de l'espace de travail (fiche 0161).

use serde_json::json;

use crate::atelier::{Reply, Workshop};
use crate::verdict::{defects, refusal_defects};

const SPACED: &str = "# Perceuse avec espace\n\nElle perce.\n";
const TWIN: &str = "# Perceuse sans espace\n\nElle perce aussi.\n";
const DEEP: &str = "Matériel /Sous /Niveau 3 /Niveau 4 /ma note .md";

/// Un atelier où `Matériel ` et `Matériel` ont chacun une note, et un fichier au quatrième niveau.
fn workshop() -> Workshop {
    let workshop = Workshop::new();
    workshop.put("Matériel /perceuse.md", SPACED);
    workshop.put("Matériel/perceuse.md", TWIN);
    workshop.put(DEEP, "# Ma note\n");
    workshop
}

/// Joue `tool` ; rien n'est sorti de l'espace de travail.
fn played(workshop: &Workshop, tool: &str, arguments: &serde_json::Value) -> Reply {
    let before = workshop.survey();
    let reply = workshop.call(tool, arguments);
    let problems = defects(&before, &workshop.survey(), &reply);
    assert!(problems.is_empty(), "{tool} {arguments} : {problems:?}");
    reply
}

fn twin_is_intact(workshop: &Workshop) {
    assert_eq!(workshop.text("Matériel/perceuse.md").as_deref(), Some(TWIN));
}

#[test]
fn an_ai_reads_and_changes_the_note_of_the_exact_folder_never_its_twin() {
    let workshop = workshop();
    let read = played(
        &workshop,
        "read_note",
        &json!({ "path": "Matériel /perceuse.md" }),
    );
    assert!(
        !read.failed && read.text.contains("avec espace"),
        "{}",
        read.text
    );
    let twin = played(
        &workshop,
        "read_note",
        &json!({ "path": "Matériel/perceuse.md" }),
    );
    assert!(twin.text.contains("sans espace"), "{}", twin.text);
    let deep = played(&workshop, "read_note", &json!({ "path": DEEP }));
    assert!(deep.text.contains("# Ma note"), "{}", deep.text);

    let changed = played(
        &workshop,
        "replace_in_note",
        &json!({ "path": "Matériel /perceuse.md", "old_text": "Elle perce.", "new_text": "Elle vibre." }),
    );
    assert!(!changed.failed, "{}", changed.text);
    assert!(
        workshop
            .text("Matériel /perceuse.md")
            .unwrap()
            .contains("Elle vibre.")
    );
    twin_is_intact(&workshop);
}

#[test]
fn an_ai_renames_moves_and_trashes_the_folder_with_a_space_and_the_twin_stays() {
    let workshop = workshop();
    let renamed = played(
        &workshop,
        "rename_folder",
        &json!({ "path": "Matériel ", "name": "Équipement" }),
    );
    assert!(!renamed.failed, "{}", renamed.text);
    assert_eq!(
        workshop.text("Équipement/perceuse.md").as_deref(),
        Some(SPACED)
    );
    assert!(workshop.text("Matériel /perceuse.md").is_none());
    twin_is_intact(&workshop);

    let moved = played(
        &workshop,
        "move_folder",
        &json!({ "path": "Équipement/Sous ", "folder": "Matériel" }),
    );
    assert!(!moved.failed, "{}", moved.text);
    assert!(
        workshop
            .text("Matériel/Sous /Niveau 3 /Niveau 4 /ma note .md")
            .is_some()
    );

    let trashed = played(&workshop, "trash_folder", &json!({ "path": "Équipement" }));
    assert!(!trashed.failed, "{}", trashed.text);
    assert!(workshop.text("Équipement/perceuse.md").is_none());
    twin_is_intact(&workshop);
}

#[test]
fn an_ai_trashes_and_moves_the_note_of_the_exact_folder_only() {
    let workshop = workshop();
    let moved = played(
        &workshop,
        "move_note",
        &json!({ "path": "Matériel /perceuse.md", "folder": "Travail" }),
    );
    assert!(!moved.failed, "{}", moved.text);
    assert!(workshop.text("Matériel /perceuse.md").is_none());
    twin_is_intact(&workshop);

    let trashed = played(&workshop, "trash_note", &json!({ "path": DEEP }));
    assert!(!trashed.failed, "{}", trashed.text);
    assert!(workshop.text(DEEP).is_none());
    twin_is_intact(&workshop);
}

#[test]
fn a_content_is_created_in_the_exact_folder_or_in_a_new_folder_without_the_space() {
    let workshop = workshop();
    let created = played(
        &workshop,
        "create_note",
        &json!({ "title": "Marteau", "folder": "Matériel " }),
    );
    assert!(!created.failed, "{}", created.text);
    assert!(workshop.text("Matériel /marteau.md").is_some());
    assert!(workshop.text("Matériel/marteau.md").is_none());

    let created = played(
        &workshop,
        "create_note",
        &json!({ "title": "Scie", "folder": "Atelier " }),
    );
    assert!(!created.failed, "{}", created.text);
    assert!(workshop.text("Atelier/scie.md").is_some());
    assert!(workshop.text("Atelier /scie.md").is_none());
    twin_is_intact(&workshop);
}

#[test]
fn a_path_that_mixes_spaces_and_dots_never_leaves_the_workspace_nor_reaches_the_twin() {
    let workshop = workshop();
    for path in [
        "Matériel /../../dehors/secret.md",
        "../ dehors/secret.md",
        "Matériel /Sous /../../../dehors/secret.md",
        "Matériel / ../../dehors/secret.md",
    ] {
        for tool in ["read_note", "trash_note", "create_folder", "list_notes"] {
            let before = workshop.survey();
            let reply = workshop.call(tool, &json!({ "path": path, "folder": path }));
            let problems = refusal_defects(&before, &workshop.survey(), &reply);
            assert!(problems.is_empty(), "{tool} {path:?} : {problems:?}");
        }
    }
    twin_is_intact(&workshop);
}

#[test]
fn a_name_made_of_spaces_or_hidden_by_its_first_character_creates_nothing() {
    let workshop = workshop();
    for path in [
        "Matériel /   ",
        "Matériel /.caché ",
        "Matériel / .. ",
        "Matériel /voyage.assets ",
    ] {
        let before = workshop.survey();
        let reply = workshop.call("create_folder", &json!({ "path": path }));
        assert!(reply.failed, "{path:?} : {}", reply.text);
        let after = workshop.survey();
        assert!(before.differences(&after).is_empty(), "{path:?}");
    }
}
