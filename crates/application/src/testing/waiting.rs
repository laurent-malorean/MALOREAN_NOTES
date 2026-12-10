//! Attendre dans un test, toujours en un temps borné : un état qui n'arrive jamais (erreur
//! introduite par la mutation : une réponse supprimée, un tour jamais arrêté) fait échouer le test
//! au lieu de le faire tourner jusqu'au délai de la mutation (fiche 0184, complément du 10/12).

use std::thread;
use std::time::Duration;

/// L'attente au plus d'un état dans un test : bien au-delà de ce qu'il faut à un test normal.
pub const WAITING_LIMIT: Duration = Duration::from_secs(10);

/// L'intervalle entre deux regards sur l'état attendu.
const STEP: Duration = Duration::from_millis(5);

/// Vrai dès que `reached` l'est, faux s'il ne l'est pas encore après [`WAITING_LIMIT`].
pub fn reached_in_time(reached: impl Fn() -> bool) -> bool {
    let steps = WAITING_LIMIT.as_millis() / STEP.as_millis();
    (0..steps).any(|_| {
        if reached() {
            return true;
        }
        thread::sleep(STEP);
        false
    })
}

/// Attend que `reached` soit vrai.
///
/// # Panics
///
/// Quand il ne l'est pas après [`WAITING_LIMIT`] : le message dit ce qui était attendu (`what`).
pub fn wait_until(what: &str, reached: impl Fn() -> bool) {
    assert!(
        reached_in_time(reached),
        "{what} : toujours pas après {WAITING_LIMIT:?}"
    );
}

/// Ce qui se fait quand la valeur disparaît, même quand le test échoue avant : arrêter un tour de
/// Claude Code qui attend, pour que les fils du test finissent et que le test échoue au lieu
/// d'attendre sans fin.
#[derive(Debug)]
pub struct OnDrop<F: FnMut()>(pub F);

impl<F: FnMut()> Drop for OnDrop<F> {
    fn drop(&mut self) {
        (self.0)();
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    #[test]
    fn a_state_already_reached_is_not_awaited() {
        assert!(reached_in_time(|| true));
        wait_until("rien", || true);
    }

    #[test]
    fn a_state_reached_later_is_awaited() {
        let looks = Cell::new(0);
        assert!(reached_in_time(|| {
            looks.set(looks.get() + 1);
            looks.get() == 3
        }));
        assert_eq!(looks.get(), 3);
    }

    #[test]
    fn the_limit_is_ten_seconds() {
        assert_eq!(WAITING_LIMIT, Duration::from_secs(10));
    }

    #[test]
    fn what_is_dropped_runs_its_action() {
        let done = Cell::new(false);
        drop(OnDrop(|| done.set(true)));
        assert!(done.get());
    }
}
