//! Les demandes faites à `codex app-server` : chaque option, chaque réglage, et ce qui n'est
//! jamais demandé.

use std::path::PathBuf;

use domain::claude::{ChangesAfterWeb, Effort};
use domain::codex::CodexModel;

use super::*;

fn relay() -> AppToolsRelay {
    AppToolsRelay {
        program: PathBuf::from("/App/malorean-notes"),
        socket: PathBuf::from("/tmp/prise"),
    }
}

fn chosen() -> CodexTurnSettings {
    CodexTurnSettings {
        model: Some(CodexModel::new("gpt-6-luna").unwrap()),
        effort: Some(Effort::ExtraHigh),
        changes_after_web: ChangesAfterWeb::Allowed,
    }
}

#[test]
fn the_launch_reads_no_agents_file_and_runs_nothing_at_the_end_of_a_turn() {
    assert_eq!(
        LAUNCH,
        [
            "-c",
            "notify=[]",
            "-c",
            "project_doc_max_bytes=0",
            "app-server"
        ]
    );
}

#[test]
fn the_application_introduces_itself_then_says_it_is_ready() {
    let introduced = initialize(1);
    assert_eq!(introduced["id"], 1);
    assert_eq!(introduced["method"], "initialize");
    assert_eq!(introduced["params"]["clientInfo"]["name"], "malorean-notes");
    assert_eq!(
        introduced["params"]["clientInfo"]["version"],
        env!("CARGO_PKG_VERSION")
    );
    assert_eq!(initialized(), json!({"method": "initialized"}));
}

#[test]
fn the_user_servers_are_read_from_the_effective_configuration() {
    let config = json!({"config": {"mcp_servers": {"notion": {}, "node_repl": {}}}});
    assert_eq!(user_servers(&config), ["node_repl", "notion"]);
    assert!(user_servers(&json!({"config": {"mcp_servers": null}})).is_empty());
    assert!(user_servers(&json!({})).is_empty());
}

#[test]
fn a_new_conversation_writes_only_with_the_approval_of_the_application() {
    let settings = CodexTurnSettings::default();
    let started = thread(
        3,
        &ThreadLaunch {
            workspace: "/Users/moi/Notes",
            conversation: None,
            settings: &settings,
            servers: &[],
            tools: None,
        },
    );
    let features: Map<String, Value> = CLOSED_FEATURES
        .iter()
        .map(|feature| ((*feature).to_owned(), Value::Bool(false)))
        .collect();
    assert_eq!(
        started,
        json!({"id": 3, "method": "thread/start", "params": {
            "cwd": "/Users/moi/Notes",
            "sandbox": "read-only",
            "approvalPolicy": "on-request",
            "config": {"mcp_servers": {}, "features": features, "web_search": "live"},
        }})
    );
}

#[test]
fn every_closed_feature_acts_outside_the_notes() {
    assert_eq!(
        CLOSED_FEATURES,
        [
            "apps",
            "plugins",
            "shell_tool",
            "unified_exec",
            "view_image",
            "computer_use",
            "browser_use",
            "in_app_browser",
            "image_generation",
            "memories",
            "goals",
            "hooks",
        ]
    );
}

/// La conversation `conversation-1` continuée avec les réglages choisis, les outils de
/// l'application offerts et deux serveurs de l'utilisateur.
fn resumed() -> Value {
    let conversation = ConversationId::new("conversation-1").unwrap();
    let settings = chosen();
    let key = AppToolsKey::new("clé-du-tour").unwrap();
    let relay = relay();
    let servers = ["notion".to_owned(), APP_TOOLS_SERVER.to_owned()];
    thread(
        3,
        &ThreadLaunch {
            workspace: "/Users/moi/Notes",
            conversation: Some(&conversation),
            settings: &settings,
            servers: &servers,
            tools: Some((&relay, &key)),
        },
    )
}

#[test]
fn a_continued_conversation_is_resumed_with_its_model_and_closes_the_user_servers() {
    let resumed = resumed();
    assert_eq!(resumed["method"], "thread/resume");
    assert_eq!(resumed["params"]["threadId"], "conversation-1");
    assert_eq!(resumed["params"]["model"], "gpt-6-luna");
    assert_eq!(
        resumed["params"]["config"]["mcp_servers"]["notion"],
        json!({"enabled": false})
    );
}

#[test]
fn the_app_tools_are_joined_by_the_relay_with_the_key_and_each_permitted() {
    let resumed = resumed();
    let app = &resumed["params"]["config"]["mcp_servers"][APP_TOOLS_SERVER];
    let tools: Map<String, Value> = AppTool::ALL
        .iter()
        .map(|tool| (tool.name().to_owned(), json!({"approval_mode": "approve"})))
        .collect();
    assert_eq!(
        *app,
        json!({
            "enabled": true,
            "command": "/App/malorean-notes",
            "args": [RELAY_OPTION, "/tmp/prise", "clé-du-tour"],
            "tools": tools,
        })
    );
    assert_eq!(tools.len(), AppTool::ALL.len());
}

#[test]
fn without_a_key_the_application_server_of_the_user_is_closed_too() {
    let settings = CodexTurnSettings::default();
    let servers = [APP_TOOLS_SERVER.to_owned()];
    let started = thread(
        3,
        &ThreadLaunch {
            workspace: "/w",
            conversation: None,
            settings: &settings,
            servers: &servers,
            tools: None,
        },
    );
    assert_eq!(
        started["params"]["config"]["mcp_servers"],
        json!({APP_TOOLS_SERVER: {"enabled": false}})
    );
}

#[test]
fn a_turn_carries_the_message_the_model_and_the_effort() {
    let started = turn(4, "conversation-1", &chosen(), "Bonjour");
    assert_eq!(
        started,
        json!({"id": 4, "method": "turn/start", "params": {
            "threadId": "conversation-1",
            "input": [{"type": "text", "text": "Bonjour"}],
            "model": "gpt-6-luna",
            "effort": "xhigh",
        }})
    );
    let plain = turn(4, "c", &CodexTurnSettings::default(), "x");
    assert!(plain["params"].get("model").is_none());
    assert!(plain["params"].get("effort").is_none());
}

#[test]
fn a_change_is_accepted_or_declined_and_an_unknown_request_refused() {
    assert_eq!(
        approval(&json!(0), true),
        json!({"id": 0, "result": {"decision": "accept"}})
    );
    assert_eq!(
        approval(&json!(7), false),
        json!({"id": 7, "result": {"decision": "decline"}})
    );
    let refused = unknown(&json!("a"));
    assert_eq!(refused["id"], "a");
    assert_eq!(refused["error"]["code"], -32601);
}
