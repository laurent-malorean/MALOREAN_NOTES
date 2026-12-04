//! L'identifiant de corrélation (fiche 0167) : une même action de l'utilisateur traverse plusieurs
//! couches (commande, cas d'usage, verrou, écriture, index) ; chaque événement du journal
//! technique émis pendant elle porte le même numéro, ce qui permet de les retrouver ensemble.

use std::sync::atomic::{AtomicU64, Ordering};

/// Le numéro de la prochaine corrélation. Il repart de 1 à chaque lancement de l'application : le
/// journal écrit une ligne au démarrage, qui sépare les lancements.
static NEXT_CORRELATION: AtomicU64 = AtomicU64::new(1);

/// Joue `work` comme une nouvelle action de l'utilisateur : un span `correlation` au numéro suivant
/// (un nombre, ni titre, ni chemin, ni contenu) que portent tous les événements émis par `work`
/// sur ce fil, quelle que soit la couche qui les émet. À poser une seule fois, à l'entrée d'une
/// commande de l'interface ou d'un appel d'outil, jamais dans un cas d'usage.
///
/// Le span est de niveau `ERROR` pour une seule raison : le filtre du journal retire les spans
/// d'un niveau plus fin que le sien (`MALOREAN_LOG=warn` retirerait un span `INFO`, et les
/// événements perdraient leur numéro) ; `ERROR` passe tous les niveaux. Ce n'est pas une erreur.
pub fn with_correlation<T>(work: impl FnOnce() -> T) -> T {
    let number = NEXT_CORRELATION.fetch_add(1, Ordering::Relaxed);
    tracing::error_span!("correlation", correlation = number).in_scope(work)
}

#[cfg(test)]
mod tests {
    use super::with_correlation;
    use crate::testing::recorded_events;

    #[test]
    fn every_event_of_an_action_carries_its_number_and_nothing_else_does() {
        let events = recorded_events(|| {
            tracing::warn!("avant");
            with_correlation(|| {
                tracing::warn!("premier");
                tracing::info!(target: "other::layer", "second");
            });
            tracing::warn!("après");
        });
        let numbers: Vec<Option<u64>> = events.iter().map(|event| event.correlation).collect();
        assert_eq!(numbers[0], None);
        assert!(numbers[1].is_some());
        assert_eq!(numbers[1], numbers[2]);
        assert_eq!(numbers[3], None);
    }

    #[test]
    fn two_successive_actions_have_different_numbers() {
        let events = recorded_events(|| {
            with_correlation(|| tracing::warn!("une"));
            with_correlation(|| tracing::warn!("deux"));
        });
        assert!(events[0].correlation.is_some());
        assert!(events[1].correlation.is_some());
        assert_ne!(events[0].correlation, events[1].correlation);
    }

    #[test]
    fn the_result_of_the_work_is_given_back() {
        assert_eq!(with_correlation(|| 7), 7);
    }
}
