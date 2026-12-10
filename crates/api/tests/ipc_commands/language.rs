//! La langue de travail de Rust, fixée comme le fait l'interface : nom, arguments JSON (fiche 0119).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

use std::sync::Arc;

use api::Session;
use api::commands::invoke_handler;
use application::Preferences;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{Manager, WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/language.ts");

fn window() -> WebviewWindow<MockRuntime> {
    window_with_preferences().0
}

/// Une fenêtre simulée avec une session ; rend aussi ses préférences.
fn window_with_preferences() -> (WebviewWindow<MockRuntime>, Arc<FakePreferences>) {
    let preferences = Arc::new(FakePreferences::default());
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::clone(&preferences) as Arc<dyn Preferences>,
        Arc::new(FixedClock::default()),
    );
    let app = mock_builder()
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    app.manage(Arc::new(session));
    let window = WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap();
    (window, preferences)
}

fn call(window: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> Value {
    try_call(window, cmd, args).unwrap()
}

fn try_call(window: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: cmd.into(),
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

fn set(window: &WebviewWindow<MockRuntime>, language: &str) -> Value {
    call(
        window,
        "set_working_language",
        json!({ "language": language }),
    )
}

#[test]
fn the_interface_sets_the_working_language_and_gets_the_one_taken() {
    let window = window();
    assert_eq!(set(&window, "fr"), json!("fr"));
    assert_eq!(set(&window, "ja"), json!("fr"));
    assert!(BRIDGE_SOURCE.contains("\"set_working_language\", { language }"));
}

#[test]
fn the_interface_gets_the_journal_names_working_language_first() {
    let window = window();
    assert_eq!(
        call(&window, "journal_names", json!({})),
        json!(["Journal", "Diário", "Diario", "Tagebuch"])
    );
    assert!(BRIDGE_SOURCE.contains("\"journal_names\""));
}

/// Choisit une langue et vérifie que Rust la rend et la garde dans les préférences.
fn choose_and_check(
    window: &WebviewWindow<MockRuntime>,
    preferences: &FakePreferences,
    language: &str,
) {
    call(
        window,
        "choose_interface_language",
        json!({ "language": language }),
    );
    assert_eq!(
        call(window, "interface_language", json!({})),
        json!(language)
    );
    assert_eq!(
        preferences.interface_language().unwrap().as_deref(),
        Some(language)
    );
}

#[test]
fn the_interface_language_is_automatic_until_chosen_and_kept_in_the_preferences() {
    let (window, preferences) = window_with_preferences();
    assert_eq!(call(&window, "interface_language", json!({})), Value::Null);
    call(
        &window,
        "choose_interface_language",
        json!({ "language": "en" }),
    );
    assert_eq!(call(&window, "interface_language", json!({})), json!("en"));
    assert_eq!(
        preferences.interface_language().unwrap().as_deref(),
        Some("en")
    );
    for language in ["pt-BR", "it", "es", "de"] {
        choose_and_check(&window, &preferences, language);
    }
    call(
        &window,
        "choose_interface_language",
        json!({ "language": null }),
    );
    assert_eq!(call(&window, "interface_language", json!({})), Value::Null);
    assert_eq!(preferences.interface_language().unwrap(), None);
    assert!(BRIDGE_SOURCE.contains("\"interface_language\""));
    assert!(BRIDGE_SOURCE.contains("\"choose_interface_language\", { language }"));
}

#[test]
fn a_language_the_catalog_does_not_have_is_refused_and_nothing_is_kept() {
    let (window, preferences) = window_with_preferences();
    let refused = try_call(
        &window,
        "choose_interface_language",
        json!({ "language": "ja" }),
    )
    .unwrap_err();
    assert_eq!(
        refused["message"],
        "langue de l'interface inconnue : « ja »"
    );
    assert_eq!(preferences.interface_language().unwrap(), None);
}

#[test]
fn a_kept_language_the_catalog_no_longer_has_reads_as_automatic() {
    let (window, preferences) = window_with_preferences();
    preferences.save_interface_language(Some("ja")).unwrap();
    assert_eq!(call(&window, "interface_language", json!({})), Value::Null);
}

/// Le pont des annotations : les noms des commandes du panneau et de leurs arguments.
const ANNOTATIONS_BRIDGE: &str = include_str!("../../../../ui/src/bridge/annotations.ts");

#[test]
fn the_annotations_panel_is_shown_until_hidden_and_kept_in_the_preferences() {
    let (window, preferences) = window_with_preferences();
    assert_eq!(
        call(&window, "annotations_panel_shown", json!({})),
        json!(true)
    );
    call(
        &window,
        "choose_annotations_panel_shown",
        json!({ "shown": false }),
    );
    assert_eq!(
        call(&window, "annotations_panel_shown", json!({})),
        json!(false)
    );
    assert_eq!(
        preferences.annotations_panel().unwrap(),
        domain::annotations::AnnotationsPanel::Hidden
    );
    call(
        &window,
        "choose_annotations_panel_shown",
        json!({ "shown": true }),
    );
    assert_eq!(
        call(&window, "annotations_panel_shown", json!({})),
        json!(true)
    );
    assert!(ANNOTATIONS_BRIDGE.contains("\"annotations_panel_shown\""));
    assert!(ANNOTATIONS_BRIDGE.contains("\"choose_annotations_panel_shown\", { shown }"));
}
