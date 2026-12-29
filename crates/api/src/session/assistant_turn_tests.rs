//! Contrat de session commun aux deux colonnes d'assistant (fiche 0190) : chaque test est joué
//! sur la colonne Claude Code et sur la colonne Codex, chacune avec son faux assistant.

use std::sync::Arc;
use std::thread;
use std::time::Duration;

use application::testing::waiting::{OnDrop, wait_until};
use application::testing::{
    FakeClaudeCode, FakeCodex, FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore,
};
use application::{ClaudeCode, Codex};
use domain::assistant::TurnId;
use domain::claude::{
    ActionId, ActionKind, ActionOutcome, ClaudeAction, ConversationId, TurnOutcome, TurnSettings,
    TurnSummary,
};
use domain::codex::CodexTurnSettings;

use super::*;
use crate::ActionKindItem;

const NOTES: &str = "/Users/moi/Notes";

/// Le tour joué par défaut, et un autre joué en même temps.
const FIRST: TurnId = TurnId::new(1);
const SECOND: TurnId = TurnId::new(2);

/// Une colonne d'assistant, avec son faux assistant.
trait Column: Sync {
    /// L'assistant de la colonne.
    fn assistant(&self) -> Assistant;
    /// Une session dont la colonne passe par le faux assistant, ou par aucun si `without`.
    fn session(&self, without: bool) -> Session;
    /// Envoie `message` par la colonne, en continuant `conversation`.
    fn send(
        &self,
        session: &Session,
        turn: TurnId,
        message: &str,
        conversation: Option<&ConversationId>,
        on_event: &mut dyn FnMut(ClaudeEventItem),
    ) -> Result<(), ApiError>;
    /// Arrête le tour `turn` de la colonne, par la session.
    fn stop(&self, session: &Session, turn: TurnId);
    /// Arrête le faux assistant lui-même.
    fn halt(&self, turn: TurnId);
    /// Les tours reçus par le faux assistant : espace de travail, conversation, message.
    fn requests(&self) -> Vec<(String, Option<String>, String)>;
}

fn empty_session() -> Session {
    let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::default()));
    Session::new(
        Arc::new(opener),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    )
}

struct ClaudeColumn(Arc<FakeClaudeCode>);

impl Column for ClaudeColumn {
    fn assistant(&self) -> Assistant {
        Assistant::ClaudeCode
    }

    fn session(&self, without: bool) -> Session {
        let session = empty_session();
        if without {
            session
        } else {
            session.with_claude(Arc::clone(&self.0) as Arc<dyn ClaudeCode>)
        }
    }

    fn send(
        &self,
        session: &Session,
        turn: TurnId,
        message: &str,
        conversation: Option<&ConversationId>,
        on_event: &mut dyn FnMut(ClaudeEventItem),
    ) -> Result<(), ApiError> {
        session.send_to_claude(
            turn,
            message,
            conversation,
            TurnSettings::default(),
            on_event,
        )
    }

    fn stop(&self, session: &Session, turn: TurnId) {
        session.stop_claude(Some(turn));
    }

    fn halt(&self, turn: TurnId) {
        ClaudeCode::stop(&*self.0, Some(turn));
    }

    fn requests(&self) -> Vec<(String, Option<String>, String)> {
        self.0
            .requests()
            .into_iter()
            .map(|(workspace, conversation, _, message)| {
                (
                    workspace.as_str().to_owned(),
                    conversation.map(|id| id.as_str().to_owned()),
                    message,
                )
            })
            .collect()
    }
}

struct CodexColumn(Arc<FakeCodex>);

impl Column for CodexColumn {
    fn assistant(&self) -> Assistant {
        Assistant::Codex
    }

    fn session(&self, without: bool) -> Session {
        let session = empty_session();
        if without {
            session
        } else {
            session.with_codex(Arc::clone(&self.0) as Arc<dyn Codex>)
        }
    }

    fn send(
        &self,
        session: &Session,
        turn: TurnId,
        message: &str,
        conversation: Option<&ConversationId>,
        on_event: &mut dyn FnMut(ClaudeEventItem),
    ) -> Result<(), ApiError> {
        let settings = CodexTurnSettings::default();
        session.send_to_codex(turn, message, conversation, &settings, on_event)
    }

    fn stop(&self, session: &Session, turn: TurnId) {
        session.stop_codex(Some(turn));
    }

    fn halt(&self, turn: TurnId) {
        Codex::stop(&*self.0, Some(turn));
    }

    fn requests(&self) -> Vec<(String, Option<String>, String)> {
        self.0
            .requests()
            .into_iter()
            .map(|(workspace, conversation, _, message, _, _)| {
                (
                    workspace.as_str().to_owned(),
                    conversation.map(|id| id.as_str().to_owned()),
                    message,
                )
            })
            .collect()
    }
}

