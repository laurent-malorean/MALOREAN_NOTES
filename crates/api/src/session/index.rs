//! L'index de l'espace de travail ouvert : d'où il vient, et sa reconstruction à la demande.

use std::sync::{Arc, PoisonError};

use application::use_cases::{ReadIndexStatus, RebuildIndex};
use application::{IndexOpener, SlowOperation};
use domain::history::Version;

use super::Session;
use crate::{ApiError, IndexOverviewItem};

impl Session {
    /// La même session, dont chaque espace de travail ouvert a son index gardé par `indexes`.
    #[must_use]
    pub fn with_indexes(mut self, indexes: Arc<dyn IndexOpener>) -> Self {
        self.indexes = indexes;
        self
    }

    /// Reconstruit l'index de l'espace de travail ouvert : il oublie tout et relit chaque note.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; aucun espace de travail ouvert,
    /// espace de travail illisible, index impossible à écrire.
    pub fn rebuild_index(&self) -> Result<(), ApiError> {
        self.timer.measure(SlowOperation::RebuildIndex, || {
            let opened = self.opened()?;
            RebuildIndex::new(&*opened.store, &*opened.index).execute()?;
            opened.indexed.index_followed(None);
            self.rebuilt
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .insert(opened.name.as_str().to_owned(), self.clock.now());
            Ok(())
        })
    }

    /// L'état de l'index de mots de l'espace de travail ouvert : ses notes, les notes qu'il doit
    /// connaître, et sa dernière reconstruction depuis le lancement.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; aucun espace de travail ouvert,
    /// index illisible.
    pub fn index_overview(&self) -> Result<IndexOverviewItem, ApiError> {
        let opened = self.opened()?;
        let rebuilt = self
            .rebuilt
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .get(opened.name.as_str())
            .map(|moment| Version::at(*moment).id());
        let status = ReadIndexStatus::new(&*opened.store, &*opened.index);
        Ok(IndexOverviewItem {
            notes: status.indexed_notes()?,
            total: status.notes_to_index()?,
            rebuilt,
        })
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};

    use application::AppError;
    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
    use application::{
        IndexedNote, MemoryIndex, NoteIndex, NoteStore, StoreError, WorkspaceLocation,
    };
    use domain::NotePath;

    use super::*;
    use crate::NoteOrderItem;

    /// Ouvre toujours le même index, que le test garde sous la main.
    #[derive(Debug, Default)]
    struct SharedIndex(Arc<MemoryIndex>);

    impl IndexOpener for SharedIndex {
        fn open(&self, _location: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
            Ok(self.0.clone())
        }
    }

    /// Ne peut ouvrir aucun index.
    #[derive(Debug)]
    struct NoIndex;

    impl IndexOpener for NoIndex {
        fn open(&self, _location: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
            Err(StoreError::Unavailable("disque plein".into()))
        }
    }

    fn session(store: &Arc<InMemoryNoteStore>, indexes: Arc<dyn IndexOpener>) -> Session {
        Session::new(
            Arc::new(FakeOpener::new(Arc::clone(store))),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        )
        .with_indexes(indexes)
    }

    fn titles(session: &Session) -> Vec<String> {
        let notes = session.list_notes("", NoteOrderItem::Title).unwrap();
        notes.into_iter().map(|n| n.title).collect()
    }

