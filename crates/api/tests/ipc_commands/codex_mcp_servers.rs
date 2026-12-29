//! Les commandes des serveurs MCP extérieurs de la colonne Codex, appelées comme le fait
//! l'interface (nom, arguments JSON en camelCase), sur le faux Codex (fiche 0176) : la même
//! rubrique que celle de Claude Code, avec la liste et le choix de Codex.

use crate::common;

use std::sync::Arc;

use api::Session;
use api::commands::invoke_handler;
use application::testing::{FakeCodex, FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use domain::assistant::TurnId;
use domain::codex::CodexTurnSettings;
use domain::external_servers::{ExternalServer, ServerName, ServerState};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/mcp-servers.ts");

fn server(name: &str, state: ServerState) -> ExternalServer {
    ExternalServer {
        name: ServerName::new(name).unwrap(),
        state,
    }
}

fn codex() -> Arc<FakeCodex> {
    Arc::new(FakeCodex::default().with_external_servers(vec![
        server("ChatGPT Google Drive", ServerState::Connected),
        server("node_repl", ServerState::Connected),
        server("linear", ServerState::ToConnect),
    ]))
}

/// Une fenêtre simulée sur un espace de travail ouvert ; `codex` : Codex, s'il y en a un.
fn window(codex: Option<&Arc<FakeCodex>>) -> (Arc<Session>, WebviewWindow<MockRuntime>) {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    let session = match codex {
        Some(codex) => session.with_codex(Arc::clone(codex) as Arc<dyn application::Codex>),
        None => session,
    };
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    let session = Arc::new(session);
    let app = mock_builder()
        .manage(Arc::clone(&session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap();
    (session, window)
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

fn line(name: &str, display: &str, connector: bool, state: &str, allowed: bool) -> Value {
    json!({
        "name": name,
        "displayName": display,
        "connector": connector,
        "state": state,
        "allowed": allowed,
    })
}

#[test]
fn the_codex_list_is_sorted_and_its_checks_are_kept_apart_from_claude_code() {
    let (_session, window) = window(Some(&codex()));
    call(
        &window,
        "allow_codex_mcp_server",
        json!({ "name": "node_repl" }),
    )
    .unwrap();
    assert_eq!(
        call(&window, "list_codex_mcp_servers", json!({})).unwrap(),
        json!({ "kind": "listed", "servers": [
            line("ChatGPT Google Drive", "Google Drive", true, "connected", false),
            line("linear", "linear", false, "toConnect", false),
            line("node_repl", "node_repl", false, "connected", true),
        ]})
    );
    assert_eq!(
        call(
            &window,
            "disallow_codex_mcp_server",
            json!({ "name": "node_repl" })
        ),
        Ok(Value::Null)
    );
    let listed = call(&window, "list_codex_mcp_servers", json!({})).unwrap();
    assert!(
        listed["servers"]
            .as_array()
            .unwrap()
            .iter()
            .all(|line| line["allowed"] == false),
        "{listed}"
    );
    for name in [
        "\"list_codex_mcp_servers\"",
        "\"allow_codex_mcp_server\"",
        "\"disallow_codex_mcp_server\"",
    ] {
        assert!(BRIDGE_SOURCE.contains(name), "{name} absent du pont");
    }
}

#[test]
fn without_codex_the_codex_rubric_gets_a_sentence() {
    let (_session, window) = window(None);
    let shown = call(&window, "list_codex_mcp_servers", json!({})).unwrap();
    assert_eq!(shown["kind"], json!("unavailable"));
    assert_eq!(
        shown["text"]["key"],
        json!("erreurs-serveurs-mcp-codex-absent")
    );
    assert_eq!(
        common::as_shown(shown["text"].clone())["message"],
        json!(
            "Codex n'est pas installé sur ce Mac : voyez la colonne Codex, puis cliquez sur « Actualiser »."
        )
    );
}

#[test]
fn the_servers_checked_for_codex_reach_its_next_turn_and_only_those() {
    let fake = codex();
    let (session, window) = window(Some(&fake));
    call(
        &window,
        "allow_codex_mcp_server",
        json!({ "name": "ChatGPT Google Drive" }),
    )
    .unwrap();
    call(&window, "allow_mcp_server", json!({ "name": "linear" })).unwrap();
    // Un serveur coché pour Claude Code n'est pas ouvert à Codex.
    session
        .send_to_codex(
            TurnId::new(1),
            "Un",
            None,
            &CodexTurnSettings::default(),
            |_| {},
        )
        .unwrap();
    let servers: Vec<Vec<String>> = fake
        .requests()
        .into_iter()
        .map(|request| {
            request
                .5
                .iter()
                .map(|name| name.as_str().to_owned())
                .collect()
        })
        .collect();
    assert_eq!(servers, [vec!["ChatGPT Google Drive".to_owned()]]);
}