/// Les deux colonnes, dont le faux assistant annonce `events` à chaque tour, puis se termine (ou
/// attend d'être arrêté si `hanging`).
fn columns(events: &[ClaudeEvent], hanging: bool) -> [Box<dyn Column>; 2] {
    let events = events.to_vec();
    if hanging {
        [
            Box::new(ClaudeColumn(Arc::new(FakeClaudeCode::hanging(
                events.clone(),
            )))),
            Box::new(CodexColumn(Arc::new(FakeCodex::hanging(events)))),
        ]
    } else {
        [
            Box::new(ClaudeColumn(Arc::new(FakeClaudeCode::replaying(
                events.clone(),
            )))),
            Box::new(CodexColumn(Arc::new(FakeCodex::replaying(events)))),
        ]
    }
}

/// Une session de `column` où l'espace de travail des notes est ouvert.
fn opened(column: &dyn Column) -> Session {
    let session = column.session(false);
    session.add_workspace("Notes", NOTES).unwrap();
    session
}

/// Un tour de `column` dans `session`, et ce que l'interface en a reçu.
fn turn(
    column: &dyn Column,
    session: &Session,
    message: &str,
) -> (Result<(), ApiError>, Vec<ClaudeEventItem>) {
    let mut items = Vec::new();
    let end = column.send(session, FIRST, message, None, &mut |item| items.push(item));
    (end, items)
}

fn id(text: &str) -> ActionId {
    ActionId::new(text).unwrap()
}

