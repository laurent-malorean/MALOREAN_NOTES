//! Les annonces de `codex app-server` traduites : un tour enregistré avec le vrai Codex
//! (0.162.0-alpha.17.2, `gpt-5.6-luna`, effort `low`, dossier jetable, chemins remplacés par
//! `/Users/moi`), puis des lignes écrites à la main pour chaque cas.

use super::*;

const TURN: &str = include_str!("../tests/codex_streams/turn.jsonl");
const RESUMED: &str = include_str!("../tests/codex_streams/resumed.jsonl");

const MAIN: &str = "01a25bce-d364-73b1-891a-b75006506524";
const SPAWN: &str = "exec-95db83b8-48cb-4616-a8ec-3481862f6c3b";
const PATCH: &str = "exec-b29fada0-d857-4aee-bd55-e90c36c128f2";

fn id(text: &str) -> ActionId {
    ActionId::new(text).unwrap()
}

/// Le lecteur d'un tour commencé dans la conversation `MAIN`, et ses événements de début.
fn reader() -> (CodexReader, Vec<ClaudeEvent>) {
    let mut reader = CodexReader::default();
    let thread = serde_json::json!({"id": MAIN, "model": "gpt-5.6-luna"});
    let started = reader.started(&thread);
    (reader, started)
}

/// Tous les événements des annonces d'un flux, après son début.
fn all_events(lines: &str) -> (CodexReader, Vec<ClaudeEvent>) {
    let (mut reader, _) = reader();
    let events = lines
        .lines()
        .filter_map(|line| serde_json::from_str::<Value>(line).ok())
        .flat_map(|value| reader.events_of(&value))
        .collect();
    (reader, events)
}

fn line(text: &str) -> Vec<ClaudeEvent> {
    let (mut reader, _) = reader();
    reader.events_of(&serde_json::from_str(text).unwrap())
}

#[test]
fn the_start_gives_the_conversation_and_the_model() {
    let (_, started) = reader();
    assert_eq!(
        started,
        [
            ClaudeEvent::ConversationStarted(ConversationId::new(MAIN).unwrap()),
            ClaudeEvent::ModelUsed("gpt-5.6-luna".to_owned()),
        ]
    );
}

#[test]
fn a_continued_conversation_counts_only_the_tokens_of_its_turn() {
    let (_, events) = all_events(RESUMED);
    let summary = events.last().unwrap();
    assert_eq!(
        *summary,
        ClaudeEvent::Summary(TurnSummary {
            outcome: TurnOutcome::Succeeded,
            duration: Duration::from_millis(2753),
            tokens: 98_730 - 81_745,
        })
    );
}

#[test]
fn a_start_without_a_conversation_gives_nothing() {
    let mut reader = CodexReader::default();
    assert!(
        reader
            .started(&serde_json::json!({"model": "m"}))
            .is_empty()
    );
}

