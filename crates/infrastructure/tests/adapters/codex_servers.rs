//! Les serveurs MCP extérieurs de Codex (fiche 0176), avec le faux Codex des tours : la liste
//! lue depuis le dossier personnel, et les serveurs cochés ouverts au tour, seuls. Le vrai `codex`
//! n'est jamais lancé.

use std::path::Path;

use application::{AssistantError, Codex};
use domain::assistant::Assistant;
use domain::codex::CodexTurnSettings;
use domain::external_servers::ServerName;
use infrastructure::CodexAppServer;

use crate::codex_app_server::{FakeCodex, RESUMED, listed_servers};

#[test]
fn the_servers_are_read_from_the_home_folder_page_after_page_without_a_conversation() {
    let fake = FakeCodex::new(RESUMED, "");
    assert_eq!(fake.codex.external_servers(), Ok(listed_servers()));
    let home = Path::new(&std::env::var("HOME").unwrap())
        .canonicalize()
        .unwrap();
    assert_eq!(fake.received("cwd").trim(), home.display().to_string());
}

#[test]
fn a_codex_that_does_not_list_its_servers_says_so() {
    let fake = FakeCodex::new(RESUMED, "");
    fake.write("servers.jsonl", r#"{"id":2,"error":{"message":"non"}}"#);
    assert!(matches!(
        fake.codex.external_servers(),
        Err(AssistantError::Failed(Assistant::Codex, _))
    ));
    assert_eq!(
        CodexAppServer::new("/introuvable/codex").external_servers(),
        Err(AssistantError::Missing(Assistant::Codex))
    );
}

#[test]
fn an_allowed_server_is_opened_with_the_description_codex_gives_and_the_others_closed() {
    let fake = FakeCodex::new(RESUMED, "");
    let allowed = [ServerName::new("node_repl").unwrap()];
    fake.turn_with(
        None,
        &CodexTurnSettings::default(),
        None,
        &allowed,
        "Bonjour",
    )
    .0
    .unwrap();
    let started = fake.sent_request("thread/start");
    let config = &started["params"]["config"];
    assert_eq!(
        config["mcp_servers"],
        serde_json::json!({
            "node_repl": {"command": "node_repl", "enabled": true, "default_tools_approval_mode": "approve"},
            "computer-use": {"enabled": false},
        })
    );
    assert_eq!(config["features"]["apps"], false);
    assert!(
        fake.sent()
            .iter()
            .all(|line| line["method"] != "app/installed")
    );
}

#[test]
fn an_allowed_chatgpt_connector_is_found_among_the_installed_ones_and_opened_alone() {
    let mut lines: Vec<&str> = RESUMED.lines().collect();
    let installed = r#"{"id":5,"result":{"apps":[{"id":"connector_5f3c","runtimeName":"Google Drive","enabled":true,"callable":true},{"id":"connector_947e","runtimeName":"Google Calendar","enabled":true,"callable":true}]}}"#;
    lines.insert(2, installed);
    let fake = FakeCodex::new(&lines.join("\n"), "");
    let allowed = [ServerName::chatgpt_connector("Google Drive").unwrap()];
    fake.turn_with(
        None,
        &CodexTurnSettings::default(),
        None,
        &allowed,
        "Bonjour",
    )
    .0
    .unwrap();
    let methods: Vec<String> = fake
        .sent()
        .iter()
        .filter_map(|line| line["method"].as_str().map(str::to_owned))
        .collect();
    assert_eq!(
        methods,
        [
            "initialize",
            "initialized",
            "config/read",
            "app/installed",
            "thread/start",
            "turn/start"
        ]
    );
    let config = &fake.sent_request("thread/start")["params"]["config"];
    assert_eq!(config["features"]["apps"], true);
    assert_eq!(
        config["apps"],
        serde_json::json!({
            "_default": {"enabled": false},
            "connector_5f3c": {"enabled": true, "default_tools_approval_mode": "approve"},
        })
    );
}
