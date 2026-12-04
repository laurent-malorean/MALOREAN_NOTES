//! Un index qui peut tomber en panne, pour les tests de ce qui suit l'échec d'un index.

use std::sync::atomic::{AtomicBool, Ordering};

use domain::{Folder, NotePath, NoteSummary};

use crate::{IndexedNote, MemoryIndex, NoteIndex, NoteStamp, StoreError};

/// Un index en mémoire qui, tant qu'il est « en panne », ne peut ni garder ni oublier une note.
#[derive(Debug, Default)]
pub struct FlakyIndex {
    index: MemoryIndex,
    broken: AtomicBool,
    unreadable: AtomicBool,
}

impl FlakyIndex {
    /// Met l'index en panne (`true`) ou le remet en marche : en panne, il ne peut ni garder ni
    /// oublier une note ni se vider.
    pub fn break_down(&self, broken: bool) {
        self.broken.store(broken, Ordering::SeqCst);
    }

    /// Met l'index en panne de lecture (`true`) ou le remet en marche : en panne, son relevé échoue.
    pub fn fail_reads(&self, failing: bool) {
        self.unreadable.store(failing, Ordering::SeqCst);
    }

    fn writable(&self) -> Result<(), StoreError> {
        if self.broken.load(Ordering::SeqCst) {
            Err(StoreError::Unavailable("base verrouillée".to_owned()))
        } else {
            Ok(())
        }
    }
}

impl NoteIndex for FlakyIndex {
    fn stamps(&self) -> Result<Vec<NoteStamp>, StoreError> {
        if self.unreadable.load(Ordering::SeqCst) {
            return Err(StoreError::Unavailable("base illisible".to_owned()));
        }
        self.index.stamps()
    }
    fn put(&self, notes: &[IndexedNote]) -> Result<(), StoreError> {
        self.writable()?;
        self.index.put(notes)
    }
    fn remove(&self, notes: &[NotePath]) -> Result<(), StoreError> {
        self.writable()?;
        self.index.remove(notes)
    }
    fn clear(&self) -> Result<(), StoreError> {
        self.writable()?;
        self.index.clear()
    }
    fn content(&self, note: &NotePath) -> Result<Option<String>, StoreError> {
        self.index.content(note)
    }
    fn notes_in(&self, folder: &Folder) -> Result<Vec<NoteSummary>, StoreError> {
        self.index.notes_in(folder)
    }
    fn all_notes(&self) -> Result<Vec<NoteSummary>, StoreError> {
        self.index.all_notes()
    }
    fn tagged(&self, tag: &str) -> Result<Vec<NoteSummary>, StoreError> {
        self.index.tagged(tag)
    }
    fn links_by_key(&self, key: &str) -> Result<Vec<(NotePath, String)>, StoreError> {
        self.index.links_by_key(key)
    }

    fn search(
        &self,
        query: &domain::search::SearchQuery,
        types: &[domain::ContentType],
    ) -> Result<Vec<(NoteSummary, String)>, StoreError> {
        self.index.search(query, types)
    }
}
