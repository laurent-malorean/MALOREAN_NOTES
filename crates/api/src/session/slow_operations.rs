//! Les opérations lentes (fiche 0167) : la session mesure quelques opérations (ouvrir un espace de
//! travail, reconstruire l'index, chercher, enregistrer une note) et n'écrit au journal technique
//! que celles qui dépassent leur seuil. La mesure et les seuils sont ceux de l'application.

use std::sync::Arc;

use application::{OperationTimer, Uptime};

use super::Session;

impl Session {
    /// La même session, qui mesure les opérations lentes sur `uptime` ; sans lui, elle n'en mesure
    /// aucune.
    #[must_use]
    pub fn with_uptime(mut self, uptime: Arc<dyn Uptime>) -> Self {
        self.timer = OperationTimer::new(uptime);
        self
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use application::testing::{
        FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore, RecordedEvent, SteppingUptime,
        recorded_events,
    };
    use application::with_correlation;

    use super::Session;
    use crate::NoteOrderItem;

    fn stepping(step: Duration) -> Arc<SteppingUptime> {
        Arc::new(SteppingUptime::new(step))
    }

    fn session(uptime: Option<Arc<SteppingUptime>>) -> Session {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", "# A\n\nmot")]));
        let session = Session::new(
            Arc::new(FakeOpener::new(store)),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        );
        match uptime {
            Some(uptime) => session.with_uptime(uptime),
            None => session,
        }
    }

    /// Les opérations lentes écrites pendant `work`.
    fn slow(work: impl FnOnce()) -> Vec<RecordedEvent> {
        recorded_events(work)
            .into_iter()
            .filter(|event| event.fields.get("result").is_some_and(|r| r == "slow"))
            .collect()
    }

    fn named(events: &[RecordedEvent]) -> Vec<(&str, &str)> {
        events
            .iter()
            .map(|event| {
                (
                    event.fields["operation"].as_str(),
                    event.fields["duration_ms"].as_str(),
                )
            })
            .collect()
    }

    #[test]
    fn opening_a_workspace_over_ten_seconds_is_written() {
        let session = session(Some(stepping(Duration::from_millis(10_001))));
        let events = slow(|| {
            session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
            session.open_workspace("Notes").unwrap();
            session.reopen_last_workspace().unwrap();
        });
        assert_eq!(
            named(&events),
            [("open-workspace", "10001"); 3],
            "ajouter, ouvrir et rouvrir"
        );
    }

    #[test]
    fn rebuilding_the_index_over_thirty_seconds_is_written() {
        let quick = session(Some(stepping(Duration::from_secs(1))));
        quick.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        assert!(slow(|| quick.rebuild_index().unwrap()).is_empty());
        let session = session(Some(stepping(Duration::from_millis(30_001))));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let events = slow(|| session.rebuild_index().unwrap());
        assert_eq!(named(&events), [("rebuild-index", "30001")]);
    }

    #[test]
    fn a_search_over_one_second_is_written_without_its_terms() {
        let session = session(Some(stepping(Duration::from_millis(1001))));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let events = slow(|| {
            session
                .search_notes("TERME-SECRET", NoteOrderItem::Title)
                .unwrap();
        });
        assert_eq!(named(&events), [("search-notes", "1001")]);
        assert!(!format!("{events:?}").contains("SECRET"));
    }

    #[test]
    fn saving_a_note_over_half_a_second_is_written_without_its_title() {
        let session = session(Some(stepping(Duration::from_millis(501))));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let note = session.read_note("a.md").unwrap();
        let events = slow(|| {
            session
                .save_note("a.md", "# TITRE-SECRET", &note.fingerprint)
                .unwrap();
        });
        assert_eq!(named(&events), [("save-note", "501")]);
        assert!(!format!("{events:?}").contains("SECRET"));
    }

    #[test]
    fn an_operation_under_its_threshold_writes_nothing() {
        let session = session(Some(stepping(Duration::from_millis(499))));
        let events = recorded_events(|| {
            session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
            session.search_notes("mot", NoteOrderItem::Title).unwrap();
            let note = session.read_note("a.md").unwrap();
            session.save_note("a.md", "# B", &note.fingerprint).unwrap();
            session.rebuild_index().unwrap();
        });
        assert!(
            events
                .iter()
                .all(|event| event.fields.get("result").is_none_or(|r| r != "slow")),
            "{events:?}"
        );
    }

    #[test]
    fn a_session_without_a_stopwatch_measures_nothing() {
        let session = session(None);
        let events = slow(|| {
            session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
            session.search_notes("mot", NoteOrderItem::Title).unwrap();
        });
        assert!(events.is_empty());
    }

    #[test]
    fn a_slow_operation_carries_the_correlation_of_its_action() {
        let session = session(Some(stepping(Duration::from_secs(2))));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let events = slow(|| {
            with_correlation(|| session.search_notes("mot", NoteOrderItem::Title).unwrap());
            session.search_notes("mot", NoteOrderItem::Title).unwrap();
        });
        assert!(events[0].correlation.is_some());
        assert_eq!(events[1].correlation, None);
    }
}
