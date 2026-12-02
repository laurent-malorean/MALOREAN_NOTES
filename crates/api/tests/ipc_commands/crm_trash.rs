//! La corbeille d'un CRM, appelée comme le fait l'interface (fiche 0091).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

use std::sync::Arc;

use api::Session;
use api::commands::invoke_handler;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

fn window() -> WebviewWindow<MockRuntime> {
    window_with(&[
        ("c.md", "---\ntype: crm\n---\n# CRM1\n"),
        ("c/actions/a.md", "---\ntype: crm-action\n---\n# Action\n"),
    ])
}

fn window_with(notes: &[(&str, &str)]) -> WebviewWindow<MockRuntime> {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(
            notes,
        )))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    let app = mock_builder()
        .manage(Arc::new(session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap();
    call(
        &window,
        "add_workspace",
        json!({ "name": "Notes", "folder": "/Users/moi/Notes" }),
    )
    .unwrap();
    window
}

fn call(window: &WebviewWindow<MockRuntime>, command: &str, args: Value) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(args),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request)
        .map(|body| body.deserialize::<Value>().unwrap())
        .map_err(common::as_shown)
}

#[test]
fn a_crm_goes_to_the_trash_with_its_fiches_the_interface_asks_how_many_first() {
    let window = window();
    let count = call(&window, "crm_fiches_in_trash", json!({ "path": "c.md" })).unwrap();
    assert_eq!(count, json!(1));
    call(&window, "trash_note", json!({ "path": "c.md" })).unwrap();
    let trash = call(&window, "list_trash", json!({})).unwrap();
    assert_eq!(trash["notes"].as_array().unwrap().len(), 2);
}

#[test]
fn the_count_is_the_number_of_fiches_of_the_crm_and_zero_for_an_ordinary_note() {
    let window = window_with(&[
        ("c.md", "---\ntype: crm\n---\n# CRM1\n"),
        ("c/actions/a.md", "---\ntype: crm-action\n---\n# Action 1\n"),
        ("c/actions/b.md", "---\ntype: crm-action\n---\n# Action 2\n"),
        ("c/actions/d.md", "---\ntype: crm-action\n---\n# Action 3\n"),
        ("note.md", "# Note\n"),
    ]);
    let count = call(&window, "crm_fiches_in_trash", json!({ "path": "c.md" })).unwrap();
    assert_eq!(count, json!(3));
    let count = call(&window, "crm_fiches_in_trash", json!({ "path": "note.md" })).unwrap();
    assert_eq!(count, json!(0));
}

#[test]
fn a_crm_whose_folder_holds_an_ordinary_note_does_not_come_back_and_the_screen_says_why() {
    let window = window_with(&[
        ("Clients.md", "---\ntype: crm\n---\n# Clients\n"),
        ("Clients/actions/a.md", "---\ntype: crm-action\n---\n# A\n"),
        ("Clients/notes.md", "# Notes\n"),
    ]);
    call(&window, "trash_note", json!({ "path": "Clients.md" })).unwrap();
    let refused = call(&window, "restore_note", json!({ "path": "Clients.md" })).unwrap_err();
    assert_eq!(
        refused,
        json!({ "message": "un dossier « Clients » contient déjà des notes : choisis un autre nom pour le CRM" })
    );
    let trash = call(&window, "list_trash", json!({})).unwrap();
    assert_eq!(trash["notes"].as_array().unwrap().len(), 2);
}
