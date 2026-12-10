//! Contrat de Codex : joué à l'identique sur le faux et sur l'adaptateur qui lance le programme
//! `codex` (lui-même remplacé, dans les tests, par un faux Codex qui rejoue un flux enregistré).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::sync::mpsc;
use std::thread;

use domain::app_tools::AppToolsKey;
use domain::claude::{ChangesAfterWeb, ClaudeEvent, ConversationId, Effort};
use domain::codex::{CodexEffort, CodexModel, CodexTurnSettings};
use domain::external_servers::{ExternalServer, ServerName};

use crate::testing::waiting::WAITING_LIMIT;
use crate::{Codex, CodexError, CodexModelInfo, CodexStatus, CodexTurn, WorkspaceLocation};

/// Deux Codex préparés pour le contrat, dans l'espace de travail `workspace`.
#[derive(Debug)]
pub struct Codexes<'a> {
    /// L'espace de travail où chaque tour est joué.
    pub workspace: WorkspaceLocation,
    /// Un Codex connecté, dont chaque tour annonce `replayed`, puis se termine.
    pub replaying: &'a dyn Codex,
    /// Les événements annoncés par chaque tour de `replaying`.
    pub replayed: Vec<ClaudeEvent>,
    /// Les modèles que donne `replaying`.
    pub models: Vec<CodexModelInfo>,
    /// Les serveurs MCP extérieurs que donne `replaying`.
    pub servers: Vec<ExternalServer>,
    /// Un Codex dont chaque tour annonce au moins un événement, puis attend d'être arrêté.
    pub hanging: &'a dyn Codex,
}

/// Joue tout le contrat.
pub fn codex_contract(codexes: &Codexes<'_>) {
    a_connected_codex_is_ready_and_lists_its_models(codexes);
    a_turn_gives_every_event_in_order(codexes);
    a_continued_conversation_with_settings_and_tools_gives_every_event_in_order(codexes);
    stopping_without_a_turn_changes_nothing(codexes);
    a_running_turn_is_alone_and_stops_on_request(codexes);
}

/// Les événements d'un tour de `codex`, et comment il s'est terminé.
fn turn(
    codex: &dyn Codex,
    workspace: &WorkspaceLocation,
    conversation: Option<&ConversationId>,
    settings: &CodexTurnSettings,
    tools: Option<&AppToolsKey>,
) -> (Result<(), CodexError>, Vec<ClaudeEvent>) {
    let mut events = Vec::new();
    let end = codex.send(
        CodexTurn {
            workspace,
            conversation,
            settings,
            tools,
            servers: &[],
        },
        "Bonjour",
        &mut |event| events.push(event),
    );
    (end, events)
}

fn a_connected_codex_is_ready_and_lists_its_models(codexes: &Codexes<'_>) {
    assert!(matches!(codexes.replaying.status(), CodexStatus::Ready(_)));
    assert_eq!(codexes.replaying.models(), Ok(codexes.models.clone()));
    assert_eq!(
        codexes.replaying.external_servers(),
        Ok(codexes.servers.clone())
    );
}

fn a_turn_gives_every_event_in_order(codexes: &Codexes<'_>) {
    let settings = CodexTurnSettings::default();
    let (end, events) = turn(codexes.replaying, &codexes.workspace, None, &settings, None);
    assert_eq!(end, Ok(()));
    assert_eq!(events, codexes.replayed);
}

fn a_continued_conversation_with_settings_and_tools_gives_every_event_in_order(
    codexes: &Codexes<'_>,
) {
    let conversation = ConversationId::new("conversation-1").unwrap();
    let settings = CodexTurnSettings {
        model: Some(CodexModel::new("gpt-6-luna").unwrap()),
        effort: Some(CodexEffort::Common(Effort::Low)),
        changes_after_web: ChangesAfterWeb::Allowed,
    };
    let key = AppToolsKey::new("clé-du-tour").unwrap();
    let allowed = [ServerName::new("node_repl").unwrap()];
    let mut events = Vec::new();
    let end = codexes.replaying.send(
        CodexTurn {
            workspace: &codexes.workspace,
            conversation: Some(&conversation),
            settings: &settings,
            tools: Some(&key),
            servers: &allowed,
        },
        "Bonjour",
        &mut |event| events.push(event),
    );
    assert_eq!(end, Ok(()));
    assert_eq!(events, codexes.replayed);
}

fn stopping_without_a_turn_changes_nothing(codexes: &Codexes<'_>) {
    codexes.replaying.stop();
    let settings = CodexTurnSettings::default();
    let (end, events) = turn(codexes.replaying, &codexes.workspace, None, &settings, None);
    assert_eq!(end, Ok(()));
    assert_eq!(events, codexes.replayed);
}

fn a_running_turn_is_alone_and_stops_on_request(codexes: &Codexes<'_>) {
    let (sender, received) = mpsc::channel();
    let settings = CodexTurnSettings::default();
    thread::scope(|scope| {
        let running = scope.spawn(|| {
            codexes.hanging.send(
                CodexTurn {
                    workspace: &codexes.workspace,
                    conversation: None,
                    settings: &settings,
                    tools: None,
                    servers: &[],
                },
                "Bonjour",
                &mut |event| sender.send(event).unwrap(),
            )
        });
        received.recv_timeout(WAITING_LIMIT).unwrap();
        let second = turn(codexes.hanging, &codexes.workspace, None, &settings, None);
        codexes.hanging.stop();
        assert_eq!(second, (Err(CodexError::Busy), Vec::new()));
        assert_eq!(running.join().unwrap(), Err(CodexError::Stopped));
    });
}
