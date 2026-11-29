//! La langue de travail de Rust, fixée comme le fait l'interface : nom, arguments JSON (fiche 0119).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use api::commands::invoke_handler;
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../ui/src/bridge/language.ts");

fn window() -> WebviewWindow<MockRuntime> {
    let app = mock_builder()
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap()
}

fn call(window: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> Value {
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
        .unwrap()
        .deserialize::<Value>()
        .unwrap()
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
    assert_eq!(set(&window, "de"), json!("fr"));
    assert!(BRIDGE_SOURCE.contains("\"set_working_language\", { language }"));
}

#[test]
fn the_interface_gets_the_journal_names_working_language_first() {
    let window = window();
    assert_eq!(
        call(&window, "journal_names", json!({})),
        json!(["Journal"])
    );
    assert!(BRIDGE_SOURCE.contains("\"journal_names\""));
}
