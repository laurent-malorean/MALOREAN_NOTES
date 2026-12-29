//! La fin d'un tour de Claude Code, avec un faux Claude Code : avec ou sans bilan, en erreur ou non.

use application::AssistantError;
use domain::assistant::Assistant;
use domain::claude::TurnOutcome;

use crate::claude_code_cli::{FakeClaude, INIT, SUMMARY, summary};

/// Un flux enregistré avec le vrai `claude` : une conversation inconnue, en erreur.
const UNKNOWN_CONVERSATION: &str = include_str!("../claude_streams/unknown_conversation.jsonl");

#[test]
fn a_summarized_turn_ends_well_even_when_claude_code_exits_in_error() {
    let fake = FakeClaude::new(UNKNOWN_CONVERSATION, "exit 1");
    let (end, events) = fake.turn(None, "Bonjour");
    assert_eq!(end, Ok(()));
    assert_eq!(
        events,
        vec![summary(
            TurnOutcome::Failed(
                "No conversation found with session ID: 00000000-0000-0000-0000-000000000000"
                    .to_owned()
            ),
            0,
            0
        )]
    );
}

#[test]
fn a_turn_with_several_summaries_ends_well_even_when_claude_code_exits_in_error() {
    let fake = FakeClaude::new(&format!("{SUMMARY}\n{SUMMARY}"), "exit 1");
    assert_eq!(fake.turn(None, "Bonjour").0, Ok(()));
}

#[test]
fn claude_code_exiting_in_error_without_summary_fails_the_turn() {
    let fake = FakeClaude::new(INIT, "exit 3");
    assert_eq!(
        fake.turn(None, "Bonjour").0,
        Err(AssistantError::Failed(
            Assistant::ClaudeCode,
            "aucun bilan".to_owned()
        ))
    );
}

#[test]
fn claude_code_exiting_in_error_with_a_reason_gives_the_reason_instead_of_no_summary() {
    let fake = FakeClaude::new("", "echo \"error: unknown option '--x'\" >&2; exit 1");
    assert_eq!(
        fake.turn(None, "Bonjour").0,
        Err(AssistantError::Failed(
            Assistant::ClaudeCode,
            "error: unknown option '--x'".to_owned()
        ))
    );
}

#[test]
fn the_reason_keeps_only_the_last_lines_of_what_claude_code_says() {
    let fake = FakeClaude::new(
        "",
        "for n in 1 2 3 4 5; do echo \"ligne $n\" >&2; done; exit 1",
    );
    assert_eq!(
        fake.turn(None, "Bonjour").0,
        Err(AssistantError::Failed(
            Assistant::ClaudeCode,
            "ligne 3 ligne 4 ligne 5".to_owned()
        ))
    );
}

#[test]
fn claude_code_exiting_well_without_summary_ends_the_turn_well() {
    let fake = FakeClaude::new(INIT, "exit 0");
    assert_eq!(fake.turn(None, "Bonjour").0, Ok(()));
}
