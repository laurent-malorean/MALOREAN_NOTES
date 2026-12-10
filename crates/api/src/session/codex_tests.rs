//! La colonne Codex vue depuis l'interface, avec le faux Codex : le tour, ses réglages, les outils
//! de l'application et leur garde-fou du web, le compte, l'arrêt.

use std::sync::{Arc, mpsc};
use std::thread;
use std::time::Duration;

use application::testing::{FakeCodex, FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use application::{CodexAccount, CodexModelInfo};
use domain::claude::{
    ActionId, ActionKind, ActionOutcome, ChangesAfterWeb, ClaudeAction, ClaudeEvent, Effort,
    TurnOutcome, TurnSummary,
};
use domain::codex::{CodexEffort, CodexModel};
use domain::external_servers::{ExternalServer, ServerName, ServerState};
use serde_json::{Value, json};

use super::*;

const NOTES: &str = "/Users/moi/Notes";

fn id(text: &str) -> ActionId {
    ActionId::new(text).unwrap()
}

fn action(action: &str, kind: ActionKind, target: &str) -> ClaudeEvent {
    ClaudeEvent::ActionStarted {
        agent: None,
        action: ClaudeAction {
            id: id(action),
            kind,
            target: Some(target.to_owned()),
        },
    }
}

fn summary() -> ClaudeEvent {
    ClaudeEvent::Summary(TurnSummary {
        outcome: TurnOutcome::Succeeded,
        duration: Duration::from_millis(1200),
        tokens: 34,
    })
}

fn session(codex: Option<Arc<FakeCodex>>) -> Session {
    let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(&[(
        "courses.md",
        "# Courses\ndu pain",
    )])));
    let session = Session::new(
        Arc::new(opener),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    match codex {
        Some(codex) => session.with_codex(codex),
        None => session,
    }
}

fn opened(codex: &Arc<FakeCodex>) -> Session {
    let session = session(Some(Arc::clone(codex)));
    session.add_workspace("Notes", NOTES).unwrap();
    session
}

fn turn(
    session: &Session,
    settings: &CodexTurnSettings,
) -> (Result<(), ApiError>, Vec<ClaudeEventItem>) {
    let mut items = Vec::new();
    let end = session.send_to_codex("Bonjour", None, settings, |item| items.push(item));
    (end, items)
}

/// Ce que rend l'outil `tool` appelé avec la clé `key` : son texte, et s'il a échoué.
fn called(session: &Session, key: &str, tool: &str, arguments: Value) -> (String, bool) {
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
                          "params": { "name": tool, "arguments": arguments } });
    let reply: Value =
        serde_json::from_str(&session.answer_app_tools(key, &request.to_string()).unwrap())
            .unwrap();
    let result = &reply["result"];
    (
        result["content"][0]["text"]
            .as_str()
            .unwrap_or_default()
            .to_owned(),
        result["isError"].as_bool().unwrap_or(true),
    )
}

#[test]
fn a_turn_is_played_in_the_open_workspace_with_the_app_tools_and_its_notes_announced() {
    let codex = Arc::new(FakeCodex::replaying(vec![
        action("w", ActionKind::Edit, "/Users/moi/Notes/courses.md"),
        ClaudeEvent::ActionFinished {
            id: id("w"),
            outcome: ActionOutcome::Succeeded,
        },
        summary(),
    ]));
    let settings = CodexTurnSettings {
        model: Some(CodexModel::new("gpt-6.1-sol").unwrap()),
        effort: Some(CodexEffort::Common(Effort::High)),
        changes_after_web: ChangesAfterWeb::Allowed,
    };
    let (end, items) = turn(&opened(&codex), &settings);
    assert_eq!(end, Ok(()));
    assert!(items.contains(&ClaudeEventItem::ChangedNote {
        path: "courses.md".to_owned()
    }));
    let (workspace, conversation, sent, message, key, servers) = codex.requests().remove(0);
    assert_eq!(workspace.as_str(), NOTES);
    assert_eq!(conversation, None);
    assert_eq!(sent, settings);
    assert_eq!(message, "Bonjour");
    assert!(key.is_some());
    assert!(servers.is_empty());
}

