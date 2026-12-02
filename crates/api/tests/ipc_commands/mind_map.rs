//! Les commandes des cartes mentales, appelées comme le fait l'interface : nom, arguments
//! JSON.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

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

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/index.ts");
const GESTURE_BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/mind-map.ts");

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
fn a_mind_map_is_created_read_and_saved_with_the_argument_names_used_by_the_interface() {
    let window = window(&[("note.md", "# Note")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let created = call(
        &window,
        "create_mind_map",
        json!({ "folder": "", "title": "Projet" }),
    )
    .unwrap();
    assert_eq!(created, json!({ "path": "projet.md" }));
    let map = json!({
        "roots": [{
            "title": "Clients", "color": "bleu", "detail": ["un", "", "deux"],
            "children": [{ "title": "Artisans", "color": null, "detail": [], "children": [] }]
        }],
        "places": [{ "x": 10.5, "y": 20.0 }],
    });
    call(
        &window,
        "save_mind_map",
        json!({ "path": "projet.md", "map": map }),
    )
    .unwrap();
    assert_eq!(
        call(&window, "read_mind_map", json!({ "path": "projet.md" })).unwrap(),
        map
    );
    assert!(BRIDGE_SOURCE.contains("\"create_mind_map\", { folder, title }"));
    assert!(BRIDGE_SOURCE.contains("\"read_mind_map\", { path }"));
    assert!(BRIDGE_SOURCE.contains("\"save_mind_map\", { path, map }"));
}

#[test]
fn a_note_that_is_not_a_mind_map_is_refused() {
    let window = window(&[("note.md", "# Note")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let refused = call(&window, "read_mind_map", json!({ "path": "note.md" }));
    assert_eq!(
        refused.unwrap_err()["message"],
        "cette note n'est pas une carte mentale"
    );
}

#[test]
fn a_gesture_is_played_with_the_names_the_interface_uses_and_answers_the_map_and_the_node() {
    let window = window(&[(
        "p.md",
        "---\ntype: carte-mentale\n---\n# Projet\n\n- Clients\n  - Artisans\n",
    )]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let gestures = [
        json!({ "kind": "addChild", "node": "0", "title": "Grands comptes", "detail": "un\ndeux" }),
        json!({ "kind": "addSibling", "node": "0.0", "title": "Frère", "detail": "" }),
        json!({ "kind": "addRoot", "title": "Posé", "detail": "", "place": { "x": 5.0, "y": 6.0 } }),
        json!({ "kind": "addRoot", "title": "Sans place", "detail": "" }),
        json!({ "kind": "edit", "node": "1", "title": "Posé ici", "detail": "" }),
        json!({ "kind": "color", "node": "1", "color": "bleu" }),
        json!({ "kind": "color", "node": "1", "color": null }),
        json!({ "kind": "move", "node": "0.2", "drop": { "kind": "before", "target": "0.0" } }),
        json!({ "kind": "move", "node": "0.0", "drop": { "kind": "after", "target": "0.1" } }),
        json!({ "kind": "move", "node": "0.1", "drop": { "kind": "child", "target": "0.0" } }),
        json!({ "kind": "move", "node": "0.0.0", "drop": { "kind": "root", "place": { "x": 1.5, "y": 2.5 } } }),
        json!({ "kind": "delete", "node": "3" }),
    ];
    let nodes: Vec<Value> = gestures
        .into_iter()
        .map(|gesture| {
            let done = call(
                &window,
                "edit_mind_map",
                json!({ "path": "p.md", "gesture": gesture }),
            )
            .unwrap();
            done["node"].clone()
        })
        .collect();
    assert_eq!(
        nodes,
        [
            "0.1", "0.1", "1", "2", "1", "1", "1", "0.0", "0.1", "0.0.0", "3", "3"
        ]
        .map(Value::from)
    );
    let read = call(&window, "read_mind_map", json!({ "path": "p.md" })).unwrap();
    assert_eq!(read["roots"].as_array().unwrap().len(), 3);
    assert_eq!(read["places"][1], json!({ "x": 5.0, "y": 6.0 }));
    assert!(GESTURE_BRIDGE_SOURCE.contains("\"edit_mind_map\", { path, gesture }"));
}

#[test]
fn a_refused_gesture_says_why() {
    let window = window(&[(
        "p.md",
        "---\ntype: carte-mentale\n---\n# Projet\n\n- Clients\n",
    )]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let refused = call(
        &window,
        "edit_mind_map",
        json!({ "path": "p.md", "gesture": { "kind": "delete", "node": "4" } }),
    );
    assert!(
        refused.unwrap_err()["message"]
            .as_str()
            .unwrap()
            .starts_with("the node `4` does not exist in the map (1 node)")
    );
}