#[test]
fn the_recorded_turn_gives_messages_actions_sub_agent_and_summary() {
    let (reader, events) = all_events(TURN);
    let shown: Vec<String> = events
        .iter()
        .filter(|event| {
            !matches!(
                event,
                ClaudeEvent::UsageLimits(_) | ClaudeEvent::ContextFilled(_)
            )
        })
        .map(|event| format!("{event:?}"))
        .collect();
    assert!(reader.finished());
    let expected = [
        "Message { agent: None, text: \"I’ll perform the requested note search",
        "ActionStarted { agent: None, action: ClaudeAction { id: ActionId(\"exec-b1e0e2af-29fe-4334-a172-36ee8c2539fb\"), kind: AppTool(SearchNotes)",
        "ActionFinished { id: ActionId(\"exec-b1e0e2af-29fe-4334-a172-36ee8c2539fb\"), outcome: Succeeded }",
        "ActionStarted { agent: None, action: ClaudeAction { id: ActionId(\"exec-95db83b8-48cb-4616-a8ec-3481862f6c3b\"), kind: SubAgent, target: Some(\"Reply with only the word 'ok'.\") } }",
        "ActionFinished { id: ActionId(\"exec-95db83b8-48cb-4616-a8ec-3481862f6c3b\"), outcome: Succeeded }",
        "Message { agent: Some(ActionId(\"exec-95db83b8-48cb-4616-a8ec-3481862f6c3b\")), text: \"ok\" }",
        "SubAgentFinished { id: ActionId(\"exec-95db83b8-48cb-4616-a8ec-3481862f6c3b\"), state: Done, duration: 1.822s, tokens: 9759, actions: 0 }",
        "ActionStarted { agent: None, action: ClaudeAction { id: ActionId(\"exec-beaf324e-88b2-41ac-a1fd-6c4a99903c94\"), kind: WebSearch, target: Some(\"Example Domain\") } }",
        "ActionFinished { id: ActionId(\"exec-beaf324e-88b2-41ac-a1fd-6c4a99903c94\"), outcome: Succeeded }",
        "ActionStarted { agent: None, action: ClaudeAction { id: ActionId(\"exec-b29fada0-d857-4aee-bd55-e90c36c128f2:0\"), kind: Write, target: Some(\"/Users/moi/dehors.md\") } }",
        "ActionStarted { agent: None, action: ClaudeAction { id: ActionId(\"exec-b29fada0-d857-4aee-bd55-e90c36c128f2:1\"), kind: Edit, target: Some(\"/Users/moi/Notes/courses.md\") } }",
        "ActionFinished { id: ActionId(\"exec-b29fada0-d857-4aee-bd55-e90c36c128f2:0\"), outcome: Succeeded }",
        "ActionFinished { id: ActionId(\"exec-b29fada0-d857-4aee-bd55-e90c36c128f2:1\"), outcome: Succeeded }",
        "Message { agent: None, text: \"Completed all four requests",
        "Summary(TurnSummary { outcome: Succeeded, duration: 17.928s, tokens: 81745 })",
    ];
    assert_eq!(shown.len(), expected.len(), "{shown:#?}");
    for (shown, expected) in shown.iter().zip(expected) {
        assert!(shown.starts_with(expected), "{shown}\n≠ {expected}");
    }
}

#[test]
fn the_context_is_the_last_request_of_the_conversation_on_the_model_window() {
    let (_, events) = all_events(TURN);
    let filled: Vec<ContextFill> = events
        .iter()
        .filter_map(|event| match event {
            ClaudeEvent::ContextFilled(fill) => Some(*fill),
            _ => None,
        })
        .collect();
    // Sept annonces de jetons, dont une du sous-agent, qui ne remplit pas le contexte.
    assert_eq!(filled.len(), 6);
    assert_eq!(
        filled.last(),
        Some(&ContextFill {
            used: 16949,
            size: 258_400
        })
    );
}

