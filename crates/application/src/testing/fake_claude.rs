//! Faux Claude Code, en mémoire (voir `claude_contract`).

use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

use super::waiting::WAITING_LIMIT;

use domain::app_tools::AppToolsKey;
use domain::claude::{ClaudeEvent, ConversationId, TurnSettings};
use domain::external_servers::{ExternalServer, ServerName};

use crate::{ClaudeAccount, ClaudeCode, ClaudeError, ClaudeStatus, ClaudeTurn, WorkspaceLocation};

/// Un tour demandé : l'espace de travail, la conversation continuée, les réglages, le message.
pub type ClaudeRequest = (
    WorkspaceLocation,
    Option<ConversationId>,
    TurnSettings,
    String,
);

/// La cause d'un faux tour que personne n'a arrêté à temps.
const NEVER_STOPPED: &str = "le faux tour n'a jamais été arrêté";

#[derive(Debug, Default)]
struct Turn {
    running: bool,
    stopped: bool,
}

/// Claude Code qui annonce toujours les mêmes événements à chaque tour, puis se termine, ou
/// attend d'être arrêté. Il est prêt, sauf s'il reçoit une autre vérification de la connexion. Il
/// garde chaque tour demandé. Se déconnecter le laisse déconnecté ; se connecter donne
/// [`FakeClaudeCode::SIGN_IN_ADDRESS`], puis le connecte au compte prévu, ou attend d'être arrêté.
#[derive(Debug, Default)]
pub struct FakeClaudeCode {
    status: Mutex<Option<ClaudeStatus>>,
    events: Vec<ClaudeEvent>,
    hangs: bool,
    signed_in_as: ClaudeAccount,
    login_waits: bool,
    auth_fails: bool,
    turn: Mutex<Turn>,
    stopped: Condvar,
    requests: Mutex<Vec<ClaudeRequest>>,
    tools_keys: Mutex<Vec<Option<AppToolsKey>>>,
    external: Option<Result<Vec<ExternalServer>, ClaudeError>>,
    allowed_servers: Mutex<Vec<Vec<ServerName>>>,
}

impl FakeClaudeCode {
    /// L'adresse de connexion que donne le faux Claude Code.
    pub const SIGN_IN_ADDRESS: &str = "https://claude.ai/oauth/authorize?faux=1";

    /// Un Claude Code dont chaque tour annonce `events`, puis se termine.
    #[must_use]
    pub fn replaying(events: Vec<ClaudeEvent>) -> Self {
        Self {
            events,
            ..Self::default()
        }
    }

    /// Un Claude Code dont chaque tour annonce `events`, puis attend d'être arrêté.
    #[must_use]
    pub fn hanging(events: Vec<ClaudeEvent>) -> Self {
        Self {
            events,
            hangs: true,
            ..Self::default()
        }
    }

    /// Le même Claude Code, dont la vérification de la connexion donne `status`.
    #[must_use]
    pub fn with_status(self, status: ClaudeStatus) -> Self {
        *self.status.lock().unwrap_or_else(PoisonError::into_inner) = Some(status);
        self
    }

    /// Le même Claude Code, que se connecter connecte à `account`.
    #[must_use]
    pub fn signing_in_as(mut self, account: ClaudeAccount) -> Self {
        self.signed_in_as = account;
        self
    }

    /// Le même Claude Code, dont la connexion attend le navigateur jusqu'à être annulée.
    #[must_use]
    pub const fn waiting_for_the_browser(mut self) -> Self {
        self.login_waits = true;
        self
    }

    /// Le même Claude Code, qui ne parvient ni à se connecter, ni à se déconnecter.
    #[must_use]
    pub const fn failing_to_sign_in(mut self) -> Self {
        self.auth_fails = true;
        self
    }

    /// Le même Claude Code, qui connaît ces serveurs MCP extérieurs ; sans cet appel, il n'en
    /// connaît aucun.
    #[must_use]
    pub fn knowing_servers(mut self, servers: Vec<ExternalServer>) -> Self {
        self.external = Some(Ok(servers));
        self
    }

    /// Le même Claude Code, qui ne donne pas la liste de ses serveurs MCP extérieurs : `error`.
    #[must_use]
    pub fn failing_to_list_servers(mut self, error: ClaudeError) -> Self {
        self.external = Some(Err(error));
        self
    }

