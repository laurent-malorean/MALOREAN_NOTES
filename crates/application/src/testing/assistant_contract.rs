//! Contrat des tours d'un assistant, commun à Claude Code et à Codex (fiche 0190) : joué à
//! l'identique sur les deux faux et sur les deux adaptateurs qui lancent leur programme. Chaque
//! colonne y ajoute ce qui lui est propre (`claude_contract`, `codex_contract`).

use std::sync::mpsc;
use std::thread;

use domain::app_tools::AppToolsKey;
use domain::assistant::Assistant;
use domain::claude::{
    ChangesAfterWeb, ClaudeEvent, ClaudeModel, ConversationId, Effort, TurnSettings,
};
use domain::codex::{CodexEffort, CodexModel, CodexTurnSettings};
use domain::external_servers::ServerName;

use crate::testing::waiting::WAITING_LIMIT;
use crate::{AssistantError, ClaudeCode, ClaudeTurn, Codex, CodexTurn, WorkspaceLocation};

/// Un tour demandé par le contrat, quel que soit l'assistant.
#[derive(Debug, Clone, Copy)]
pub(super) struct ContractTurn<'a> {
    /// L'espace de travail où le tour est joué.
    pub(super) workspace: &'a WorkspaceLocation,
    /// La conversation continuée ; aucune en commence une neuve.
    pub(super) conversation: Option<&'a ConversationId>,
    /// Vrai pour des réglages choisis (modèle, effort, modifications autorisées), faux pour ceux
    /// par défaut.
    pub(super) chosen_settings: bool,
    /// La clé des outils de l'application.
    pub(super) tools: Option<&'a AppToolsKey>,
    /// Les serveurs MCP extérieurs permis.
    pub(super) servers: &'a [ServerName],
}

/// Un assistant vu par le contrat : il joue un tour, et l'arrête.
pub(super) trait AssistantTurns: Sync {
    /// L'assistant joué.
    fn assistant(&self) -> Assistant;

    /// Joue `turn` avec le message « Bonjour ».
    ///
    /// # Errors
    ///
    /// Ce que rend l'assistant.
    fn play(
        &self,
        turn: ContractTurn<'_>,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), AssistantError>;

    /// Arrête le tour en cours.
    fn halt(&self);
}

impl AssistantTurns for &dyn ClaudeCode {
    fn assistant(&self) -> Assistant {
        Assistant::ClaudeCode
    }

    fn play(
        &self,
        turn: ContractTurn<'_>,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), AssistantError> {
        let settings = if turn.chosen_settings {
            TurnSettings {
                model: Some(ClaudeModel::Opus),
                effort: Some(Effort::Max),
                changes_after_web: ChangesAfterWeb::Allowed,
            }
        } else {
            TurnSettings::default()
        };
        self.send(
            ClaudeTurn {
                workspace: turn.workspace,
                conversation: turn.conversation,
                settings,
                tools: turn.tools,
                servers: turn.servers,
            },
            "Bonjour",
            on_event,
        )
    }

    fn halt(&self) {
        self.stop();
    }
}

impl AssistantTurns for &dyn Codex {
    fn assistant(&self) -> Assistant {
        Assistant::Codex
    }

    fn play(
        &self,
        turn: ContractTurn<'_>,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), AssistantError> {
        let settings = if turn.chosen_settings {
            CodexTurnSettings {
                model: Some(CodexModel::new("gpt-6-luna").unwrap()),
                effort: Some(CodexEffort::Common(Effort::Low)),
                changes_after_web: ChangesAfterWeb::Allowed,
            }
        } else {
            CodexTurnSettings::default()
        };
        self.send(
            CodexTurn {
                workspace: turn.workspace,
                conversation: turn.conversation,
                settings: &settings,
                tools: turn.tools,
                servers: turn.servers,
            },
            "Bonjour",
            on_event,
        )
    }

    fn halt(&self) {
        self.stop();
    }
}

/// Deux assistants préparés pour le contrat des tours, dans l'espace de travail `workspace`.
pub(super) struct AssistantCases<'a> {
    /// L'espace de travail où chaque tour est joué.
    pub(super) workspace: &'a WorkspaceLocation,
    /// Un assistant connecté, dont chaque tour annonce `replayed`, puis se termine.
    pub(super) replaying: &'a dyn AssistantTurns,
    /// Les événements annoncés par chaque tour de `replaying`.
    pub(super) replayed: &'a [ClaudeEvent],
    /// Un assistant dont chaque tour annonce au moins un événement, puis attend d'être arrêté.
    pub(super) hanging: &'a dyn AssistantTurns,
}