#[test]
fn a_model_window_of_zero_or_unknown_fills_no_context() {
    let usage = |window: &str| {
        line(&format!(
            r#"{{"method":"thread/tokenUsage/updated","params":{{"threadId":"{MAIN}","tokenUsage":{{"total":{{"totalTokens":20}},"last":{{"totalTokens":10}}{window}}}}}}}"#
        ))
    };
    assert!(usage(r#","modelContextWindow":0"#).is_empty());
    assert!(usage("").is_empty());
    assert_eq!(
        usage(r#","modelContextWindow":1"#),
        [ClaudeEvent::ContextFilled(ContextFill {
            used: 10,
            size: 1
        })]
    );
}

#[test]
fn the_usage_limits_give_the_session_and_the_week() {
    let (_, events) = all_events(TURN);
    let limits = events.iter().find_map(|event| match event {
        ClaudeEvent::UsageLimits(limits) => Some(limits.clone()),
        _ => None,
    });
    assert_eq!(
        limits,
        Some(UsageLimits {
            reached: false,
            windows: vec![
                UsageWindow {
                    period: LimitPeriod::Session,
                    percent: 0,
                    resets_at: 1_796_854_254
                },
                UsageWindow {
                    period: LimitPeriod::Week,
                    percent: 2,
                    resets_at: 1_797_172_967
                },
            ],
        })
    );
}

#[test]
fn a_reached_limit_says_so_and_rounds_the_share() {
    let events = line(
        r#"{"method":"account/rateLimits/updated","params":{"rateLimits":{"primary":{"usedPercent":99.6,"windowDurationMins":300,"resetsAt":5},"secondary":{"usedPercent":3,"windowDurationMins":60,"resetsAt":6},"rateLimitReachedType":"primary"}}}"#,
    );
    assert_eq!(
        events,
        [ClaudeEvent::UsageLimits(UsageLimits {
            reached: true,
            windows: vec![UsageWindow {
                period: LimitPeriod::Session,
                percent: 100,
                resets_at: 5
            }],
        })]
    );
}

#[test]
fn limits_without_any_known_window_and_not_reached_are_not_announced() {
    assert!(
        line(r#"{"method":"account/rateLimits/updated","params":{"rateLimits":{"primary":null,"secondary":null,"rateLimitReachedType":null}}}"#)
            .is_empty()
    );
}

#[test]
fn the_paths_of_a_file_change_are_kept_for_its_approval() {
    let (mut reader, _) = reader();
    for value in TURN
        .lines()
        .map(|line| serde_json::from_str::<Value>(line).unwrap())
        .take_while(|value| value["method"] != "item/fileChange/requestApproval")
    {
        reader.events_of(&value);
    }
    assert_eq!(
        reader.change_paths(PATCH),
        [
            PathBuf::from("/Users/moi/dehors.md"),
            PathBuf::from("/Users/moi/Notes/courses.md")
        ]
    );
    assert!(reader.change_paths("inconnue").is_empty());
}

#[test]
fn a_renamed_file_counts_its_new_place_too() {
    let (mut reader, _) = reader();
    reader.events_of(&serde_json::json!({"method": "item/started", "params": {"threadId": MAIN, "item": {"type": "fileChange", "id": "p", "changes": [{"path": "/N/a.md", "kind": {"type": "update", "move_path": "/N/b.md"}}]}}}));
    assert_eq!(
        reader.change_paths("p"),
        [PathBuf::from("/N/a.md"), PathBuf::from("/N/b.md")]
    );
}

#[test]
fn a_refused_file_change_is_refused_or_held_back_change_by_change() {
    let (mut reader, _) = reader();
    reader.events_of(&serde_json::json!({"method": "item/started", "params": {"threadId": MAIN, "item": {"type": "fileChange", "id": "p", "changes": [{"path": "/N/a.md", "kind": {"type": "add"}}, {"path": "/N/b.md", "kind": {"type": "delete"}}]}}}));
    assert_eq!(
        reader.refused("p", FileChangeDecision::Outside),
        [
            ClaudeEvent::ActionRefused { id: id("p:0") },
            ClaudeEvent::ActionRefused { id: id("p:1") }
        ]
    );
    assert_eq!(
        reader.refused("p", FileChangeDecision::HeldBack),
        [
            ClaudeEvent::ChangeHeldBack { id: id("p:0") },
            ClaudeEvent::ChangeHeldBack { id: id("p:1") }
        ]
    );
    assert!(reader.refused("p", FileChangeDecision::Accept).is_empty());
    let declined = reader.events_of(&serde_json::json!({"method": "item/completed", "params": {"threadId": MAIN, "item": {"type": "fileChange", "id": "p", "status": "declined", "changes": []}}}));
    assert_eq!(
        declined,
        [
            ClaudeEvent::ActionFinished {
                id: id("p:0"),
                outcome: ActionOutcome::Failed
            },
            ClaudeEvent::ActionFinished {
                id: id("p:1"),
                outcome: ActionOutcome::Failed
            }
        ]
    );
}

#[test]
fn a_deleted_file_is_an_edit_and_an_added_one_a_write() {
    let events = line(
        r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"fileChange","id":"p","changes":[{"path":"/N/a.md","kind":{"type":"delete"}},{"path":"/N/b.md","kind":{"type":"add"}}]}}}"#,
    );
    let kinds: Vec<ActionKind> = events
        .into_iter()
        .filter_map(|event| match event {
            ClaudeEvent::ActionStarted { action, .. } => Some(action.kind),
            _ => None,
        })
        .collect();
    assert_eq!(kinds, [ActionKind::Edit, ActionKind::Write]);
}

#[test]
fn an_app_tool_that_refuses_for_the_web_guard_in_its_result_is_held_back_and_failed() {
    let refused = serde_json::json!({"method": "item/completed", "params": {"threadId": MAIN, "item": {"type": "mcpToolCall", "id": "m", "server": "malorean_notes", "tool": "create_note", "status": "completed", "result": {"content": [{"type": "text", "text": HELD_BACK}], "isError": true}}}});
    let (mut reader, _) = reader();
    assert_eq!(
        reader.events_of(&refused),
        [
            ClaudeEvent::ChangeHeldBack { id: id("m") },
            ClaudeEvent::ActionFinished {
                id: id("m"),
                outcome: ActionOutcome::Failed
            }
        ]
    );
}

#[test]
fn an_app_tool_held_back_by_the_web_guard_is_said_held_back() {
    let error = serde_json::json!({"method": "item/completed", "params": {"threadId": MAIN, "item": {"type": "mcpToolCall", "id": "m", "server": "malorean_notes", "tool": "create_note", "status": "failed", "error": {"message": HELD_BACK}}}});
    let (mut reader, _) = reader();
    assert_eq!(
        reader.events_of(&error),
        [
            ClaudeEvent::ChangeHeldBack { id: id("m") },
            ClaudeEvent::ActionFinished {
                id: id("m"),
                outcome: ActionOutcome::Failed
            }
        ]
    );
}

#[test]
fn an_app_tool_names_its_target_and_another_server_its_tool() {
    let app = line(
        r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"mcpToolCall","id":"m","server":"malorean_notes","tool":"read_note","arguments":{"path":"courses.md"}}}}"#,
    );
    assert_eq!(
        app,
        [ClaudeEvent::ActionStarted {
            agent: None,
            action: ClaudeAction {
                id: id("m"),
                kind: ActionKind::AppTool(AppTool::ReadNote),
                target: Some("courses.md".to_owned())
            }
        }]
    );
    let other = line(
        r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"mcpToolCall","id":"m","server":"notion","tool":"search","arguments":{}}}}"#,
    );
    assert!(
        matches!(&other[..], [ClaudeEvent::ActionStarted { action, .. }] if action.kind == ActionKind::Other("notion · search".to_owned()) && action.target.is_none())
    );
    let unknown = line(
        r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"mcpToolCall","id":"m","server":"malorean_notes","tool":"neuf"}}}"#,
    );
    assert!(
        matches!(&unknown[..], [ClaudeEvent::ActionStarted { action, .. }] if action.kind == ActionKind::Other("neuf".to_owned()))
    );
}