    #[test]
    fn the_index_of_the_opened_workspace_is_brought_up_to_date() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", "# A")]));
        let index = Arc::new(MemoryIndex::default());
        let session = session(&store, Arc::new(SharedIndex(Arc::clone(&index))));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        assert_eq!(index.all_notes().unwrap()[0].title(), "A");
        session.create_note("").unwrap();
        assert_eq!(index.all_notes().unwrap().len(), 2);
    }

    #[test]
    fn a_rebuilt_index_rereads_every_note() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", "# A")]));
        let index = Arc::new(MemoryIndex::default());
        let session = session(&store, Arc::new(SharedIndex(Arc::clone(&index))));
        assert_eq!(
            session.rebuild_index().unwrap_err().message,
            "aucun espace de travail n'est ouvert"
        );
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let read = store
            .read_indexed(&NotePath::parse("a.md").unwrap())
            .unwrap();
        index
            .put(&[IndexedNote {
                content: "# Abîmé".into(),
                ..read
            }])
            .unwrap();
        assert_eq!(titles(&session), ["Abîmé"]);
        session.rebuild_index().unwrap();
        assert_eq!(titles(&session), ["A"]);
    }

    #[test]
    fn the_overview_counts_the_notes_and_dates_the_last_rebuild() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[
            ("a.md", "# A"),
            ("b.md", "# B"),
        ]));
        let session = session(&store, Arc::new(SharedIndex(Arc::default())));
        assert_eq!(
            session.index_overview().unwrap_err().message,
            "aucun espace de travail n'est ouvert"
        );
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let before = session.index_overview().unwrap();
        assert_eq!((before.notes, before.total, before.rebuilt), (2, 2, None));
        session.rebuild_index().unwrap();
        let after = session.index_overview().unwrap();
        assert_eq!((after.notes, after.total), (2, 2));
        assert_eq!(after.rebuilt.as_deref(), Some("2026-11-16 18h30"));
    }

    #[test]
    fn the_overview_counts_the_notes_to_index_apart_from_the_notes_indexed() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[
            ("a.md", "# A"),
            ("T/b.md", "# B"),
            ("T/U/c.md", "# C"),
        ]));
        let index = Arc::new(MemoryIndex::default());
        let session = session(&store, Arc::new(SharedIndex(Arc::clone(&index))));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        index.clear().unwrap();
        let emptied = session.index_overview().unwrap();
        assert_eq!((emptied.notes, emptied.total), (0, 3));
        session.rebuild_index().unwrap();
        let rebuilt = session.index_overview().unwrap();
        assert_eq!((rebuilt.notes, rebuilt.total), (3, 3));
        session.create_note("").unwrap();
        assert_eq!(session.index_overview().unwrap().total, 4);
    }

    #[test]
    fn an_empty_workspace_has_no_note_to_index() {
        let store = Arc::new(InMemoryNoteStore::default());
        let session = session(&store, Arc::new(SharedIndex(Arc::default())));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let overview = session.index_overview().unwrap();
        assert_eq!((overview.notes, overview.total), (0, 0));
    }

    #[test]
    fn a_failed_rebuild_is_not_dated() {
        let store = Arc::new(InMemoryNoteStore::default());
        let session = session(&store, Arc::new(SharedIndex(Arc::default())));
        session.rebuild_index().unwrap_err();
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        assert_eq!(session.index_overview().unwrap().rebuilt, None);
    }

    /// Ne peut ouvrir l'index que lorsque le test le permet : une base occupée qui se libère.
    #[derive(Debug, Default)]
    struct BusyThenFree {
        busy: AtomicBool,
        index: Arc<MemoryIndex>,
    }

    impl IndexOpener for BusyThenFree {
        fn open(&self, _location: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
            if self.busy.load(Ordering::SeqCst) {
                return Err(StoreError::Unavailable("database is locked".into()));
            }
            Ok(self.index.clone())
        }
    }

    #[test]
    fn a_workspace_whose_index_cannot_open_is_not_opened_and_says_why_without_the_cause() {
        let store = Arc::new(InMemoryNoteStore::default());
        let session = session(&store, Arc::new(NoIndex));
        let error = session
            .add_workspace("Notes", "/Users/moi/Notes")
            .unwrap_err();
        assert_eq!(error.key, "erreurs-index-non-ouvert");
        assert_eq!(error.message, AppError::IndexNotOpened.to_string());
        assert!(
            error
                .message
                .starts_with("l'index de recherche de cet espace de travail")
        );
        assert!(!error.message.contains("disque plein"));
        assert!(session.list_notes("", NoteOrderItem::Title).is_err());
    }

    #[test]
    fn a_workspace_whose_index_was_busy_opens_when_it_is_opened_again_later() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", "# A")]));
        let indexes = Arc::new(BusyThenFree::default());
        indexes.busy.store(true, Ordering::SeqCst);
        let session = session(&store, indexes.clone());
        assert_eq!(
            session
                .add_workspace("Notes", "/Users/moi/Notes")
                .unwrap_err()
                .key,
            "erreurs-index-non-ouvert"
        );
        indexes.busy.store(false, Ordering::SeqCst);
        session.open_workspace("Notes").unwrap();
        assert_eq!(titles(&session), ["A"]);
    }
}
