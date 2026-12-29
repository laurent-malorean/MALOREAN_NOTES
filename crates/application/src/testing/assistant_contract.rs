//! Contrat des tours d'un assistant, commun à Claude Code et à Codex (fiche 0190) : joué à
//! l'identique sur les deux faux et sur les deux adaptateurs qui lancent leur programme. Chaque
//! colonne y ajoute ce qui lui est propre (`claude_contract`, `codex_contract`).

use std::sync::mpsc;
use std::thread;

use domain::app_tools::AppToolsKey;
use domain::assistant::{Assistant, TurnId};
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
    /// Le numéro du tour.
    pub(super) id: TurnId,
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

    /// Arrête le tour `turn` ; sans tour, la connexion.
    fn halt(&self, turn: Option<TurnId>);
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
                id: turn.id,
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

    fn halt(&self, turn: Option<TurnId>) {
        self.stop(turn);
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
                id: turn.id,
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

    fn halt(&self, turn: Option<TurnId>) {
        self.stop(turn);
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
    several_turns_run_at_once_and_each_stops_on_request(cases);
}

/// Le tour joué par défaut.
const FIRST: TurnId = TurnId::new(1);

/// Un autre tour, joué en même temps.
const SECOND: TurnId = TurnId::new(2);

/// Un tour neuf, aux réglages par défaut, sans outils ni serveurs.
const fn plain(workspace: &WorkspaceLocation) -> ContractTurn<'_> {
    ContractTurn {
        id: FIRST,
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
    cases.replaying.halt(None);
    cases.replaying.halt(Some(FIRST));
    gives_every_event_in_order(cases, plain(cases.workspace));
}

fn several_turns_run_at_once_and_each_stops_on_request(cases: &AssistantCases<'_>) {
    let assistant = cases.hanging.assistant();
    let (first_sender, first_received) = mpsc::channel();
    let (second_sender, second_received) = mpsc::channel();
    let second_turn = ContractTurn {
        id: SECOND,
        ..plain(cases.workspace)
    };
    thread::scope(|scope| {
        let first = scope.spawn(|| {
            cases.hanging.play(plain(cases.workspace), &mut |event| {
                first_sender.send(event).unwrap();
            })
        });
        first_received.recv_timeout(WAITING_LIMIT).unwrap();
        // Un autre tour commence et répond pendant le premier ; le même tour, non.
        let second = scope.spawn(|| {
            cases.hanging.play(second_turn, &mut |event| {
                second_sender.send(event).unwrap();
            })
        });
        let answered = second_received.recv_timeout(WAITING_LIMIT);
        let again = played(cases.hanging, plain(cases.workspace));
        // Annuler une connexion n'arrête aucun tour ; arrêter un tour laisse l'autre.
        cases.hanging.halt(None);
        let first_untouched = !first.is_finished();
        cases.hanging.halt(Some(FIRST));
        let first_end = first.join().unwrap();
        let second_untouched = !second.is_finished();
        cases.hanging.halt(Some(SECOND));
        let second_end = second.join().unwrap();
        assert!(answered.is_ok());
        assert_eq!(again, (Err(AssistantError::Busy(assistant)), Vec::new()));
        assert!(first_untouched && second_untouched);
        assert_eq!(first_end, Err(AssistantError::Stopped(assistant)));
        assert_eq!(second_end, Err(AssistantError::Stopped(assistant)));
    });
}
