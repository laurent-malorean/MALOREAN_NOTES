use domain::assistant::Assistant;
use domain::external_servers::{ExternalServer, ServerState};

use super::*;
use crate::testing::{FakeClaudeCode, FakeCodex, FakePreferences};
use crate::{ClaudeAccount, CodexAccount};

fn name(text: &str) -> ServerName {
    ServerName::new(text).unwrap()
}

fn server(text: &str, state: ServerState) -> ExternalServer {
    ExternalServer {
        name: name(text),
        state,
    }
}

fn claude() -> FakeClaudeCode {
    FakeClaudeCode::default().knowing_servers(vec![
        server("claude.ai Slack", ServerState::Connected),
        server("claude.ai Noota", ServerState::Connected),
        server("claude.ai Figma", ServerState::ToConnect),
        server("plugin:rag:rag", ServerState::Failed),
    ])
}

fn listed(listing: ServersListing) -> Vec<(String, ServerState, bool)> {
    let ServersListing::Listed(lines) = listing else {
        panic!("la liste devrait être lue : {listing:?}");
    };
    lines
        .into_iter()
        .map(|line| {
            (
                line.server.name.as_str().to_owned(),
                line.server.state,
                line.allowed,
            )
        })
        .collect()
}

#[test]
fn nothing_is_allowed_at_first() {
    let (claude, preferences) = (claude(), FakePreferences::default());
    let servers = McpServers::new(Some(&claude), &preferences);
    assert_eq!(servers.allowed().unwrap(), []);
    assert_eq!(
        listed(servers.list().unwrap()),
        [
            ("claude.ai Figma".to_owned(), ServerState::ToConnect, false),
            ("claude.ai Noota".to_owned(), ServerState::Connected, false),
            ("claude.ai Slack".to_owned(), ServerState::Connected, false),
        ]
    );
}

#[test]
fn an_allowed_server_is_checked_in_the_list_and_kept_in_the_preferences() {
    let (claude, preferences) = (claude(), FakePreferences::default());
    let servers = McpServers::new(Some(&claude), &preferences);
    servers.allow("claude.ai Noota").unwrap();
    assert_eq!(servers.allowed().unwrap(), [name("claude.ai Noota")]);
    assert_eq!(
        preferences.allowed_servers(Assistant::ClaudeCode).unwrap(),
        [name("claude.ai Noota")]
    );
    let checked: Vec<bool> = listed(servers.list().unwrap())
        .into_iter()
        .map(|(_, _, allowed)| allowed)
        .collect();
    assert_eq!(checked, [false, true, false]);
}

#[test]
fn allowing_twice_keeps_one_and_the_order_of_the_choices() {
    let (claude, preferences) = (claude(), FakePreferences::default());
    let servers = McpServers::new(Some(&claude), &preferences);
    servers.allow("claude.ai Slack").unwrap();
    servers.allow("claude.ai Noota").unwrap();
    servers.allow("claude.ai Slack").unwrap();
    assert_eq!(
        servers.allowed().unwrap(),
        [name("claude.ai Slack"), name("claude.ai Noota")]
    );
}

#[test]
fn a_server_that_is_no_longer_allowed_is_unchecked_and_the_others_stay() {
    let (claude, preferences) = (claude(), FakePreferences::default());
    let servers = McpServers::new(Some(&claude), &preferences);
    servers.allow("claude.ai Slack").unwrap();
    servers.allow("claude.ai Noota").unwrap();
    servers.disallow("claude.ai Slack").unwrap();
    assert_eq!(servers.allowed().unwrap(), [name("claude.ai Noota")]);
    servers.disallow("claude.ai Slack").unwrap();
    servers.disallow("claude.ai Figma").unwrap();
    assert_eq!(servers.allowed().unwrap(), [name("claude.ai Noota")]);
}

