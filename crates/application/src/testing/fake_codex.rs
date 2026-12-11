//! Faux Codex, en mémoire (voir `codex_contract`).

use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

use super::waiting::WAITING_LIMIT;

use domain::app_tools::AppToolsKey;
use domain::claude::{ClaudeEvent, ConversationId};
use domain::codex::CodexTurnSettings;
use domain::external_servers::{ExternalServer, ServerName};

use crate::{
    Codex, CodexAccount, CodexError, CodexModelInfo, CodexStatus, CodexTurn, WorkspaceLocation,
};

/// Un tour demandé : l'espace de travail, la conversation continuée, les réglages, le message, la
/// clé des outils de l'application, les serveurs MCP extérieurs permis.
pub type CodexRequest = (
    WorkspaceLocation,
    Option<ConversationId>,
    CodexTurnSettings,
    String,
    Option<AppToolsKey>,
    Vec<ServerName>,
);

/// La cause d'un faux tour que personne n'a arrêté à temps.
const NEVER_STOPPED: &str = "le faux tour n'a jamais été arrêté";

#[derive(Debug, Default)]
struct Turn {
    running: bool,
    stopped: bool,
}

/// Codex qui annonce toujours les mêmes événements à chaque tour, puis se termine, ou attend
/// d'être arrêté ; il est prêt sauf si on lui donne un autre état, et garde chaque tour demandé.
/// Se déconnecter le laisse déconnecté ; se connecter donne [`FakeCodex::SIGN_IN_ADDRESS`], puis
/// le connecte au compte prévu, ou attend d'être arrêté.
#[derive(Debug, Default)]
pub struct FakeCodex {
    status: Mutex<Option<CodexStatus>>,
    models: Vec<CodexModelInfo>,
    /// Les serveurs MCP extérieurs qu'il connaît ; rien s'il ne donne pas sa liste.
    servers: Option<Vec<ExternalServer>>,
    events: Vec<ClaudeEvent>,
    hangs: bool,
    servers_fail: bool,
    signed_in_as: CodexAccount,
    login_waits: bool,
    auth_fails: bool,
    turn: Mutex<Turn>,
    stopped: Condvar,
    requests: Mutex<Vec<CodexRequest>>,
    /// Appelé pendant chaque tour, avant ses événements : un test y joue ce qu'il faut pendant le
    /// tour (outils de l'application).
    during: Option<During>,
}

/// Ce qu'un tour du faux Codex joue avant ses événements.
type DuringTurn = dyn Fn(Option<&AppToolsKey>, &mut dyn FnMut(ClaudeEvent)) + Send + Sync;

/// [`DuringTurn`], avec une forme de débogage.
struct During(Box<DuringTurn>);

impl std::fmt::Debug for During {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("During")
    }
}

impl FakeCodex {
    /// L'adresse de connexion que donne le faux Codex.
    pub const SIGN_IN_ADDRESS: &str = "https://auth.openai.com/oauth/authorize?faux=1";

    /// Un Codex dont chaque tour annonce `events`, puis se termine.
    #[must_use]
    pub fn replaying(events: Vec<ClaudeEvent>) -> Self {
        Self {
            events,
            ..Self::default()
        }
    }

    /// Un Codex dont chaque tour annonce `events`, puis attend d'être arrêté.
    #[must_use]
    pub fn hanging(events: Vec<ClaudeEvent>) -> Self {
        Self {
            events,
            hangs: true,
            ..Self::default()
        }
    }

    /// Le même Codex, dont chaque tour appelle d'abord `during` avec la clé du tour et de quoi
    /// annoncer des événements.
    #[must_use]
    pub fn playing_during_turn(
        mut self,
        during: impl Fn(Option<&AppToolsKey>, &mut dyn FnMut(ClaudeEvent)) + Send + Sync + 'static,
    ) -> Self {
        self.during = Some(During(Box::new(during)));
        self
    }

    /// Le même Codex, qui propose `models`.
    #[must_use]
    pub fn with_models(mut self, models: Vec<CodexModelInfo>) -> Self {
        self.models = models;
        self
    }

    /// Le même Codex, qui connaît les serveurs MCP extérieurs `servers`.
    #[must_use]
    pub fn with_external_servers(mut self, servers: Vec<ExternalServer>) -> Self {
        self.servers = Some(servers);
        self
    }

