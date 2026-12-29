//! Contrat de Claude Code : joué à l'identique sur le faux et sur l'adaptateur qui lance le
//! programme `claude` (lui-même remplacé, dans les tests, par un faux Claude Code qui rejoue un
//! flux enregistré).

use std::sync::mpsc;
use std::thread;

use domain::assistant::{Assistant, TurnId};
use domain::claude::{ClaudeEvent, TurnSettings};
use domain::external_servers::ExternalServer;

use crate::testing::assistant_contract::{AssistantCases, assistant_turns_contract};
use crate::testing::waiting::WAITING_LIMIT;
use crate::{
    AssistantError, ClaudeAccount, ClaudeCode, ClaudeStatus, ClaudeTurn, WorkspaceLocation,
};

/// Deux Claude Code préparés pour le contrat, dans l'espace de travail `workspace`.
#[derive(Debug)]
pub struct ClaudeCodes<'a> {
    /// L'espace de travail où chaque tour est joué.
    pub workspace: WorkspaceLocation,
    /// Un Claude Code connecté, dont chaque tour annonce `replayed`, puis se termine.
    pub replaying: &'a dyn ClaudeCode,
    /// Les événements annoncés par chaque tour de `replaying`.
    pub replayed: Vec<ClaudeEvent>,
    /// Un Claude Code dont chaque tour annonce au moins un événement, puis attend d'être arrêté.
    pub hanging: &'a dyn ClaudeCode,
}

/// Joue tout le contrat : celui des tours, commun aux assistants, et l'état d'un Claude Code
/// connecté.
pub fn claude_code_contract(codes: &ClaudeCodes<'_>) {
    assert!(matches!(codes.replaying.status(), ClaudeStatus::Ready(_)));
    assistant_turns_contract(&AssistantCases {
        workspace: &codes.workspace,
        replaying: &codes.replaying,
        replayed: &codes.replayed,
        hanging: &codes.hanging,
    });
}

/// Un Claude Code préparé pour le contrat de la liste des serveurs MCP extérieurs.
#[derive(Debug)]
pub struct ClaudeServers<'a> {
    /// Un Claude Code connecté qui connaît `known`.
    pub knowing: &'a dyn ClaudeCode,
    /// Les serveurs qu'il connaît, tels qu'il les donne.
    pub known: Vec<ExternalServer>,
}

/// Joue tout le contrat de la liste des serveurs MCP extérieurs.
pub fn claude_servers_contract(servers: &ClaudeServers<'_>) {
    claude_code_gives_the_servers_it_knows_with_their_state(servers);
    listing_the_servers_again_gives_the_same_list(servers);
}

fn claude_code_gives_the_servers_it_knows_with_their_state(servers: &ClaudeServers<'_>) {
    assert_eq!(
        servers.knowing.external_servers(),
        Ok(servers.known.clone())
    );
}

fn listing_the_servers_again_gives_the_same_list(servers: &ClaudeServers<'_>) {
    servers.knowing.external_servers().unwrap();
    assert_eq!(
        servers.knowing.external_servers(),
        Ok(servers.known.clone())
    );
}

/// Deux Claude Code connectés, préparés pour le contrat du compte Claude.
#[derive(Debug)]
pub struct ClaudeAccounts<'a> {
    /// L'espace de travail où un tour est tenté pendant une connexion.
    pub workspace: WorkspaceLocation,
    /// Un Claude Code dont la connexion donne `address`, puis le connecte à `account`.
    pub signing_in: &'a dyn ClaudeCode,
    /// L'adresse de connexion qu'il donne.
    pub address: String,
    /// Le compte auquel il se connecte.
    pub account: ClaudeAccount,
    /// Un Claude Code dont la connexion donne une adresse, puis attend le navigateur jusqu'à être
    /// annulée.
    pub waiting: &'a dyn ClaudeCode,
}

/// Joue tout le contrat du compte Claude.
pub fn claude_account_contract(accounts: &ClaudeAccounts<'_>) {
    logging_out_leaves_claude_code_logged_out(accounts);
    logging_in_gives_the_sign_in_address_then_the_account(accounts);
    a_login_waiting_for_the_browser_is_alone_and_cancelled_on_request(accounts);
}

fn logging_out_leaves_claude_code_logged_out(accounts: &ClaudeAccounts<'_>) {
    assert_eq!(accounts.signing_in.log_out(), Ok(()));
    assert_eq!(accounts.signing_in.status(), ClaudeStatus::LoggedOut);
}

fn logging_in_gives_the_sign_in_address_then_the_account(accounts: &ClaudeAccounts<'_>) {
    let mut addresses = Vec::new();
    let end = accounts
        .signing_in
        .log_in(&mut |address| addresses.push(address.to_owned()));
    assert_eq!(end, Ok(()));
    assert_eq!(addresses, std::slice::from_ref(&accounts.address));
    assert_eq!(
        accounts.signing_in.status(),
        ClaudeStatus::Ready(accounts.account.clone())
    );
}

fn a_login_waiting_for_the_browser_is_alone_and_cancelled_on_request(
    accounts: &ClaudeAccounts<'_>,
) {
    let (sender, received) = mpsc::channel();
    thread::scope(|scope| {
        let running = scope.spawn(|| {
            accounts.waiting.log_in(&mut |address| {
                sender.send(address.to_owned()).unwrap();
            })
        });
        received.recv_timeout(WAITING_LIMIT).unwrap();
        let mut addresses = 0;
        let second = accounts.waiting.log_in(&mut |_| addresses += 1);
        let logged_out = accounts.waiting.log_out();
        let mut events = Vec::new();
        let a_turn = accounts.waiting.send(
            ClaudeTurn {
                id: TurnId::new(1),
                workspace: &accounts.workspace,
                conversation: None,
                settings: TurnSettings::default(),
                tools: None,
                servers: &[],
            },
            "Bonjour",
            &mut |event| events.push(event),
        );
        accounts.waiting.stop(None);
        assert_eq!(
            (second, addresses),
            (Err(AssistantError::Busy(Assistant::ClaudeCode)), 0)
        );
        assert_eq!(logged_out, Err(AssistantError::Busy(Assistant::ClaudeCode)));
        assert_eq!(
            (a_turn, events),
            (Err(AssistantError::Busy(Assistant::ClaudeCode)), Vec::new())
        );
        assert_eq!(
            running.join().unwrap(),
            Err(AssistantError::Stopped(Assistant::ClaudeCode))
        );
    });
    assert!(matches!(accounts.waiting.status(), ClaudeStatus::Ready(_)));
}
