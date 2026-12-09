//! Les dossiers, appelés comme le fait l'interface : création, renommage, déplacement, et une note déplacée dans un dossier.

use crate::workspace_window::{call, error_message, ok, window};

use api::{NoteListItem, SavedNote};
use serde_json::json;

#[test]
fn folders_are_handled_with_the_argument_names_used_by_the_interface() {
    let window = window(&[("Travail/a.md", "# A")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let created: String = ok(call(
        &window,
        "create_folder",
        json!({ "parent": "", "name": "Perso" }),
    ));
    assert_eq!(created, "Perso");
    let renamed: String = ok(call(
        &window,
        "rename_folder",
        json!({ "path": "Perso", "name": "Maison" }),
    ));
    assert_eq!(renamed, "Maison");
    let moved: String = ok(call(
        &window,
        "move_folder",
        json!({ "path": "Travail", "into": "Maison" }),
    ));
    assert_eq!(moved, "Maison/Travail");
    let folders: Vec<String> = ok(call(&window, "list_folders", json!({})));
    assert_eq!(folders, ["Maison", "Maison/Travail"]);
    let notes: Vec<NoteListItem> = ok(call(
        &window,
        "list_notes",
        json!({ "folder": "Maison/Travail", "order": "modified" }),
    ));
    assert_eq!(notes[0].path, "Maison/Travail/a.md");
}

#[test]
fn a_note_is_moved_into_a_folder_by_the_names_used_by_the_interface() {
    let window = window(&[("a.md", "# Alpha"), ("Perso/b.md", "# Bêta")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let moved: SavedNote = ok(call(
        &window,
        "move_note",
        json!({ "path": "a.md", "into": "Perso" }),
    ));
    assert_eq!(moved.path, "Perso/a.md");
    let notes: Vec<NoteListItem> = ok(call(
        &window,
        "list_notes",
        json!({ "folder": "Perso", "order": "modified" }),
    ));
    let mut paths: Vec<_> = notes.into_iter().map(|n| n.path).collect();
    paths.sort();
    assert_eq!(paths, ["Perso/a.md", "Perso/b.md"]);
}

#[test]
fn moving_a_note_into_a_folder_with_a_bad_name_is_refused() {
    let window = window(&[("a.md", "# Alpha")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let error = error_message(call(
        &window,
        "move_note",
        json!({ "path": "a.md", "into": "../dehors" }),
    ));
    assert!(
        error.contains("../dehors") || error.contains(".."),
        "{error}"
    );
}
