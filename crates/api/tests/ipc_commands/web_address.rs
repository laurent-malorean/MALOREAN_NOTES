//! L'adresse web ouverte dans le navigateur, comme le fait l'interface : nom, arguments JSON.
//! Joué aussi hors macOS, pour la mutation de nuit de l'api sous Linux (fiche 0184) : ce test était
//! dans `ipc_menu.rs`, qui ne joue que sur le Mac.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

use api::commands::invoke_handler;
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/index.ts");

fn window() -> WebviewWindow<MockRuntime> {
    let app = mock_builder()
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

/// « Malorean.net », dans la fenêtre « À propos », s'ouvre dans le navigateur ; rien d'autre.
#[test]
fn only_a_web_address_opens_in_the_browser() {
    let window = window();
    let refused = call(
        &window,
        "open_web_address",
        json!({ "address": "file:///etc/passwd" }),
    );
    assert_eq!(
        refused.unwrap_err()["message"],
        "« file:///etc/passwd » n'est pas une adresse web"
    );
    assert!(BRIDGE_SOURCE.contains("\"open_web_address\", { address }"));
}