/// L'action lancée par une ligne, si elle en lance une seule.
fn kind_started(json: &str) -> Option<ActionKind> {
    match &line(json)[..] {
        [ClaudeEvent::ActionStarted { action, .. }] => Some(action.kind.clone()),
        _ => None,
    }
}

#[test]
fn a_chatgpt_connector_names_its_application_and_its_action() {
    assert_eq!(
        kind_started(
            r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"mcpToolCall","id":"m","server":"codex_apps","tool":"google_calendar.search_events","appContext":{"connectorId":"connector_947e","appName":"Google Calendar","actionName":"search_events"}}}}"#
        ),
        Some(ActionKind::Other(
            "Google Calendar · search_events".to_owned()
        ))
    );
    assert_eq!(
        kind_started(
            r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"mcpToolCall","id":"m","server":"codex_apps","tool":"drive.search","appContext":{"appName":"Google Drive"}}}}"#
        ),
        Some(ActionKind::Other("Google Drive · drive.search".to_owned()))
    );
}

#[test]
fn a_web_page_names_its_address() {
    let events = line(
        r#"{"method":"item/completed","params":{"threadId":"t","item":{"type":"webSearch","id":"w","query":"","action":{"type":"openPage","url":"https://example.com"}}}}"#,
    );
    assert_eq!(
        events[0],
        ClaudeEvent::ActionStarted {
            agent: None,
            action: ClaudeAction {
                id: id("w"),
                kind: ActionKind::WebPage,
                target: Some("https://example.com".to_owned())
            }
        }
    );
}