#[test]
fn an_allowed_server_that_claude_code_no_longer_knows_stays_checked_and_not_found() {
    let preferences = FakePreferences::default();
    preferences
        .save_allowed_servers(Assistant::ClaudeCode, &[name("claude.ai Notion")])
        .unwrap();
    let claude = claude();
    let servers = McpServers::new(Some(&claude), &preferences);
    let lines = listed(servers.list().unwrap());
    assert_eq!(
        lines[2],
        ("claude.ai Notion".to_owned(), ServerState::NotFound, true)
    );
    servers.disallow("claude.ai Notion").unwrap();
    assert_eq!(listed(servers.list().unwrap()).len(), 3);
}

#[test]
fn a_name_that_is_not_a_name_is_refused() {
    let (claude, preferences) = (claude(), FakePreferences::default());
    let servers = McpServers::new(Some(&claude), &preferences);
    for name in ["", "  ", "a\nb"] {
        assert!(matches!(
            servers.allow(name),
            Err(AppError::InvalidServerName(_))
        ));
        assert!(matches!(
            servers.disallow(name),
            Err(AppError::InvalidServerName(_))
        ));
    }
    assert_eq!(
        servers.allow("a\nb").unwrap_err().to_string(),
        "« a\nb » n'est pas un nom de serveur MCP"
    );
    assert_eq!(
        preferences.allowed_servers(Assistant::ClaudeCode).unwrap(),
        []
    );
}

#[test]
fn without_claude_code_or_without_its_connection_the_list_says_what_to_do() {
    let preferences = FakePreferences::default();
    for (status, reason, sentence) in [
        (
            ClaudeStatus::Missing,
            ServersUnavailable::NotInstalled,
            "Claude Code n'est pas installé sur ce Mac : voyez la colonne Claude Code, puis cliquez sur « Actualiser ».",
        ),
        (
            ClaudeStatus::LoggedOut,
            ServersUnavailable::LoggedOut,
            "Claude Code n'est pas connecté à votre abonnement Claude : connectez-le dans la colonne Claude Code, puis cliquez sur « Actualiser ».",
        ),
        (
            ClaudeStatus::Failed,
            ServersUnavailable::NotAnswering,
            "Claude Code ne répond pas comme prévu : voyez la colonne Claude Code, puis cliquez sur « Actualiser ».",
        ),
        (
            ClaudeStatus::Incompatible("--mcp-config".to_owned()),
            ServersUnavailable::NotAnswering,
            "Claude Code ne répond pas comme prévu : voyez la colonne Claude Code, puis cliquez sur « Actualiser ».",
        ),
    ] {
        let claude = claude().with_status(status);
        assert_eq!(
            McpServers::new(Some(&claude), &preferences).list().unwrap(),
            ServersListing::Unavailable(reason.clone())
        );
        assert_eq!(reason.to_string(), sentence);
    }
    let ready = claude().with_status(ClaudeStatus::Ready(ClaudeAccount::default()));
    assert!(matches!(
        McpServers::new(Some(&ready), &preferences).list().unwrap(),
        ServersListing::Listed(_)
    ));
}

#[test]
fn a_claude_code_that_gives_no_list_says_why() {
    let preferences = FakePreferences::default();
    let missing = FakeClaudeCode::default()
        .failing_to_list_servers(AssistantError::Missing(Assistant::ClaudeCode));
    assert_eq!(
        McpServers::new(Some(&missing), &preferences)
            .list()
            .unwrap(),
        ServersListing::Unavailable(unavailable(&ClaudeStatus::Missing))
    );
    let failed = FakeClaudeCode::default().failing_to_list_servers(AssistantError::Failed(
        Assistant::ClaudeCode,
        "délai dépassé".into(),
    ));
    assert_eq!(
        McpServers::new(Some(&failed), &preferences).list().unwrap(),
        ServersListing::Unavailable(ServersUnavailable::ListFailed(
            "Claude Code s'est arrêté sans répondre : délai dépassé".to_owned()
        ))
    );
    assert_eq!(
        ServersUnavailable::ListFailed(
            "Claude Code s'est arrêté sans répondre : délai dépassé".to_owned()
        )
        .to_string(),
        "Claude Code n'a pas donné la liste de ses serveurs MCP : Claude Code s'est arrêté sans répondre : délai dépassé. Cliquez sur « Actualiser »."
    );
}