    /// Le même Codex, qui ne donne pas la liste de ses serveurs MCP extérieurs.
    #[must_use]
    pub fn failing_to_list_servers(mut self) -> Self {
        self.servers = None;
        self.servers_fail = true;
        self
    }

    /// Le même Codex, dont la vérification de la connexion donne `status`.
    #[must_use]
    pub fn with_status(self, status: CodexStatus) -> Self {
        self.set_status(status);
        self
    }

    /// Le même Codex, que se connecter connecte à `account`.
    #[must_use]
    pub fn signing_in_as(mut self, account: CodexAccount) -> Self {
        self.signed_in_as = account;
        self
    }

    /// Le même Codex, dont la connexion attend le navigateur jusqu'à être annulée.
    #[must_use]
    pub const fn waiting_for_the_browser(mut self) -> Self {
        self.login_waits = true;
        self
    }

    /// Le même Codex, qui ne parvient ni à se connecter, ni à se déconnecter.
    #[must_use]
    pub const fn failing_to_sign_in(mut self) -> Self {
        self.auth_fails = true;
        self
    }

    /// Les tours demandés, dans l'ordre.
    pub fn requests(&self) -> Vec<CodexRequest> {
        self.requests
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn turn(&self) -> MutexGuard<'_, Turn> {
        self.turn.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn set_status(&self, status: CodexStatus) {
        *self.status.lock().unwrap_or_else(PoisonError::into_inner) = Some(status);
    }

    /// Commence un tour ou une connexion, seul : sinon, Codex est occupé.
    fn begin(&self) -> Result<(), CodexError> {
        let mut turn = self.turn();
        if turn.running {
            return Err(CodexError::Busy);
        }
        *turn = Turn {
            running: true,
            stopped: false,
        };
        Ok(())
    }

    /// Attend d'être arrêté si `waits`, puis termine le tour ou la connexion.
    fn end(&self, waits: bool) -> Result<(), CodexError> {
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
            return Err(CodexError::Failed(NEVER_STOPPED.to_owned()));
        }
        if turn.stopped {
            Err(CodexError::Stopped)
        } else {
            Ok(())
        }
    }
}

impl Codex for FakeCodex {
    fn status(&self) -> CodexStatus {
        self.status
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
            .unwrap_or_else(|| CodexStatus::Ready(CodexAccount::default()))
    }

    fn models(&self) -> Result<Vec<CodexModelInfo>, CodexError> {
        Ok(self.models.clone())
    }

    fn external_servers(&self) -> Result<Vec<ExternalServer>, CodexError> {
        if self.servers_fail {
            return Err(CodexError::Failed("délai dépassé".to_owned()));
        }
        Ok(self.servers.clone().unwrap_or_default())
    }

    fn log_out(&self) -> Result<(), CodexError> {
        if self.turn().running {
            return Err(CodexError::Busy);
        }
        if self.auth_fails {
            return Err(CodexError::LogoutFailed);
        }
        self.set_status(CodexStatus::LoggedOut);
        Ok(())
    }

    fn log_in(&self, on_address: &mut dyn FnMut(&str)) -> Result<(), CodexError> {
        self.begin()?;
        on_address(Self::SIGN_IN_ADDRESS);
        self.end(self.login_waits)?;
        if self.auth_fails {
            return Err(CodexError::LoginFailed);
        }
        self.set_status(CodexStatus::Ready(self.signed_in_as.clone()));
        Ok(())
    }