    /// Les serveurs MCP extérieurs permis reçus à chaque tour demandé, dans l'ordre.
    pub fn allowed_servers(&self) -> Vec<Vec<ServerName>> {
        self.allowed_servers
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// Les tours demandés, dans l'ordre.
    pub fn requests(&self) -> Vec<ClaudeRequest> {
        self.requests
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// La clé des outils de l'application reçue à chaque tour demandé, dans l'ordre.
    pub fn tools_keys(&self) -> Vec<Option<AppToolsKey>> {
        self.tools_keys
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn turn(&self) -> MutexGuard<'_, Turn> {
        self.turn.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn set_status(&self, status: ClaudeStatus) {
        *self.status.lock().unwrap_or_else(PoisonError::into_inner) = Some(status);
    }

    /// Commence un tour ou une connexion, seul : sinon, Claude Code est occupé.
    fn begin(&self) -> Result<(), ClaudeError> {
        let mut turn = self.turn();
        if turn.running {
            return Err(ClaudeError::Busy);
        }
        *turn = Turn {
            running: true,
            stopped: false,
        };
        Ok(())
    }

    /// Attend d'être arrêté si `waits`, puis termine le tour ou la connexion : arrêté ou non.
    fn end(&self, waits: bool) -> Result<(), ClaudeError> {
        let turn = self.turn();
        // Borné : un tour que la session n'arrête jamais (erreur introduite par la mutation) finit
        // en échec après [`WAITING_LIMIT`], et le test échoue au lieu d'attendre sans fin (fiche
        // 0184, complément du 10/12).
        let (mut turn, waited) = self
            .stopped
            .wait_timeout_while(turn, WAITING_LIMIT, |turn| waits && !turn.stopped)
            .unwrap_or_else(PoisonError::into_inner);
        turn.running = false;
        if waited.timed_out() {
            return Err(ClaudeError::Failed(NEVER_STOPPED.to_owned()));
        }
        if turn.stopped {
            Err(ClaudeError::Stopped)
        } else {
            Ok(())
        }
    }
}

impl ClaudeCode for FakeClaudeCode {
    fn status(&self) -> ClaudeStatus {
        self.status
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
            .unwrap_or_else(|| ClaudeStatus::Ready(ClaudeAccount::default()))
    }

    fn external_servers(&self) -> Result<Vec<ExternalServer>, ClaudeError> {
        self.external.clone().unwrap_or_else(|| Ok(Vec::new()))
    }

    fn log_out(&self) -> Result<(), ClaudeError> {
        if self.turn().running {
            return Err(ClaudeError::Busy);
        }
        if self.auth_fails {
            return Err(ClaudeError::LogoutFailed);
        }
        self.set_status(ClaudeStatus::LoggedOut);
        Ok(())
    }

    fn log_in(&self, on_address: &mut dyn FnMut(&str)) -> Result<(), ClaudeError> {
        self.begin()?;
        on_address(Self::SIGN_IN_ADDRESS);
        self.end(self.login_waits)?;
        if self.auth_fails {
            return Err(ClaudeError::LoginFailed);
        }
        self.set_status(ClaudeStatus::Ready(self.signed_in_as.clone()));
        Ok(())
    }

    fn send(
        &self,
        ClaudeTurn {
            workspace,
            conversation,
            settings,
            tools,
            servers,
        }: ClaudeTurn<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), ClaudeError> {
        self.begin()?;
        self.tools_keys
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push(tools.cloned());
        self.allowed_servers
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push(servers.to_vec());
        self.requests
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push((
                workspace.clone(),
                conversation.cloned(),
                settings,
                message.to_owned(),
            ));
        self.events.iter().cloned().for_each(&mut *on_event);
        self.end(self.hangs)
    }

    fn stop(&self) {
        let mut turn = self.turn();
        turn.stopped = turn.running;
        self.stopped.notify_all();
    }
}

#[cfg(test)]
mod tests {
    use domain::claude::{
        ChangesAfterWeb, ClaudeModel, ConversationId, Effort, TurnOutcome, TurnSummary,
    };
    use std::time::Duration;

    use super::*;
    use crate::testing::claude_contract::{
        ClaudeAccounts, ClaudeCodes, ClaudeServers, claude_account_contract, claude_code_contract,
        claude_servers_contract,
    };

    fn started() -> ClaudeEvent {
        ClaudeEvent::ConversationStarted(ConversationId::new("conversation-1").unwrap())
    }

    fn turn_events() -> Vec<ClaudeEvent> {
        vec![
            started(),
            ClaudeEvent::Message {
                agent: None,
                text: "Bonjour !".to_owned(),
            },
            ClaudeEvent::Summary(TurnSummary {
                outcome: TurnOutcome::Succeeded,
                duration: Duration::from_millis(900),
                tokens: 12,
            }),
        ]
    }

    fn workspace() -> WorkspaceLocation {
        WorkspaceLocation::new("/Notes").unwrap()
    }

    #[test]
    fn honours_the_claude_code_contract() {
        let replaying = FakeClaudeCode::replaying(turn_events());
        let hanging = FakeClaudeCode::hanging(vec![started()]);
        claude_code_contract(&ClaudeCodes {
            workspace: workspace(),
            replaying: &replaying,
            replayed: turn_events(),
            hanging: &hanging,
        });
    }

    fn account() -> ClaudeAccount {
        ClaudeAccount {
            email: Some("moi@example.com".to_owned()),
            organization: Some("Moi".to_owned()),
        }
    }

    #[test]
    fn honours_the_claude_account_contract() {
        let signing_in = FakeClaudeCode::default().signing_in_as(account());
        let waiting = FakeClaudeCode::default().waiting_for_the_browser();
        claude_account_contract(&ClaudeAccounts {
            workspace: workspace(),
            signing_in: &signing_in,
            address: FakeClaudeCode::SIGN_IN_ADDRESS.to_owned(),
            account: account(),
            waiting: &waiting,
        });
    }

    #[test]
    fn a_claude_code_failing_to_sign_in_stays_as_it_was() {
        let claude = FakeClaudeCode::default()
            .with_status(ClaudeStatus::LoggedOut)
            .failing_to_sign_in();
        assert_eq!(claude.log_in(&mut |_| {}), Err(ClaudeError::LoginFailed));
        assert_eq!(claude.status(), ClaudeStatus::LoggedOut);
        let ready = FakeClaudeCode::default().failing_to_sign_in();
        assert_eq!(ready.log_out(), Err(ClaudeError::LogoutFailed));
        assert_eq!(
            ready.status(),
            ClaudeStatus::Ready(ClaudeAccount::default())
        );
    }

    #[test]
    fn the_account_never_shows_in_debug_output() {
        let shown = format!("{:?}", ClaudeStatus::Ready(account()));
        assert_eq!(shown, "Ready(ClaudeAccount { .. })");
    }

    #[test]
    fn a_claude_code_given_a_status_reports_it() {
        let claude = FakeClaudeCode::replaying(Vec::new()).with_status(ClaudeStatus::LoggedOut);
        assert_eq!(claude.status(), ClaudeStatus::LoggedOut);
    }

    #[test]
    fn honours_the_claude_servers_contract() {
        use domain::external_servers::ServerState;
        let known = vec![
            ExternalServer {
                name: ServerName::new("claude.ai Noota").unwrap(),
                state: ServerState::Connected,
            },
            ExternalServer {
                name: ServerName::new("mon serveur").unwrap(),
                state: ServerState::ToConnect,
            },
        ];
        let knowing = FakeClaudeCode::default().knowing_servers(known.clone());
        claude_servers_contract(&ClaudeServers {
            knowing: &knowing,
            known,
        });
    }

    #[test]
    fn a_claude_code_knows_the_servers_it_is_given_and_none_otherwise() {
        use domain::external_servers::ServerState;
        let noota = ExternalServer {
            name: ServerName::new("claude.ai Noota").unwrap(),
            state: ServerState::Connected,
        };
        assert_eq!(FakeClaudeCode::default().external_servers(), Ok(Vec::new()));
        let claude = FakeClaudeCode::default().knowing_servers(vec![noota.clone()]);
        assert_eq!(claude.external_servers(), Ok(vec![noota]));
        let failing = FakeClaudeCode::default().failing_to_list_servers(ClaudeError::Missing);
        assert_eq!(failing.external_servers(), Err(ClaudeError::Missing));
    }

    #[test]
    fn the_servers_allowed_at_each_turn_are_kept() {
        let claude = FakeClaudeCode::replaying(Vec::new());
        let noota = ServerName::new("claude.ai Noota").unwrap();
        for servers in [vec![noota.clone()], Vec::new()] {
            claude
                .send(
                    ClaudeTurn {
                        workspace: &workspace(),
                        conversation: None,
                        settings: TurnSettings::default(),
                        tools: None,
                        servers: &servers,
                    },
                    "Un",
                    &mut |_| {},
                )
                .unwrap();
        }
        assert_eq!(claude.allowed_servers(), vec![vec![noota], Vec::new()]);
    }

    #[test]
    fn each_requested_turn_is_kept() {
        let claude = FakeClaudeCode::replaying(Vec::new());
        let conversation = ConversationId::new("conversation-1").unwrap();
        let opus = TurnSettings {
            model: Some(ClaudeModel::Opus),
            effort: Some(Effort::High),
            changes_after_web: ChangesAfterWeb::Allowed,
        };
        let key = AppToolsKey::new("clé").unwrap();
        claude
            .send(
                ClaudeTurn {
                    workspace: &workspace(),
                    conversation: None,
                    settings: TurnSettings::default(),
                    tools: Some(&key),
                    servers: &[],
                },
                "Un",
                &mut |_| {},
            )
            .unwrap();
        claude
            .send(
                ClaudeTurn {
                    workspace: &workspace(),
                    conversation: Some(&conversation),
                    settings: opus,
                    tools: None,
                    servers: &[],
                },
                "Deux",
                &mut |_| {},
            )
            .unwrap();
        assert_eq!(claude.tools_keys(), vec![Some(key), None]);
        assert_eq!(
            claude.requests(),
            vec![
                (workspace(), None, TurnSettings::default(), "Un".to_owned()),
                (workspace(), Some(conversation), opus, "Deux".to_owned()),
            ]
        );
    }
}
