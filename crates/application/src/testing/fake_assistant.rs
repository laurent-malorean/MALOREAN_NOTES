//! Ce que partagent les faux assistants, `FakeClaudeCode` et `FakeCodex` (fiche 0190) : plusieurs
//! tours ou une seule connexion à la fois, qui attendent d'être arrêtés s'il le faut, et la connexion
//! ou la déconnexion qui réussit ou échoue.

use std::collections::HashMap;
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

use domain::assistant::{Assistant, TurnId};

use super::waiting::WAITING_LIMIT;
use crate::AssistantError;

/// La cause d'un faux tour que personne n'a arrêté à temps.
const NEVER_STOPPED: &str = "le faux tour n'a jamais été arrêté";

/// Les tours en cours d'un faux assistant (sans tour, sa connexion), et si chacun a été arrêté :
/// plusieurs tours à la fois, une connexion seule.
#[derive(Debug, Default)]
pub(super) struct FakeRunning {
    turns: Mutex<HashMap<Option<TurnId>, bool>>,
    stopped: Condvar,
}

impl FakeRunning {
    fn turns(&self) -> MutexGuard<'_, HashMap<Option<TurnId>, bool>> {
        self.turns.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Vrai pendant un tour ou une connexion.
    pub(super) fn is_running(&self) -> bool {
        !self.turns().is_empty()
    }

    /// Commence le tour `turn`, ou une connexion : `assistant` est occupé si ce tour ou une
    /// connexion est en cours, ou si une connexion commence pendant un tour.
    pub(super) fn begin(
        &self,
        assistant: Assistant,
        turn: Option<TurnId>,
    ) -> Result<(), AssistantError> {
        let mut turns = self.turns();
        let busy = match turn {
            Some(_) => turns.contains_key(&turn) || turns.contains_key(&None),
            None => !turns.is_empty(),
        };
        if busy {
            return Err(AssistantError::Busy(assistant));
        }
        turns.insert(turn, false);
        Ok(())
    }

    /// Attend d'être arrêté si `waits`, puis termine le tour ou la connexion : arrêté ou non.
    pub(super) fn end(
        &self,
        assistant: Assistant,
        turn: Option<TurnId>,
        waits: bool,
    ) -> Result<(), AssistantError> {
        let turns = self.turns();
        // Borné : un tour que la session n'arrête jamais (erreur introduite par la mutation) finit
        // en échec après [`WAITING_LIMIT`], et le test échoue au lieu d'attendre sans fin (fiche
        // 0184, complément du 10/12).
        let (mut turns, waited) = self
            .stopped
            .wait_timeout_while(turns, WAITING_LIMIT, |turns| {
                waits && turns.get(&turn) == Some(&false)
            })
            .unwrap_or_else(PoisonError::into_inner);
        let stopped = turns.remove(&turn) == Some(true);
        if waited.timed_out() {
            return Err(AssistantError::Failed(assistant, NEVER_STOPPED.to_owned()));
        }
        if stopped {
            Err(AssistantError::Stopped(assistant))
        } else {
            Ok(())
        }
    }

    /// Arrête le tour `turn` (sans tour, la connexion) s'il est en cours.
    pub(super) fn stop(&self, turn: Option<TurnId>) {
        if let Some(stopped) = self.turns().get_mut(&turn) {
            *stopped = true;
        }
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
        running.begin(assistant, None)?;
        on_address(address);
        running.end(assistant, None, self.waits)?;
        if self.fails {
            return Err(AssistantError::LoginFailed(assistant));
        }
        Ok(())
    }
}
