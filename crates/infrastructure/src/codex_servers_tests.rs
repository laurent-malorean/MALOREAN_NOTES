//! La liste des serveurs MCP extérieurs de Codex, d'après des réponses mesurées le 09/12 sur ce
//! Mac (0.162.0-alpha.17.2) : `node_repl` (connecté), `computer-use` (désactivé par
//! l'utilisateur), les greffons absents de la configuration, et les connecteurs branchés.

use serde_json::json;

use super::*;

fn names(servers: &[ExternalServer]) -> Vec<(&str, ServerState)> {
    servers
        .iter()
        .map(|server| (server.name.as_str(), server.state))
        .collect()
}

fn config() -> Value {
    json!({"config": {"mcp_servers": {
        "computer-use": {"command": "./SkyComputerUseClient", "enabled": false},
        "node_repl": {"command": "/Applications/ChatGPT.app/node_repl", "enabled": true},
        "linear": {"url": "https://mcp.linear.app/mcp"},
        "panne": {"command": "/introuvable"},
        "jamais-lu": {"command": "/bin/x"},
        "malorean_notes": {"command": "/App/malorean-notes"},
        "codex_apps": {"url": "https://chatgpt.com"},
    }}})
}

fn statuses() -> Vec<Value> {
    vec![
        json!({"name": "node_repl", "runtimeStatus": null, "pluginId": null, "authStatus": "unsupported", "toolsError": null, "tools": {"js": {}}}),
        json!({"name": "linear", "runtimeStatus": null, "pluginId": null, "authStatus": "notLoggedIn", "toolsError": null, "tools": {}}),
        json!({"name": "panne", "runtimeStatus": null, "pluginId": null, "authStatus": "unsupported", "toolsError": "MCP startup failed: No such file or directory (os error 2)", "tools": {}}),
        json!({"name": "code-review", "runtimeStatus": null, "pluginId": "code-review@openai-bundled", "authStatus": "unsupported", "toolsError": null, "tools": {}}),
    ]
}

fn installed() -> Value {
    json!({"apps": [
        {"id": "connector_5f3c", "runtimeName": "Google Drive", "enabled": true, "callable": true},
        {"id": "connector_947e", "runtimeName": "Google Calendar", "enabled": true, "callable": false},
        {"id": "connector_off", "runtimeName": "Éteint", "enabled": false, "callable": true},
        {"id": "sans-nom", "enabled": true, "callable": true},
    ]})
}

#[test]
fn the_configured_servers_codex_uses_then_the_chatgpt_connectors_are_listed_with_their_state() {
    assert_eq!(
        names(&external_servers(&config(), &statuses(), &installed())),
        [
            ("jamais-lu", ServerState::Failed),
            ("linear", ServerState::ToConnect),
            ("node_repl", ServerState::Connected),
            ("panne", ServerState::Failed),
            ("ChatGPT Google Drive", ServerState::Connected),
            ("ChatGPT Google Calendar", ServerState::ToConnect),
        ]
    );
}

#[test]
fn a_server_running_in_a_conversation_says_its_state_too() {
    let statuses = [
        json!({"name": "a", "runtimeStatus": "authenticationRequired", "authStatus": "unsupported", "toolsError": null}),
        json!({"name": "b", "runtimeStatus": "failed", "authStatus": "unsupported", "toolsError": null}),
        json!({"name": "c", "runtimeStatus": "connected", "authStatus": "oAuth", "toolsError": null}),
    ];
    let config = json!({"config": {"mcp_servers": {"a": {}, "b": {}, "c": {}}}});
    assert_eq!(
        names(&external_servers(&config, &statuses, &json!({}))),
        [
            ("a", ServerState::ToConnect),
            ("b", ServerState::Failed),
            ("c", ServerState::Connected),
        ]
    );
}

#[test]
fn nothing_configured_and_nothing_installed_lists_nothing() {
    assert!(external_servers(&json!({}), &[], &json!({})).is_empty());
    assert!(
        external_servers(
            &json!({"config": {"mcp_servers": null}}),
            &[],
            &json!({"apps": null})
        )
        .is_empty()
    );
}

#[test]
fn the_allowed_connectors_are_found_by_their_name() {
    let allowed = [
        ServerName::new("ChatGPT Google Drive").unwrap(),
        ServerName::new("node_repl").unwrap(),
        ServerName::new("ChatGPT Disparu").unwrap(),
    ];
    assert_eq!(allowed_apps(&installed(), &allowed), ["connector_5f3c"]);
    assert!(allowed_apps(&installed(), &[]).is_empty());
    assert!(allowed_apps(&json!({}), &allowed).is_empty());
}
