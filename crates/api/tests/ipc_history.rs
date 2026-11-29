//! Les commandes de l'historique, appelées comme le fait l'interface : nom, arguments JSON.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

mod common;

use std::sync::Arc;

use api::Session;
use api::commands::invoke_handler;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use application::{Preferences, Workspace, WorkspaceLocation, WorkspaceName, Workspaces};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../ui/src/bridge/index.ts");

/// Une fenêtre simulée sur un espace de travail en mémoire, déjà rouvrable.
fn window(notes: &[(&str, &str)]) -> WebviewWindow<MockRuntime> {
    let preferences = FakePreferences::default();
    let first = Workspace {
        name: WorkspaceName::new("Notes").unwrap(),
        location: WorkspaceLocation::new("/Users/moi/Notes").unwrap(),
    };
    preferences
        .save_workspaces(&Workspaces::default().added(first).unwrap())
        .unwrap();
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(
            notes,
        )))),
        Arc::new(preferences),
        Arc::new(FixedClock::default()),
    );
    let app = mock_builder()
        .manage(Arc::new(session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap()
}

fn call(window: &WebviewWindow<MockRuntime>, command: &str, args: Value) -> Result<Value, Value> {
    call_raw(window, command, args).map_err(common::as_shown)
}

/// L'IPC tel qu'il part vers l'interface : une erreur est une clé de texte et ses paramètres.
fn call_raw(
    window: &WebviewWindow<MockRuntime>,
    command: &str,
    args: Value,
) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(args),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request).map(|body| body.deserialize::<Value>().unwrap())
}

#[test]
fn versions_are_kept_listed_compared_and_restored_with_the_argument_names_used_by_the_interface() {
    let window = window(&[("a.md", "# A\nancien")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    call(&window, "keep_version", json!({ "path": "a.md" })).unwrap();
    let read = call(&window, "read_note", json!({ "path": "a.md" })).unwrap();
    let args =
        json!({ "path": "a.md", "content": "# A\nnouveau", "fingerprint": read["fingerprint"] });
    call(&window, "save_note", args).unwrap();
    let listed = call(&window, "list_versions", json!({ "path": "a.md" })).unwrap();
    assert_eq!(
        listed,
        json!([{ "id": "2026-11-16 18h30", "label": "16 novembre 2026 à 18:30" }])
    );
    let version = json!({ "path": "a.md", "version": "2026-11-16 18h30" });
    let compared = call(&window, "compare_version", version.clone()).unwrap();
    assert_eq!(
        compared,
        json!([
            { "kind": "same", "text": "# A" },
            { "kind": "removed", "text": "nouveau" },
            { "kind": "added", "text": "ancien" },
        ])
    );
    let restored = call(&window, "restore_version", version).unwrap();
    assert_eq!(restored["content"], "# A\nancien");
    assert!(BRIDGE_SOURCE.contains("\"list_versions\", { path }"));
    assert!(BRIDGE_SOURCE.contains("\"compare_version\", { path, version }"));
    assert!(BRIDGE_SOURCE.contains("\"keep_version\", { path }"));
    assert!(BRIDGE_SOURCE.contains("\"restore_version\", { path, version }"));
}

#[test]
fn a_bad_version_from_the_interface_is_refused() {
    let window = window(&[("a.md", "# A")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let refused = call(
        &window,
        "restore_version",
        json!({ "path": "a.md", "version": "hier" }),
    );
    assert_eq!(
        refused.unwrap_err()["message"],
        "version invalide : « hier »"
    );
}

#[test]
fn an_error_goes_to_the_interface_as_a_text_key_and_its_parameters_never_as_a_sentence() {
    let window = window(&[("a.md", "# A")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let refused = call_raw(
        &window,
        "restore_version",
        json!({ "path": "a.md", "version": "hier" }),
    );
    assert_eq!(
        refused,
        Err(json!({ "key": "erreurs-version-invalide", "params": { "version": "hier" } }))
    );
}
