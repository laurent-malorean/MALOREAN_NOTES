//! Les commandes de ce que l'application dit d'elle-même, appelées comme le fait l'interface (nom,
//! réponse JSON en camelCase) : les avertissements du moment et le dossier du journal technique
//! (fiche 0153). L'ouverture du dossier dans le Finder passe par le plugin d'ouverture du Mac : elle
//! n'est pas jouée ici, seul son nom est vérifié dans le pont.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

use std::path::PathBuf;
use std::sync::Arc;

use api::Session;
use api::commands::app_status::TechnicalLogFolder;
use api::commands::invoke_handler;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/app-status.ts");

/// Une fenêtre simulée ; `preferences` : les préférences de la session ; `folder` : le dossier du journal.
fn window(preferences: FakePreferences, folder: Option<&str>) -> WebviewWindow<MockRuntime> {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::new(preferences),
        Arc::new(FixedClock::default()),
    );
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    let app = mock_builder()
        .manage(Arc::new(session))
        .manage(TechnicalLogFolder(folder.map(PathBuf::from)))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap()
}

fn call(window: &WebviewWindow<MockRuntime>, command: &str) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(json!({})),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request)
        .map(|body| body.deserialize::<Value>().unwrap())
        .map_err(common::as_shown)
}

#[test]
fn a_clean_start_has_no_warning() {
    let window = window(FakePreferences::default(), None);
    assert_eq!(
        call(&window, "app_warnings").unwrap(),
        json!({ "indexToRebuild": false, "preferencesSetAside": false })
    );
}

#[test]
fn damaged_preferences_set_aside_are_a_warning() {
    let window = window(FakePreferences::default().with_set_aside(), None);
    assert_eq!(
        call(&window, "app_warnings").unwrap(),
        json!({ "indexToRebuild": false, "preferencesSetAside": true })
    );
}

#[test]
fn the_log_folder_is_given_as_the_finder_shows_it() {
    let window = window(
        FakePreferences::default(),
        Some("/Users/moi/Library/Application Support/MALOREAN Notes/logs"),
    );
    assert_eq!(
        call(&window, "technical_log_folder").unwrap(),
        json!("/Users/moi/Library/Application Support/MALOREAN Notes/logs")
    );
}

#[test]
fn a_silent_log_has_no_folder_and_says_so() {
    let window = window(FakePreferences::default(), None);
    assert_eq!(
        call(&window, "technical_log_folder").unwrap_err(),
        json!({ "message": "le journal technique n'est pas disponible" })
    );
}

#[test]
fn the_bridge_names_the_three_commands() {
    for name in [
        "\"app_warnings\"",
        "\"technical_log_folder\"",
        "\"open_technical_log_folder\"",
    ] {
        assert!(BRIDGE_SOURCE.contains(name), "{name} absent du pont");
    }
}
