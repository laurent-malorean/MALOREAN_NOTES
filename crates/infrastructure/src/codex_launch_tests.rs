//! Les demandes faites à `codex app-server` : chaque option, chaque réglage, et ce qui n'est
//! jamais demandé.

use std::path::PathBuf;

use domain::claude::{ChangesAfterWeb, Effort};
use domain::codex::{CodexEffort, CodexModel};
use domain::external_servers::ServerName;

use super::*;
use crate::mcp_relay::RELAY_OPTION;

fn relay() -> AppToolsRelay {
    AppToolsRelay {
        program: PathBuf::from("/App/malorean-notes"),
        socket: PathBuf::from("/tmp/prise"),
    }
}

fn chosen() -> CodexTurnSettings {
    CodexTurnSettings {
        model: Some(CodexModel::new("gpt-6-luna").unwrap()),
        effort: Some(CodexEffort::Common(Effort::ExtraHigh)),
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
    let config = json!({"config": {"mcp_servers": {"notion": {"url": "u"}, "node_repl": {}}}});
    let servers = user_servers(&config);
    assert_eq!(servers.keys().collect::<Vec<_>>(), ["node_repl", "notion"]);
    assert_eq!(servers["notion"], json!({"url": "u"}));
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
            servers: &Map::new(),
            allowed: &[],
            apps: &[],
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

/// Des serveurs de l'utilisateur, chacun décrit par une commande à son nom.
fn described(names: &[&str]) -> Map<String, Value> {
    names
        .iter()
        .map(|name| {
            (
                (*name).to_owned(),
                json!({"command": format!("/bin/{name}")}),
            )
        })
        .collect()
}

/// Une conversation neuve avec ces serveurs de l'utilisateur, ceux permis, et ces connecteurs.
fn started_with(servers: &[&str], allowed: &[&str], apps: &[&str]) -> Value {
    let settings = CodexTurnSettings::default();
    let allowed: Vec<ServerName> = allowed
        .iter()
        .map(|name| ServerName::new(name).unwrap())
        .collect();
    let apps: Vec<String> = apps.iter().map(|id| (*id).to_owned()).collect();
    thread(
        3,
        &ThreadLaunch {
            workspace: "/w",
            conversation: None,
            settings: &settings,
            servers: &described(servers),
            allowed: &allowed,
            apps: &apps,
            tools: None,
        },
    )
}

#[test]
fn an_allowed_user_server_is_opened_with_its_description_and_all_its_tools_permitted() {
    let started = started_with(&["notion", "node_repl"], &["notion", "absent"], &[]);
    let servers = &started["params"]["config"]["mcp_servers"];
    assert_eq!(
        servers["notion"],
        json!({"command": "/bin/notion", "enabled": true, "default_tools_approval_mode": "approve"})
    );
    assert_eq!(servers["node_repl"], json!({"enabled": false}));
    assert!(servers.get("absent").is_none());
    assert_eq!(started["params"]["config"]["features"]["apps"], false);
    assert!(started["params"]["config"].get("apps").is_none());
}

#[test]
fn an_allowed_server_that_is_not_described_as_an_object_is_opened_alone() {
    let settings = CodexTurnSettings::default();
    let servers: Map<String, Value> = [("odd".to_owned(), json!("texte"))].into_iter().collect();
    let allowed = [ServerName::new("odd").unwrap()];
    let started = thread(
        3,
        &ThreadLaunch {
            workspace: "/w",
            conversation: None,
            settings: &settings,
            servers: &servers,
            allowed: &allowed,
            apps: &[],
            tools: None,
        },
    );
    assert_eq!(
        started["params"]["config"]["mcp_servers"]["odd"],
        json!({"enabled": true, "default_tools_approval_mode": "approve"})
    );
}

#[test]
fn allowed_chatgpt_connectors_open_the_apps_feature_for_them_alone() {
    let started = started_with(&[], &[], &["connector_drive", "connector_agenda"]);
    let config = &started["params"]["config"];
    assert_eq!(config["features"]["apps"], true);
    assert_eq!(config["features"]["plugins"], false);
    assert_eq!(
        config["apps"],
        json!({
            "_default": {"enabled": false},
            "connector_drive": {"enabled": true, "default_tools_approval_mode": "approve"},
            "connector_agenda": {"enabled": true, "default_tools_approval_mode": "approve"},
        })
    );
}

#[test]
fn codex_names_each_effort_and_ultra_above_max() {
    for (effort, name) in [
        (CodexEffort::Common(Effort::Low), "low"),
        (CodexEffort::Common(Effort::Medium), "medium"),
        (CodexEffort::Common(Effort::High), "high"),
        (CodexEffort::Common(Effort::ExtraHigh), "xhigh"),
        (CodexEffort::Common(Effort::Max), "max"),
        (CodexEffort::Ultra, "ultra"),
    ] {
        assert_eq!(codex_effort_name(effort), name);
        assert_eq!(codex_effort(name), Some(effort));
    }
    assert_eq!(codex_effort("minimal"), None);
    assert_eq!(codex_effort(""), None);
}

#[test]
fn ultra_reaches_codex_by_its_name() {
    let settings = CodexTurnSettings {
        effort: Some(CodexEffort::Ultra),
        ..CodexTurnSettings::default()
    };
    assert_eq!(turn(4, "c", &settings, "x")["params"]["effort"], "ultra");
}

/// La conversation `conversation-1` continuée avec les réglages choisis, les outils de
/// l'application offerts et deux serveurs de l'utilisateur.
fn resumed() -> Value {
    let conversation = ConversationId::new("conversation-1").unwrap();
    let settings = chosen();
    let key = AppToolsKey::new("clé-du-tour").unwrap();
    let relay = relay();
    let servers = described(&["notion", APP_TOOLS_SERVER]);
    thread(
        3,
        &ThreadLaunch {
            workspace: "/Users/moi/Notes",
            conversation: Some(&conversation),
            settings: &settings,
            servers: &servers,
            allowed: &[],
            apps: &[],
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
    let servers = described(&[APP_TOOLS_SERVER]);
    let allowed = [ServerName::new(APP_TOOLS_SERVER).unwrap()];
    let started = thread(
        3,
        &ThreadLaunch {
            workspace: "/w",
            conversation: None,
            settings: &settings,
            servers: &servers,
            allowed: &allowed,
            apps: &[],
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
