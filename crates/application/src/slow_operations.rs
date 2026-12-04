//! Les opérations lentes (fiche 0167) : le journal technique ne raconte pas un cas normal, mais il
//! garde la trace d'une opération dont la durée dépasse ce que le banc de mesure a relevé de
//! normal (`doc/developpement/performance.md`). Une seule ligne d'avertissement, avec le nom de
//! l'opération et sa durée en millisecondes : jamais un titre, un chemin ni un contenu.

use std::sync::Arc;
use std::time::Duration;

use crate::Uptime;

/// Une opération dont la lenteur intéresse le diagnostic.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SlowOperation {
    /// Ouvrir un espace de travail (ajouter, ouvrir, rouvrir le dernier).
    OpenWorkspace,
    /// Reconstruire l'index de recherche par les mots.
    RebuildIndex,
    /// Chercher des notes par les mots.
    SearchNotes,
    /// Enregistrer une note.
    SaveNote,
}

/// Ouverture d'un espace de travail : 10 s. Mesuré (10 000 notes, 48,6 Mo) : 61 ms quand l'index est
/// à jour, mais 6,2 s la toute première fois, qui construit l'index (une fois, c'est normal). Le
/// seuil est au-dessus de ce premier passage.
pub const OPEN_WORKSPACE_LIMIT: Duration = Duration::from_secs(10);

/// Reconstruction de l'index : 30 s. Mesuré : 6,1 s à 10 000 notes, 375 ms à 1 000. Au-delà de 30 s
/// (cinq fois le chiffre à 10 000 notes), quelque chose cloche (disque, espace démesuré).
pub const REBUILD_INDEX_LIMIT: Duration = Duration::from_secs(30);

/// Recherche par les mots : 1 s. Mesuré : au plus 94 ms à 10 000 notes (mot de deux lettres, qui
/// balaie le texte). Dix fois la pire mesure : l'utilisateur la sent.
pub const SEARCH_NOTES_LIMIT: Duration = Duration::from_secs(1);

/// Enregistrement d'une note : 500 ms. Mesuré : au plus 22,4 ms à 10 000 notes (77 Ko de texte).
/// Plus de vingt fois la pire mesure : un disque ou un verrou qui retient l'écriture.
pub const SAVE_NOTE_LIMIT: Duration = Duration::from_millis(500);

impl SlowOperation {
    /// Son nom dans le journal (champ `operation`).
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Self::OpenWorkspace => "open-workspace",
            Self::RebuildIndex => "rebuild-index",
            Self::SearchNotes => "search-notes",
            Self::SaveNote => "save-note",
        }
    }

    /// La durée au-delà de laquelle elle est dite lente.
    #[must_use]
    pub const fn threshold(self) -> Duration {
        match self {
            Self::OpenWorkspace => OPEN_WORKSPACE_LIMIT,
            Self::RebuildIndex => REBUILD_INDEX_LIMIT,
            Self::SearchNotes => SEARCH_NOTES_LIMIT,
            Self::SaveNote => SAVE_NOTE_LIMIT,
        }
    }
}

/// Une durée est lente quand elle dépasse strictement le seuil : à pile le seuil, rien.
#[must_use]
pub fn slow_enough(duration: Duration, threshold: Duration) -> bool {
    duration > threshold
}

/// Ce qui mesure les opérations, sur le minuteur qui ne recule jamais ([`Uptime`]) : deux lectures
/// autour de l'opération, rien d'autre. Sans minuteur, rien n'est mesuré.
#[derive(Debug, Clone, Default)]
pub struct OperationTimer {
    uptime: Option<Arc<dyn Uptime>>,
}

impl OperationTimer {
    /// Un chronomètre qui lit `uptime`.
    #[must_use]
    pub fn new(uptime: Arc<dyn Uptime>) -> Self {
        Self {
            uptime: Some(uptime),
        }
    }

