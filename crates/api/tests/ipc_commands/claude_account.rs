//! Le compte Claude de la colonne Claude Code (se connecter, se déconnecter, compte montré),
//! appelé comme le fait l'interface (nom, arguments JSON), sur le faux Claude Code.

use crate::common;

use std::sync::{Arc, Mutex};

use api::commands::invoke_handler;
use api::{ApiError, ClaudeStatusItem, Session};
use application::testing::{
    FakeClaudeCode, FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore,
};
use application::{ClaudeAccount, ClaudeCode, ClaudeStatus};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{Listener, WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/claude.ts");

/// Une fenêtre simulée sur un espace de travail ouvert, avec ce Claude Code, ou sans.
fn window(claude: Option<&Arc<FakeClaudeCode>>) -> WebviewWindow<MockRuntime> {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    let session = match claude {
        Some(claude) => session.with_claude(Arc::clone(claude) as Arc<dyn ClaudeCode>),
        None => session,
    };
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    let app = mock_builder()
        .manage(Arc::new(session))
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

fn other_account() -> ClaudeAccount {
    ClaudeAccount {
        email: Some("autre@example.com".to_owned()),
        organization: Some("Autre".to_owned()),
    }
}

#[test]
fn the_account_claude_code_is_logged_in_with_reaches_the_interface() {
    let claude = Arc::new(FakeClaudeCode::default().with_status(ClaudeStatus::Ready(
        ClaudeAccount {
            email: Some("moi@example.com".to_owned()),
            organization: Some("Moi".to_owned()),
        },
    )));
    assert_eq!(
        call(&window(Some(&claude)), "claude_status"),
        Ok(json!({ "kind": "ready", "email": "moi@example.com", "organization": "Moi" }))
    );
}

#[test]
fn the_account_never_shows_in_the_debug_output_of_the_status() {
    let ready = ClaudeStatusItem::Ready {
        email: Some("moi@example.com".to_owned()),
        organization: Some("Moi".to_owned()),
    };
    assert_eq!(format!("{ready:?}"), "Ready { .. }");
    let unavailable = ClaudeStatusItem::Unavailable {
        text: ApiError::from(ClaudeStatus::Missing),
    };
    assert!(format!("{unavailable:?}").starts_with("Unavailable { text: ApiError {"));
}

#[test]
fn logging_in_gives_the_sign_in_address_then_the_new_account() {
    let claude = Arc::new(FakeClaudeCode::default().signing_in_as(other_account()));
    let window = window(Some(&claude));
    let addresses = Arc::new(Mutex::new(Vec::new()));
    let kept = Arc::clone(&addresses);
    window.listen_any("claude-sign-in", move |event| {
        kept.lock()
            .unwrap()
            .push(serde_json::from_str::<Value>(event.payload()).unwrap());
    });
    assert_eq!(call(&window, "log_in_to_claude"), Ok(Value::Null));
    assert_eq!(
        *addresses.lock().unwrap(),
        [json!(FakeClaudeCode::SIGN_IN_ADDRESS)]
    );
    assert_eq!(
        call(&window, "claude_status"),
        Ok(json!({ "kind": "ready", "email": "autre@example.com", "organization": "Autre" }))
    );
    for name in ["\"log_in_to_claude\"", "\"claude-sign-in\""] {
        assert!(BRIDGE_SOURCE.contains(name), "{name} absent du pont");
    }
}

#[test]
fn logging_out_leaves_claude_code_logged_out() {
    let claude = Arc::new(FakeClaudeCode::default());
    let window = window(Some(&claude));
    assert_eq!(call(&window, "log_out_of_claude"), Ok(Value::Null));
    assert_eq!(
        call(&window, "claude_status").unwrap()["kind"],
        json!("unavailable")
    );
    assert!(BRIDGE_SOURCE.contains("\"log_out_of_claude\""));
}

#[test]
fn a_failed_login_or_logout_says_what_to_do() {
    let claude = Arc::new(FakeClaudeCode::default().failing_to_sign_in());
    let window = window(Some(&claude));
    assert_eq!(
        call(&window, "log_in_to_claude"),
        Err(
            json!({ "message": "la connexion n'a pas abouti : réessayez, ou tapez « claude auth login » dans le Terminal" })
        )
    );
    assert_eq!(
        call(&window, "log_out_of_claude"),
        Err(
            json!({ "message": "la déconnexion n'a pas abouti : réessayez, ou tapez « claude auth logout » dans le Terminal" })
        )
    );
}

#[test]
fn without_claude_code_one_can_neither_log_in_nor_out() {
    let window = window(None);
    for command in ["log_in_to_claude", "log_out_of_claude"] {
        assert_eq!(
            call(&window, command).unwrap_err()["message"],
            json!(
                "Claude Code est introuvable : installez-le, puis rouvrez la colonne Claude Code"
            )
        );
    }
}

#[test]
fn a_login_waiting_for_the_browser_is_cancelled_by_stop() {
    let claude = Arc::new(FakeClaudeCode::default().waiting_for_the_browser());
    let window = window(Some(&claude));
    let (sender, received) = std::sync::mpsc::channel();
    window.listen_any("claude-sign-in", move |_| sender.send(()).unwrap());
    std::thread::scope(|scope| {
        let running = scope.spawn(|| call(&window, "log_in_to_claude"));
        received.recv().unwrap();
        assert_eq!(call(&window, "stop_claude"), Ok(Value::Null));
        // Le message, pas seulement l'échec : la fausse connexion jamais annulée échoue aussi.
        assert_eq!(
            running.join().unwrap(),
            Err(json!({ "message": "la réponse de Claude a été arrêtée" }))
        );
    });
    // Annulée, la connexion n'a rien changé : Claude Code reste connecté.
    assert_eq!(
        call(&window, "claude_status").unwrap()["kind"],
        json!("ready")
    );
}