    fn send(
        &self,
        turn: CodexTurn<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), CodexError> {
        self.begin()?;
        self.requests
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push((
                turn.workspace.clone(),
                turn.conversation.cloned(),
                turn.settings.clone(),
                message.to_owned(),
                turn.tools.cloned(),
                turn.servers.to_vec(),
            ));
        if let Some(During(during)) = &self.during {
            during(turn.tools, on_event);
        }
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
    use std::time::Duration;

    use domain::claude::{ChangesAfterWeb, Effort, TurnOutcome, TurnSummary};
    use domain::codex::{CodexEffort, CodexModel};
    use domain::external_servers::ServerState;

    use super::*;
    use crate::testing::codex_contract::{Codexes, codex_contract};

    fn started() -> ClaudeEvent {
        ClaudeEvent::ConversationStarted(ConversationId::new("conversation-1").unwrap())
    }

    fn turn_events() -> Vec<ClaudeEvent> {
        vec![
            started(),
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

    fn models() -> Vec<CodexModelInfo> {
        vec![CodexModelInfo {
            model: CodexModel::new("gpt-6-luna").unwrap(),
            label: "GPT-6-Luna".to_owned(),
            efforts: vec![CodexEffort::Common(Effort::Low), CodexEffort::Ultra],
        }]
    }

    fn servers() -> Vec<ExternalServer> {
        vec![ExternalServer {
            name: ServerName::new("node_repl").unwrap(),
            state: ServerState::Connected,
        }]
    }

    #[test]
    fn honours_the_codex_contract() {
        let replaying = FakeCodex::replaying(turn_events())
            .with_models(models())
            .with_external_servers(servers());
        let hanging = FakeCodex::hanging(vec![started()]);
        codex_contract(&Codexes {
            workspace: workspace(),
            replaying: &replaying,
            replayed: turn_events(),
            models: models(),
            servers: servers(),
            hanging: &hanging,
        });
    }

    #[test]
    fn a_codex_that_does_not_give_its_servers_says_why() {
        assert!(matches!(
            FakeCodex::default()
                .failing_to_list_servers()
                .external_servers(),
            Err(CodexError::Failed(_))
        ));
        assert_eq!(FakeCodex::default().external_servers(), Ok(Vec::new()));
    }

    #[test]
    fn signing_in_gives_the_address_then_the_account() {
        let account = CodexAccount {
            email: Some("moi@example.com".to_owned()),
            plan: Some("plus".to_owned()),
        };
        let codex = FakeCodex::default()
            .with_status(CodexStatus::LoggedOut)
            .signing_in_as(account.clone());
        let mut addresses = Vec::new();
        codex
            .log_in(&mut |address| addresses.push(address.to_owned()))
            .unwrap();
        assert_eq!(addresses, [FakeCodex::SIGN_IN_ADDRESS]);
        assert_eq!(codex.status(), CodexStatus::Ready(account));
        codex.log_out().unwrap();
        assert_eq!(codex.status(), CodexStatus::LoggedOut);
    }

    #[test]
    fn a_login_waiting_for_the_browser_stops_on_request() {
        let codex = FakeCodex::default().waiting_for_the_browser();
        std::thread::scope(|scope| {
            let login = scope.spawn(|| codex.log_in(&mut |_| {}));
            crate::testing::waiting::wait_until("le départ de la connexion", || {
                codex.turn().running
            });
            assert_eq!(codex.log_out(), Err(CodexError::Busy));
            codex.stop();
            assert_eq!(login.join().unwrap(), Err(CodexError::Stopped));
        });
    }

    #[test]
    fn a_codex_failing_to_sign_in_stays_as_it_was() {
        let codex = FakeCodex::default()
            .with_status(CodexStatus::LoggedOut)
            .failing_to_sign_in();
        assert_eq!(codex.log_in(&mut |_| {}), Err(CodexError::LoginFailed));
        assert_eq!(codex.status(), CodexStatus::LoggedOut);
        let ready = FakeCodex::default().failing_to_sign_in();
        assert_eq!(ready.log_out(), Err(CodexError::LogoutFailed));
    }

    #[test]
    fn each_requested_turn_is_kept_and_plays_what_happens_during_it() {
        let codex = FakeCodex::replaying(Vec::new()).playing_during_turn(|key, on_event| {
            if key.is_some() {
                on_event(started());
            }
        });
        let key = AppToolsKey::new("clé").unwrap();
        let settings = CodexTurnSettings {
            model: None,
            effort: Some(CodexEffort::Common(Effort::High)),
            changes_after_web: ChangesAfterWeb::Allowed,
        };
        let allowed = [ServerName::new("node_repl").unwrap()];
        let mut events = Vec::new();
        codex
            .send(
                CodexTurn {
                    workspace: &workspace(),
                    conversation: None,
                    settings: &settings,
                    tools: Some(&key),
                    servers: &allowed,
                },
                "Un",
                &mut |event| events.push(event),
            )
            .unwrap();
        assert_eq!(events, [started()]);
        assert_eq!(
            codex.requests(),
            [(
                workspace(),
                None,
                settings,
                "Un".to_owned(),
                Some(key),
                allowed.to_vec()
            )]
        );
    }
}