    /// Joue `work` ; si `operation` dépasse son seuil, écrit un avertissement (nom, résultat
    /// `slow`, durée en millisecondes) et rend quand même le résultat de `work`.
    pub fn measure<T>(&self, operation: SlowOperation, work: impl FnOnce() -> T) -> T {
        let Some(uptime) = &self.uptime else {
            return work();
        };
        let start = uptime.elapsed();
        let result = work();
        let duration = uptime.elapsed().saturating_sub(start);
        if slow_enough(duration, operation.threshold()) {
            tracing::warn!(
                operation = operation.name(),
                result = "slow",
                duration_ms = u64::try_from(duration.as_millis()).unwrap_or(u64::MAX),
                "opération lente"
            );
        }
        result
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use super::{OperationTimer, SlowOperation, slow_enough};
    use crate::testing::{FakeUptime, RecordedEvent, recorded_events};
    use crate::with_correlation;

    const ALL: [SlowOperation; 4] = [
        SlowOperation::OpenWorkspace,
        SlowOperation::RebuildIndex,
        SlowOperation::SearchNotes,
        SlowOperation::SaveNote,
    ];

    /// Joue une opération qui dure `lasting` sur un minuteur simulé, sans attendre.
    fn played(operation: SlowOperation, lasting: Duration) -> Vec<RecordedEvent> {
        let uptime = Arc::new(FakeUptime::default());
        let timer = OperationTimer::new(Arc::clone(&uptime) as _);
        recorded_events(|| timer.measure(operation, || uptime.advance(lasting)))
    }

    #[test]
    fn only_a_duration_strictly_above_the_threshold_is_slow() {
        let threshold = Duration::from_millis(500);
        assert!(!slow_enough(Duration::ZERO, threshold));
        assert!(!slow_enough(Duration::from_millis(499), threshold));
        assert!(!slow_enough(threshold, threshold));
        assert!(slow_enough(Duration::from_millis(501), threshold));
    }

    #[test]
    fn the_thresholds_and_names_are_those_of_the_documentation() {
        let table = ALL.map(|operation| (operation.name(), operation.threshold()));
        assert_eq!(
            table,
            [
                ("open-workspace", Duration::from_secs(10)),
                ("rebuild-index", Duration::from_secs(30)),
                ("search-notes", Duration::from_secs(1)),
                ("save-note", Duration::from_millis(500)),
            ]
        );
    }

    #[test]
    fn an_operation_under_its_threshold_writes_nothing() {
        for operation in ALL {
            let lasting = operation.threshold() - Duration::from_millis(1);
            assert!(played(operation, lasting).is_empty(), "{operation:?}");
            assert!(
                played(operation, operation.threshold()).is_empty(),
                "{operation:?}"
            );
        }
    }

    #[test]
    fn an_operation_over_its_threshold_writes_one_warning_with_its_name_and_duration() {
        for operation in ALL {
            let lasting = operation.threshold() + Duration::from_millis(1);
            let events = played(operation, lasting);
            assert_eq!(events.len(), 1, "{operation:?}");
            let event = &events[0];
            assert_eq!(event.level, tracing::Level::WARN);
            assert_eq!(event.fields["operation"], operation.name());
            assert_eq!(event.fields["result"], "slow");
            assert_eq!(
                event.fields["duration_ms"],
                lasting.as_millis().to_string(),
                "{operation:?}"
            );
            assert_eq!(event.fields["message"], "opération lente");
            assert_eq!(event.fields.len(), 4, "pas d'autre champ : {event:?}");
        }
    }

    #[test]
    fn the_warning_carries_the_correlation_of_its_action() {
        let uptime = Arc::new(FakeUptime::default());
        let timer = OperationTimer::new(Arc::clone(&uptime) as _);
        let events = recorded_events(|| {
            with_correlation(|| {
                timer.measure(SlowOperation::SearchNotes, || {
                    uptime.advance(Duration::from_secs(2));
                });
            });
        });
        assert!(events[0].correlation.is_some());
    }

    #[test]
    fn only_the_time_spent_inside_the_operation_counts() {
        let uptime = Arc::new(FakeUptime::default());
        uptime.advance(Duration::from_secs(3600));
        let timer = OperationTimer::new(Arc::clone(&uptime) as _);
        let events = recorded_events(|| {
            timer.measure(SlowOperation::SaveNote, || {
                uptime.advance(Duration::from_millis(10));
            });
        });
        assert!(events.is_empty());
    }

    #[test]
    fn the_result_of_the_operation_is_always_given_back() {
        let uptime = Arc::new(FakeUptime::default());
        let timer = OperationTimer::new(Arc::clone(&uptime) as _);
        let slow = timer.measure(SlowOperation::SaveNote, || {
            uptime.advance(Duration::from_secs(5));
            "kept"
        });
        assert_eq!(slow, "kept");
        assert_eq!(
            OperationTimer::default().measure(SlowOperation::SaveNote, || 3),
            3
        );
    }

    #[test]
    fn without_a_stopwatch_nothing_is_measured() {
        let events = recorded_events(|| {
            OperationTimer::default().measure(SlowOperation::SaveNote, || ());
        });
        assert!(events.is_empty());
    }
}
