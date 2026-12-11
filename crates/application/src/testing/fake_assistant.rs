//! Ce que partagent les faux assistants, `FakeClaudeCode` et `FakeCodex` (fiche 0190) : un seul
//! tour ou une seule connexion à la fois, qui attend d'être arrêté s'il le faut, et la connexion
//! ou la déconnexion qui réussit ou échoue.

use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

use domain::assistant::Assistant;

use super::waiting::WAITING_LIMIT;
use crate::AssistantError;

/// La cause d'un faux tour que personne n'a arrêté à temps.
const NEVER_STOPPED: &str = "le faux tour n'a jamais été arrêté";

#[derive(Debug, Default)]
struct Turn {
    running: bool,
    stopped: bool,
}

/// Le tour ou la connexion en cours d'un faux assistant : un seul à la fois, arrêté sur demande.
#[derive(Debug, Default)]
pub(super) struct FakeRunning {
    turn: Mutex<Turn>,
    stopped: Condvar,
}

impl FakeRunning {
    fn turn(&self) -> MutexGuard<'_, Turn> {
        self.turn.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Vrai pendant un tour ou une connexion.
    pub(super) fn is_running(&self) -> bool {
        self.turn().running
    }

    /// Commence un tour ou une connexion, seul : sinon, `assistant` est occupé.
    pub(super) fn begin(&self, assistant: Assistant) -> Result<(), AssistantError> {
        let mut turn = self.turn();
        if turn.running {
            return Err(AssistantError::Busy(assistant));
        }
        *turn = Turn {
            running: true,
            stopped: false,
        };
        Ok(())
    }

    /// Attend d'être arrêté si `waits`, puis termine le tour ou la connexion : arrêté ou non.
    pub(super) fn end(&self, assistant: Assistant, waits: bool) -> Result<(), AssistantError> {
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
            return Err(AssistantError::Failed(assistant, NEVER_STOPPED.to_owned()));
        }
        if turn.stopped {
            Err(AssistantError::Stopped(assistant))
        } else {
            Ok(())
        }
    }

    /// Arrête le tour ou la connexion en cours, s'il y en a un.
    pub(super) fn stop(&self) {
        let mut turn = self.turn();
        turn.stopped = turn.running;
        self.stopped.notify_all();
    }
}

/// Comment se connectent et se déconnectent les faux assistants.
#[derive(Debug, Clone, Copy, Default)]
pub(super) struct FakeSignIn {
    /// La connexion attend le navigateur jusqu'à être annulée.
    pub(super) waits: bool,
    /// Ni la connexion ni la déconnexion n'aboutissent.
    pub(super) fails: bool,
}

impl FakeSignIn {
    /// Déconnecte `assistant` s'il n'est pas occupé : `Ok` si son état doit devenir déconnecté.
    pub(super) fn log_out(
        self,
        assistant: Assistant,
        running: &FakeRunning,
    ) -> Result<(), AssistantError> {
        if running.is_running() {
            return Err(AssistantError::Busy(assistant));
        }
        if self.fails {
            return Err(AssistantError::LogoutFailed(assistant));
        }
        Ok(())
    }

    /// Connecte `assistant`, seul : donne `address` à `on_address`, attend le navigateur s'il le
    /// faut ; `Ok` si son état doit devenir connecté.
    pub(super) fn log_in(
        self,
        assistant: Assistant,
        running: &FakeRunning,
        address: &str,
        on_address: &mut dyn FnMut(&str),
    ) -> Result<(), AssistantError> {
        running.begin(assistant)?;
        on_address(address);
        running.end(assistant, self.waits)?;
        if self.fails {
            return Err(AssistantError::LoginFailed(assistant));
        }
        Ok(())
    }
}
