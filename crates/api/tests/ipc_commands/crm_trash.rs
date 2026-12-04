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

/// Le contrat que l'écran rejoue (`ui/src/app/trash.test.ts`, `bridge.browser.test.ts`).
const CONTRACT: &str = include_str!("../../../../ui/test-support/trash-crm-contract.json");

#[test]
fn the_real_answer_for_a_crm_is_the_one_the_screen_plays_in_its_own_tests() {
    let contract: Value = serde_json::from_str(CONTRACT).unwrap();
    let notes: Vec<(&str, &str)> = contract["notes"]
        .as_object()
        .unwrap()
        .iter()
        .map(|(path, content)| (path.as_str(), content.as_str().unwrap()))
        .collect();
    let window = window_with(&notes);
    let answer = call(&window, "trash_note", contract["request"].clone()).unwrap();
    assert_eq!(answer, contract["answer"]);
    // Ce qui n'est pas dans la réponse n'a pas bougé : la note ordinaire reste à sa place.
    let in_trash = call(&window, "list_trash", json!({})).unwrap();
    assert_eq!(
        in_trash["notes"].as_array().unwrap().len(),
        contract["answer"]["moved"].as_array().unwrap().len()
    );
    let staying = call(&window, "read_note", json!({ "path": "Clients/idée.md" })).unwrap();
    assert_eq!(staying["content"], "# Idée\n");
}

#[test]
fn an_ordinary_note_and_a_crm_without_fiche_report_only_themselves() {
    let window = window_with(&[
        ("c.md", "---\ntype: crm\n---\n# C\n"),
        ("note.md", "# Note"),
    ]);
    let crm = call(&window, "trash_note", json!({ "path": "c.md" })).unwrap();
    assert_eq!(crm, json!({ "path": "c.md", "moved": ["c.md"] }));
    let note = call(&window, "trash_note", json!({ "path": "note.md" })).unwrap();
    assert_eq!(note, json!({ "path": "note.md", "moved": ["note.md"] }));
}

#[test]
fn a_refused_trashing_answers_with_an_error_and_moves_nothing() {
    let window = window();
    assert!(call(&window, "trash_note", json!({ "path": "absente.md" })).is_err());
    let trash = call(&window, "list_trash", json!({})).unwrap();
    assert!(trash["notes"].as_array().unwrap().is_empty());
}