#[test]
fn the_servers_allowed_to_codex_reach_its_next_turn_and_not_claude() {
    let codex = Arc::new(
        FakeCodex::replaying(vec![summary()]).with_external_servers(vec![ExternalServer {
            name: ServerName::new("ChatGPT Google Drive").unwrap(),
            state: ServerState::Connected,
        }]),
    );
    let session = opened(&codex);
    let crate::McpServersItem::Listed { servers } = session.codex_mcp_servers().unwrap() else {
        panic!("la liste de Codex devrait être lue");
    };
    assert_eq!(servers[0].display_name, "Google Drive");
    assert!(servers[0].connector);
    session
        .allow_codex_mcp_server("ChatGPT Google Drive")
        .unwrap();
    turn(&session, &CodexTurnSettings::default()).0.unwrap();
    assert_eq!(
        codex.requests()[0].5,
        [ServerName::new("ChatGPT Google Drive").unwrap()]
    );
    assert!(session.allowed_mcp_servers().unwrap().is_empty());
    session
        .disallow_codex_mcp_server("ChatGPT Google Drive")
        .unwrap();
    turn(&session, &CodexTurnSettings::default()).0.unwrap();
    assert!(codex.requests()[1].5.is_empty());
}

#[test]
fn the_codex_servers_without_codex_say_so() {
    let without = session(None);
    let crate::McpServersItem::Unavailable { text } = without.codex_mcp_servers().unwrap() else {
        panic!("sans Codex, aucune liste");
    };
    assert_eq!(text.key, "erreurs-serveurs-mcp-codex-absent");
}

#[test]
fn the_conversation_named_by_the_interface_is_continued() {
    let codex = Arc::new(FakeCodex::replaying(vec![summary()]));
    let session = opened(&codex);
    let c7 = ConversationId::new("c7").unwrap();
    session
        .send_to_codex("Un", Some(&c7), &CodexTurnSettings::default(), |_| {})
        .unwrap();
    assert_eq!(codex.requests()[0].1, Some(c7));
}

#[test]
fn nothing_is_sent_before_a_workspace_is_open_nor_without_codex() {
    let codex = Arc::new(FakeCodex::replaying(vec![summary()]));
    let (end, _) = turn(
        &session(Some(Arc::clone(&codex))),
        &CodexTurnSettings::default(),
    );
    assert_eq!(
        end.unwrap_err().message,
        "aucun espace de travail n'est ouvert"
    );
    assert!(codex.requests().is_empty());
    let without = session(None);
    without.add_workspace("Notes", NOTES).unwrap();
    let (end, _) = turn(&without, &CodexTurnSettings::default());
    assert_eq!(end.unwrap_err().message, CodexError::Missing.to_string());
    assert_eq!(
        without.codex_models().unwrap_err().message,
        CodexError::Missing.to_string()
    );
    assert!(matches!(
        without.codex_status(),
        CodexStatusItem::Unavailable { .. }
    ));
    without.stop_codex();
}

#[test]
fn the_status_and_the_models_come_from_codex() {
    let codex = Arc::new(
        FakeCodex::replaying(Vec::new())
            .with_status(CodexStatus::Ready(CodexAccount {
                email: Some("moi@exemple.fr".to_owned()),
                plan: Some("team".to_owned()),
            }))
            .with_models(vec![CodexModelInfo {
                model: CodexModel::new("gpt-6.1-sol").unwrap(),
                label: "GPT-6.1-Sol".to_owned(),
                efforts: vec![CodexEffort::Ultra],
            }]),
    );
    let session = opened(&codex);
    assert_eq!(
        session.codex_status(),
        CodexStatusItem::Ready {
            email: Some("moi@exemple.fr".to_owned()),
            plan: Some("team".to_owned()),
        }
    );
    assert_eq!(
        session.codex_models().unwrap(),
        [CodexModelItem {
            id: "gpt-6.1-sol".to_owned(),
            label: "GPT-6.1-Sol".to_owned(),
            efforts: vec![crate::CodexEffortItem::Ultra],
        }]
    );
}

#[test]
fn logging_out_and_in_goes_through_codex() {
    let codex = Arc::new(FakeCodex::replaying(Vec::new()));
    let session = opened(&codex);
    session.log_out_of_codex().unwrap();
    assert!(matches!(
        session.codex_status(),
        CodexStatusItem::Unavailable { .. }
    ));
    let mut addresses = Vec::new();
    session
        .log_in_to_codex(|address| addresses.push(address))
        .unwrap();
    assert_eq!(addresses, [FakeCodex::SIGN_IN_ADDRESS]);
    assert!(matches!(
        session.codex_status(),
        CodexStatusItem::Ready { .. }
    ));
}

