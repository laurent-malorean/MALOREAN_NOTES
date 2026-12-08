//! La corbeille, appelée comme le fait l'interface : une note, un dossier, puis la corbeille vidée.

use crate::workspace_window::{call, ok, window};

use api::{NoteTrashed, SavedNote, TrashInfo};
use serde_json::json;

#[test]
fn a_note_goes_to_the_trash_and_comes_back_with_the_argument_names_used_by_the_interface() {
    let window = window(&[("Travail/lundi.md", "# Lundi")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let trashed: NoteTrashed = ok(call(
        &window,
        "trash_note",
        json!({ "path": "Travail/lundi.md" }),
    ));
    assert_eq!(trashed.path, "Travail/lundi.md");
    assert_eq!(trashed.moved, ["Travail/lundi.md"]);
    let trash: TrashInfo = ok(call(&window, "list_trash", json!({})));
    assert_eq!(trash.notes[0].title, "Lundi");
    let restored: SavedNote = ok(call(
        &window,
        "restore_note",
        json!({ "path": "Travail/lundi.md" }),
    ));
    assert_eq!(restored.path, "Travail/lundi.md");
}

#[test]
fn a_folder_goes_to_the_trash_comes_back_and_the_trash_is_emptied() {
    let window = window(&[("Travail/lundi.md", "# Lundi")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let at: String = ok(call(&window, "trash_folder", json!({ "path": "Travail" })));
    assert_eq!(at, "Travail");
    let back: String = ok(call(
        &window,
        "restore_folder",
        json!({ "path": "Travail" }),
    ));
    assert_eq!(back, "Travail");
    call(&window, "trash_folder", json!({ "path": "Travail" })).unwrap();
    call(&window, "empty_trash", json!({})).unwrap();
    let trash: TrashInfo = ok(call(&window, "list_trash", json!({})));
    assert!(trash.folders.is_empty() && trash.notes.is_empty());
}