#[test]
fn without_any_claude_code_the_list_says_it_is_missing_and_choices_are_still_kept() {
    let preferences = FakePreferences::default();
    let servers = McpServers::new(None, &preferences);
    assert_eq!(
        servers.list().unwrap(),
        ServersListing::Unavailable(unavailable(&ClaudeStatus::Missing))
    );
    servers.allow("claude.ai Noota").unwrap();
    assert_eq!(servers.allowed().unwrap(), [name("claude.ai Noota")]);
}

fn codex() -> FakeCodex {
    FakeCodex::default().with_external_servers(vec![
        server("node_repl", ServerState::Connected),
        server("ChatGPT Google Drive", ServerState::Connected),
        server("linear", ServerState::ToConnect),
    ])
}

#[test]
fn codex_lists_its_own_servers_with_its_own_choice() {
    let (claude, codex, preferences) = (claude(), codex(), FakePreferences::default());
    let claude_servers = McpServers::new(Some(&claude), &preferences);
    let codex_servers = McpServers::for_codex(Some(&codex), &preferences);
    codex_servers.allow("ChatGPT Google Drive").unwrap();
    codex_servers.allow("ChatGPT Google Drive").unwrap();
    claude_servers.allow("claude.ai Noota").unwrap();
    assert_eq!(
        listed(codex_servers.list().unwrap()),
        [
            (
                "ChatGPT Google Drive".to_owned(),
                ServerState::Connected,
                true
            ),
            ("linear".to_owned(), ServerState::ToConnect, false),
            ("node_repl".to_owned(), ServerState::Connected, false),
        ]
    );
    assert_eq!(
        preferences.allowed_servers(Assistant::Codex).unwrap(),
        [name("ChatGPT Google Drive")]
    );
    assert_eq!(
        codex_servers.allowed().unwrap(),
        [name("ChatGPT Google Drive")]
    );
    assert_eq!(claude_servers.allowed().unwrap(), [name("claude.ai Noota")]);
    codex_servers.disallow("ChatGPT Google Drive").unwrap();
    codex_servers.disallow("ChatGPT Google Drive").unwrap();
    assert_eq!(codex_servers.allowed().unwrap(), []);
    assert_eq!(claude_servers.allowed().unwrap(), [name("claude.ai Noota")]);
}

#[test]
fn codex_absent_logged_out_or_mute_says_so_and_sends_to_the_codex_column() {
    let preferences = FakePreferences::default();
    for (codex, reason) in [
        (None, ServersUnavailable::CodexNotInstalled),
        (
            Some(FakeCodex::default().with_status(CodexStatus::Missing)),
            ServersUnavailable::CodexNotInstalled,
        ),
        (
            Some(FakeCodex::default().with_status(CodexStatus::LoggedOut)),
            ServersUnavailable::CodexLoggedOut,
        ),
        (
            Some(FakeCodex::default().with_status(CodexStatus::Failed)),
            ServersUnavailable::CodexNotAnswering,
        ),
    ] {
        let servers = McpServers::for_codex(
            codex.as_ref().map(|codex| codex as &dyn Codex),
            &preferences,
        );
        assert_eq!(
            servers.list().unwrap(),
            ServersListing::Unavailable(reason.clone())
        );
        assert!(reason.to_string().contains("colonne Codex"), "{reason}");
    }
}

#[test]
fn codex_that_does_not_give_its_list_says_why() {
    let (codex, preferences) = (
        FakeCodex::default()
            .with_status(CodexStatus::Ready(CodexAccount::default()))
            .failing_to_list_servers(),
        FakePreferences::default(),
    );
    let listing = McpServers::for_codex(Some(&codex), &preferences)
        .list()
        .unwrap();
    let ServersListing::Unavailable(ServersUnavailable::CodexListFailed(reason)) = listing else {
        panic!("la liste ne devrait pas être lue : {listing:?}");
    };
    assert!(reason.contains("délai dépassé"));
}