/// Joue tout le contrat des tours.
pub(super) fn assistant_turns_contract(cases: &AssistantCases<'_>) {
    a_turn_gives_every_event_in_order(cases);
    a_continued_conversation_gives_every_event_in_order(cases);
    a_conversation_continued_with_chosen_settings_gives_every_event_in_order(cases);
    a_turn_offering_the_app_tools_gives_every_event_in_order(cases);
    a_turn_offering_servers_gives_every_event_in_order(cases);
    stopping_without_a_turn_changes_nothing(cases);
    a_running_turn_is_alone_and_stops_on_request(cases);
}

/// Un tour neuf, aux réglages par défaut, sans outils ni serveurs.
const fn plain(workspace: &WorkspaceLocation) -> ContractTurn<'_> {
    ContractTurn {
        workspace,
        conversation: None,
        chosen_settings: false,
        tools: None,
        servers: &[],
    }
}

/// Les événements du tour `turn` de `assistant`, et comment il s'est terminé.
fn played(
    assistant: &dyn AssistantTurns,
    turn: ContractTurn<'_>,
) -> (Result<(), AssistantError>, Vec<ClaudeEvent>) {
    let mut events = Vec::new();
    let end = assistant.play(turn, &mut |event| events.push(event));
    (end, events)
}

/// Le tour `turn` de `replaying` va jusqu'au bout et donne chaque événement dans l'ordre.
fn gives_every_event_in_order(cases: &AssistantCases<'_>, turn: ContractTurn<'_>) {
    let (end, events) = played(cases.replaying, turn);
    assert_eq!(end, Ok(()));
    assert_eq!(events, cases.replayed);
}

fn a_turn_gives_every_event_in_order(cases: &AssistantCases<'_>) {
    gives_every_event_in_order(cases, plain(cases.workspace));
}

fn a_continued_conversation_gives_every_event_in_order(cases: &AssistantCases<'_>) {
    let conversation = ConversationId::new("conversation-1").unwrap();
    gives_every_event_in_order(
        cases,
        ContractTurn {
            conversation: Some(&conversation),
            ..plain(cases.workspace)
        },
    );
}

fn a_conversation_continued_with_chosen_settings_gives_every_event_in_order(
    cases: &AssistantCases<'_>,
) {
    let conversation = ConversationId::new("conversation-1").unwrap();
    gives_every_event_in_order(
        cases,
        ContractTurn {
            conversation: Some(&conversation),
            chosen_settings: true,
            ..plain(cases.workspace)
        },
    );
}

fn a_turn_offering_the_app_tools_gives_every_event_in_order(cases: &AssistantCases<'_>) {
    let key = AppToolsKey::new("clé-du-tour").unwrap();
    gives_every_event_in_order(
        cases,
        ContractTurn {
            tools: Some(&key),
            ..plain(cases.workspace)
        },
    );
}

fn a_turn_offering_servers_gives_every_event_in_order(cases: &AssistantCases<'_>) {
    let servers = [
        ServerName::new("claude.ai Noota").unwrap(),
        ServerName::new("mon serveur").unwrap(),
    ];
    gives_every_event_in_order(
        cases,
        ContractTurn {
            servers: &servers,
            ..plain(cases.workspace)
        },
    );
}

fn stopping_without_a_turn_changes_nothing(cases: &AssistantCases<'_>) {
    cases.replaying.halt();
    gives_every_event_in_order(cases, plain(cases.workspace));
}

fn a_running_turn_is_alone_and_stops_on_request(cases: &AssistantCases<'_>) {
    let assistant = cases.hanging.assistant();
    let (sender, received) = mpsc::channel();
    thread::scope(|scope| {
        let running = scope.spawn(|| {
            cases.hanging.play(plain(cases.workspace), &mut |event| {
                sender.send(event).unwrap()
            })
        });
        received.recv_timeout(WAITING_LIMIT).unwrap();
        let second = played(cases.hanging, plain(cases.workspace));
        cases.hanging.halt();
        assert_eq!(second, (Err(AssistantError::Busy(assistant)), Vec::new()));
        assert_eq!(
            running.join().unwrap(),
            Err(AssistantError::Stopped(assistant))
        );
    });
}