#[test]
fn a_failed_turn_says_why_and_a_failed_tool_fails() {
    let failed = line(
        r#"{"method":"turn/completed","params":{"threadId":"01a25bce-d364-73b1-891a-b75006506524","turn":{"status":"failed","error":{"message":"quota"},"durationMs":5}}}"#,
    );
    assert_eq!(
        failed,
        [ClaudeEvent::Summary(TurnSummary {
            outcome: TurnOutcome::Failed("quota".to_owned()),
            duration: Duration::from_millis(5),
            tokens: 0
        })]
    );
    let interrupted = line(
        r#"{"method":"turn/completed","params":{"threadId":"01a25bce-d364-73b1-891a-b75006506524","turn":{"status":"interrupted"}}}"#,
    );
    assert!(
        matches!(&interrupted[..], [ClaudeEvent::Summary(TurnSummary { outcome: TurnOutcome::Failed(why), .. })] if why == "interrupted")
    );
    let tool = line(
        r#"{"method":"item/completed","params":{"threadId":"t","item":{"type":"mcpToolCall","id":"m","status":"failed","error":{"message":"non"}}}}"#,
    );
    assert_eq!(
        tool,
        [ClaudeEvent::ActionFinished {
            id: id("m"),
            outcome: ActionOutcome::Failed
        }]
    );
}

#[test]
fn a_sub_agent_that_fails_or_stops_says_so_and_counts_its_actions() {
    let (mut reader, _) = reader();
    let spawned = serde_json::json!({"method": "item/completed", "params": {"threadId": MAIN, "item": {"type": "collabAgentToolCall", "id": SPAWN, "tool": "spawnAgent", "status": "completed", "receiverThreadIds": ["enfant"]}}});
    reader.events_of(&spawned);
    let tool = serde_json::json!({"method": "item/started", "params": {"threadId": "enfant", "item": {"type": "mcpToolCall", "id": "m", "server": "malorean_notes", "tool": "list_tags"}}});
    let started = reader.events_of(&tool);
    assert!(
        matches!(&started[..], [ClaudeEvent::ActionStarted { agent: Some(agent), .. }] if agent == &id(SPAWN))
    );
    for (status, state) in [
        ("failed", AgentState::Failed),
        ("interrupted", AgentState::Stopped),
    ] {
        let done = serde_json::json!({"method": "turn/completed", "params": {"threadId": "enfant", "turn": {"status": status}}});
        assert_eq!(
            reader.events_of(&done),
            [ClaudeEvent::SubAgentFinished {
                id: id(SPAWN),
                state,
                duration: Duration::ZERO,
                tokens: 0,
                actions: 1
            }]
        );
    }
    assert!(!reader.finished());
}

#[test]
fn other_collaboration_tools_and_unknown_lines_give_nothing() {
    assert!(line(r#"{"method":"item/started","params":{"threadId":"t","item":{"type":"collabAgentToolCall","id":"c","tool":"wait"}}}"#).is_empty());
    assert!(line(r#"{"method":"item/completed","params":{"threadId":"t","item":{"type":"reasoning","id":"r"}}}"#).is_empty());
    assert!(line(r#"{"method":"item/completed","params":{"threadId":"t","item":{"type":"agentMessage","id":"a","text":""}}}"#).is_empty());
    assert!(line(r#"{"method":"nouveau","params":{}}"#).is_empty());
    assert!(line(r#"{"method":"turn/completed","params":{"threadId":"inconnue","turn":{"status":"completed"}}}"#).is_empty());
}