/// Le temps laissé au premier événement d'un tour, puis à son arrêt : bien au-delà de ce qu'il
/// leur faut.
const FIRST_EVENT_DELAY: Duration = Duration::from_secs(10);

/// L'intervalle entre deux regards sur un tour arrêté.
const STEP: Duration = Duration::from_millis(10);

/// Vrai si le fil `running` finit dans le délai [`FIRST_EVENT_DELAY`].
fn finishes<T>(running: &thread::ScopedJoinHandle<'_, T>) -> bool {
    let steps = FIRST_EVENT_DELAY.as_millis() / STEP.as_millis();
    (0..steps).any(|_| {
        thread::sleep(STEP);
        running.is_finished()
    })
}

/// Pendant un tour de Codex qui a annoncé `events` et attend d'être arrêté, `during` reçoit la
/// session et la clé du tour ; le tour est ensuite arrêté, même si `during` échoue (sinon le
/// test attendrait sans fin la fin du tour au lieu d'échouer).
fn while_running(
    codex: &Arc<FakeCodex>,
    settings: &CodexTurnSettings,
    during: impl FnOnce(&Session, &str),
) {
    let session = opened(codex);
    let (sender, received) = mpsc::channel();
    thread::scope(|scope| {
        let running = scope.spawn(|| {
            session.send_to_codex("Bonjour", None, settings, |item| {
                #[expect(clippy::unused_result_ok, reason = "code de test : le test a pu cesser d'écouter ; il vérifie ce qu'il a reçu")]
                sender.send(item).ok();
            })
        });
        let checked = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            received.recv_timeout(FIRST_EVENT_DELAY).unwrap();
            let key = codex.requests()[0].4.clone().unwrap();
            during(&session, key.as_str());
        }));
        session.stop_codex();
        let stopped = finishes(&running);
        // Le faux Codex est arrêté ici si la session ne l'a pas fait, pour que le test finisse.
        application::Codex::stop(&**codex);
        if let Err(failure) = checked {
            std::panic::resume_unwind(failure);
        }
        assert!(stopped, "la session n'a pas arrêté le tour");
        assert_eq!(
            running.join().unwrap().unwrap_err().message,
            CodexError::Stopped.to_string()
        );
    });
}

fn web_read() -> ClaudeEvent {
    action("s", ActionKind::WebSearch, "météo")
}

#[test]
fn after_a_web_read_the_app_tools_that_change_a_note_are_held_back() {
    let codex = Arc::new(FakeCodex::hanging(vec![web_read()]));
    while_running(&codex, &CodexTurnSettings::default(), |session, key| {
        let (said, failed) = called(session, key, "create_note", json!({"title": "Plan"}));
        assert!(failed);
        assert_eq!(said, domain::assistant::HELD_BACK);
        let (_, failed) = called(session, key, "list_tags", json!({}));
        assert!(!failed);
    });
}

#[test]
fn after_a_web_read_allowed_changes_are_made() {
    let codex = Arc::new(FakeCodex::hanging(vec![web_read()]));
    let allowed = CodexTurnSettings {
        changes_after_web: ChangesAfterWeb::Allowed,
        ..CodexTurnSettings::default()
    };
    while_running(&codex, &allowed, |session, key| {
        let (said, failed) = called(session, key, "create_note", json!({"title": "Plan"}));
        assert!(!failed, "{said}");
    });
}

#[test]
fn without_a_web_read_changes_are_made_and_claude_can_hold_its_own_turn() {
    let codex = Arc::new(FakeCodex::hanging(vec![summary()]));
    while_running(&codex, &CodexTurnSettings::default(), |session, key| {
        let (said, failed) = called(session, key, "create_note", json!({"title": "Plan"}));
        assert!(!failed, "{said}");
        // Le tour de Claude Code a ses propres outils, avec sa propre clé.
        let claude = session.open_tools(application::WorkspaceName::new("Notes").unwrap());
        let claude = claude.unwrap();
        assert_ne!(claude.key().as_str(), key);
        let (_, failed) = called(session, claude.key().as_str(), "list_tags", json!({}));
        assert!(!failed);
    });
}

#[test]
fn a_second_turn_of_codex_is_refused_while_one_runs() {
    let codex = Arc::new(FakeCodex::hanging(vec![summary()]));
    while_running(&codex, &CodexTurnSettings::default(), |session, _| {
        let (end, _) = turn(session, &CodexTurnSettings::default());
        assert_eq!(end.unwrap_err().message, CodexError::Busy.to_string());
    });
}
