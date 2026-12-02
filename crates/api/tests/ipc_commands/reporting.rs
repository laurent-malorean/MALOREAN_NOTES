//! Les commandes du reporting de la semaine, appelées comme le fait l'interface : les noms des commandes et des
//! arguments, les champs en `camelCase`.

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
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(
            InMemoryNoteStore::with_notes(&[]),
        ))),
        Arc::new(FakePreferences::default()),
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

fn opened() -> WebviewWindow<MockRuntime> {
    let window = window();
    call(
        &window,
        "add_workspace",
        json!({ "name": "Notes", "folder": "/Users/moi/Notes" }),
    )
    .unwrap();
    window
}

#[test]
fn the_interface_reads_the_default_settings_then_chooses_others() {
    let window = opened();
    assert_eq!(
        call(&window, "reporting_settings", json!({})).unwrap(),
        json!({
            "folder": "agenda52",
            "weekStart": "monday",
            "activeDays": ["monday", "tuesday", "wednesday", "thursday", "friday"],
        })
    );

    let chosen = json!({
        "folder": "Perso/Suivi",
        "weekStart": "sunday",
        "activeDays": ["saturday", "sunday"],
    });
    call(
        &window,
        "set_reporting_settings",
        json!({ "settings": chosen }),
    )
    .unwrap();
    assert_eq!(
        call(&window, "reporting_settings", json!({})).unwrap(),
        chosen
    );
}

#[test]
fn the_command_creates_the_reporting_of_today_then_finds_it() {
    let window = opened();
    let expected = json!({
        "path": "agenda52/2026/47-16Nov-22Nov.md",
        "year": 2026,
        "number": 47,
        "firstDay": "2026-11-16",
        "lastDay": "2026-11-22",
        "created": true,
    });
    assert_eq!(
        call(&window, "open_weekly_reporting", json!({})).unwrap(),
        expected
    );
    let mut again = expected;
    again["created"] = json!(false);
    assert_eq!(
        call(&window, "open_weekly_reporting", json!({})).unwrap(),
        again
    );
    let note = call(
        &window,
        "read_note",
        json!({ "path": "agenda52/2026/47-16Nov-22Nov.md" }),
    )
    .unwrap();
    assert!(
        note["content"]
            .as_str()
            .unwrap()
            .starts_with("---\ntype: reporting\n---\n# Semaine 47")
    );
}

#[test]
fn settings_without_any_active_day_are_refused_and_without_a_workspace_nothing_opens() {
    let window = opened();
    assert!(
        call(
            &window,
            "set_reporting_settings",
            json!({ "settings": { "folder": "A", "weekStart": "monday", "activeDays": [] } }),
        )
        .is_err()
    );
    assert_eq!(
        call(&window, "reporting_settings", json!({})).unwrap()["folder"],
        "agenda52"
    );
    assert!(call(&window, "set_reporting_settings", json!({})).is_err());

    let empty = self::window();
    assert!(call(&empty, "open_weekly_reporting", json!({})).is_err());
    assert!(call(&empty, "reporting_settings", json!({})).is_err());
}