fn started(conversation: &str) -> ClaudeEvent {
    ClaudeEvent::ConversationStarted(ConversationId::new(conversation).unwrap())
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

fn finished(action: &str, outcome: ActionOutcome) -> ClaudeEvent {
    ClaudeEvent::ActionFinished {
        id: id(action),
        outcome,
    }
}

fn summary() -> ClaudeEvent {
    ClaudeEvent::Summary(TurnSummary {
        outcome: TurnOutcome::Succeeded,
        duration: Duration::from_millis(1200),
        tokens: 34,
    })
}

/// Les notes que l'interface apprend modifiées pendant un tour qui annonce `events`, dans
/// chaque colonne.
fn changed_notes(events: &[ClaudeEvent]) -> Vec<Vec<String>> {
    columns(events, false)
        .iter()
        .map(|column| {
            let (_, items) = turn(&**column, &opened(&**column), "Range mes notes");
            items
                .into_iter()
                .filter_map(|item| match item {
                    ClaudeEventItem::ChangedNote { path } => Some(path),
                    _ => None,
                })
                .collect()
        })
        .collect()
}

#[test]
fn a_turn_is_played_in_the_open_workspace_and_relayed_to_the_interface() {
    for column in columns(&[started("c1"), summary()], false) {
        let (end, items) = turn(&*column, &opened(&*column), "Bonjour");
        assert_eq!(end, Ok(()));
        assert_eq!(
            items,
            vec![
                ClaudeEventItem::ConversationStarted {
                    conversation: "c1".to_owned()
                },
                ClaudeEventItem::Summary {
                    failure: None,
                    duration_ms: 1200,
                    tokens: 34,
                }
            ]
        );
        assert_eq!(
            column.requests(),
            [(NOTES.to_owned(), None, "Bonjour".to_owned())]
        );
    }
}

#[test]
fn nothing_is_sent_before_a_workspace_is_open() {
    for column in columns(&[summary()], false) {
        let (end, items) = turn(&*column, &column.session(false), "Bonjour");
        assert_eq!(
            end.unwrap_err().message,
            "aucun espace de travail n'est ouvert"
        );
        assert!(items.is_empty());
        assert!(column.requests().is_empty());
    }
}

#[test]
fn without_its_assistant_the_turn_says_it_is_missing() {
    for column in columns(&[summary()], false) {
        let session = column.session(true);
        session.add_workspace("Notes", NOTES).unwrap();
        let (end, _) = turn(&*column, &session, "Bonjour");
        assert_eq!(
            end.unwrap_err().message,
            AssistantError::Missing(column.assistant()).to_string()
        );
        // Arrêter sans assistant ne change rien.
        column.stop(&session, FIRST);
    }
}

#[test]
fn the_conversation_named_by_the_interface_is_continued() {
    for column in columns(&[started("c1"), summary()], false) {
        let session = opened(&*column);
        let c7 = ConversationId::new("c7").unwrap();
        column
            .send(&session, FIRST, "Un", Some(&c7), &mut |_| {})
            .unwrap();
        turn(&*column, &session, "Deux").0.unwrap();
        let conversations: Vec<_> = column
            .requests()
            .into_iter()
            .map(|(_, conversation, _)| conversation)
            .collect();
        assert_eq!(conversations, [Some("c7".to_owned()), None]);
    }
}

#[test]
fn two_conversations_answer_at_once_and_each_stops_on_request() {
    for column in columns(&[started("c1")], true) {
        let column = &*column;
        let session = opened(column);
        thread::scope(|scope| {
            // Les faux tours s'arrêtent même si le test échoue avant : le test échoue au lieu
            // d'attendre sans fin.
            let _stops = OnDrop(|| [FIRST, SECOND].into_iter().for_each(|id| column.halt(id)));
            let play = |id| {
                let session = &session;
                scope.spawn(move || {
                    let mut items = Vec::new();
                    let end = column.send(session, id, "Bonjour", None, &mut |item| {
                        items.push(item);
                    });
                    (end.unwrap_err().message, items)
                })
            };
            let first = play(FIRST);
            wait_until("le premier tour demandé", || column.requests().len() == 1);
            let second = play(SECOND);
            wait_until("le second tour demandé", || column.requests().len() == 2);
            let (busy, _) = turn(column, &session, "Encore");
            assert_eq!(
                busy.unwrap_err().message,
                AssistantError::Busy(column.assistant()).to_string()
            );
            let stopped = AssistantError::Stopped(column.assistant()).to_string();
            let conversation = "c1".to_owned();
            let announced = vec![ClaudeEventItem::ConversationStarted { conversation }];
            column.stop(&session, FIRST);
            wait_until("le premier tour arrêté", || first.is_finished());
            assert!(!second.is_finished());
            assert_eq!(first.join().unwrap(), (stopped.clone(), announced.clone()));
            column.stop(&session, SECOND);
            wait_until("le second tour arrêté", || second.is_finished());
            assert_eq!(second.join().unwrap(), (stopped, announced));
        });
    }
}

#[test]
fn each_note_written_or_edited_in_the_workspace_is_announced() {
    let notes = changed_notes(&[
        action("w", ActionKind::Write, "/Users/moi/Notes/Projets/plan.md"),
        finished("w", ActionOutcome::Succeeded),
        action("e", ActionKind::Edit, "courses.md"),
        finished("e", ActionOutcome::Succeeded),
    ]);
    assert_eq!(notes, [["Projets/plan.md", "courses.md"]; 2]);
}

#[test]
fn a_failed_or_refused_write_changes_no_note() {
    let notes = changed_notes(&[
        action("w", ActionKind::Write, "/Users/moi/Notes/plan.md"),
        ClaudeEvent::ActionRefused { id: id("w") },
        finished("w", ActionOutcome::Failed),
        finished("w", ActionOutcome::Succeeded),
    ]);
    assert_eq!(notes, [Vec::<String>::new(), Vec::new()]);
}

#[test]
fn reading_or_writing_outside_the_notes_changes_no_note() {
    let notes = changed_notes(&[
        action("r", ActionKind::Read, "/Users/moi/Notes/plan.md"),
        finished("r", ActionOutcome::Succeeded),
        action("o", ActionKind::Write, "/Users/moi/Ailleurs/plan.md"),
        finished("o", ActionOutcome::Succeeded),
        action("t", ActionKind::Write, "/Users/moi/Notes/liste.txt"),
        finished("t", ActionOutcome::Succeeded),
        action(
            "u",
            ActionKind::Edit,
            "/Users/moi/Notes/../Ailleurs/plan.md",
        ),
        finished("u", ActionOutcome::Succeeded),
        finished("inconnue", ActionOutcome::Succeeded),
    ]);
    assert_eq!(notes, [Vec::<String>::new(), Vec::new()]);
}

#[test]
fn the_changed_note_follows_the_end_of_its_action() {
    let events = [
        action("w", ActionKind::Write, "/Users/moi/Notes/plan.md"),
        finished("w", ActionOutcome::Succeeded),
    ];
    for column in columns(&events, false) {
        let (_, items) = turn(&*column, &opened(&*column), "Écris un plan");
        assert_eq!(
            items,
            vec![
                ClaudeEventItem::ActionStarted {
                    agent: None,
                    id: "w".to_owned(),
                    action: ActionKindItem::Write,
                    tool: None,
                    target: Some("/Users/moi/Notes/plan.md".to_owned()),
                },
                ClaudeEventItem::ActionFinished {
                    id: "w".to_owned(),
                    succeeded: true,
                },
                ClaudeEventItem::ChangedNote {
                    path: "plan.md".to_owned(),
                },
            ]
        );
    }
}
