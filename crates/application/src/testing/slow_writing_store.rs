//! Un stockage dont la première écriture d'une note attend avant d'écrire : une autre tâche a le
//! temps de modifier la note entre la lecture et l'écriture de la première (voir `edit_contract`).

use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use domain::{AttachmentName, FileName, Folder, NotePath};

use crate::{
    AttachmentLocation, IndexedNote, NoteGuard, NoteStamp, NoteStore, StoreError, StoredNote,
    TrashContents,
};

/// Le stockage `store`, dont la première écriture de `slow_note` attend avant d'écrire.
#[derive(Debug)]
pub struct SlowFirstWrite<'a> {
    store: &'a dyn NoteStore,
    slow_note: NotePath,
    armed: AtomicBool,
    started: AtomicBool,
}

impl<'a> SlowFirstWrite<'a> {
    /// Le stockage `store`, lent à la première écriture de `slow_note`.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, slow_note: &NotePath) -> Self {
        Self {
            store,
            slow_note: slow_note.clone(),
            armed: AtomicBool::new(true),
            started: AtomicBool::new(false),
        }
    }

    /// L'écriture lente a-t-elle commencé (elle attend avant d'écrire) ?
    #[must_use]
    pub fn is_waiting(&self) -> bool {
        self.started.load(Ordering::SeqCst)
    }

    fn wait_if_slow(&self, note: &NotePath) {
        if *note == self.slow_note && self.armed.swap(false, Ordering::SeqCst) {
            self.started.store(true, Ordering::SeqCst);
            thread::sleep(Duration::from_millis(150));
        }
    }
}

impl NoteStore for SlowFirstWrite<'_> {
    fn lock_note(&self, note: &NotePath) -> NoteGuard<'_> {
        self.store.lock_note(note)
    }

    fn list(&self, folder: &Folder) -> Result<Vec<StoredNote>, StoreError> {
        self.store.list(folder)
    }

    fn stamps(&self, folder: &Folder) -> Result<Vec<NoteStamp>, StoreError> {
        self.store.stamps(folder)
    }

    fn read_indexed(&self, note: &NotePath) -> Result<IndexedNote, StoreError> {
        self.store.read_indexed(note)
    }

    fn read(&self, note: &NotePath) -> Result<StoredNote, StoreError> {
        self.store.read(note)
    }

    fn write(&self, note: &NotePath, content: &str) -> Result<(), StoreError> {
        self.wait_if_slow(note);
        self.store.write(note, content)
    }

    fn write_keeping_date(&self, note: &NotePath, content: &str) -> Result<(), StoreError> {
        self.wait_if_slow(note);
        self.store.write_keeping_date(note, content)
    }

    fn move_note(&self, from: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        self.store.move_note(from, to)
    }

    fn names(&self, folder: &Folder) -> Result<Vec<FileName>, StoreError> {
        self.store.names(folder)
    }

    fn folders(&self) -> Result<Vec<Folder>, StoreError> {
        self.store.folders()
    }

    fn create_folder(&self, folder: &Folder) -> Result<(), StoreError> {
        self.store.create_folder(folder)
    }

    fn move_folder(&self, from: &Folder, to: &Folder) -> Result<(), StoreError> {
        self.store.move_folder(from, to)
    }

    fn trash(&self) -> Result<TrashContents, StoreError> {
        self.store.trash()
    }

    fn trash_note(&self, note: &NotePath, at: &NotePath) -> Result<(), StoreError> {
        self.store.trash_note(note, at)
    }

    fn trash_folder(&self, folder: &Folder, at: &Folder) -> Result<(), StoreError> {
        self.store.trash_folder(folder, at)
    }

    fn restore_note(&self, at: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        self.store.restore_note(at, to)
    }

    fn restore_folder(&self, at: &Folder, to: &Folder) -> Result<(), StoreError> {
        self.store.restore_folder(at, to)
    }

    fn empty_trash(&self) -> Result<(), StoreError> {
        self.store.empty_trash()
    }

    fn attachment_names(&self, note: &NotePath) -> Result<Vec<AttachmentName>, StoreError> {
        self.store.attachment_names(note)
    }

    fn read_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<Vec<u8>, StoreError> {
        self.store.read_attachment(note, name)
    }

    fn read_file(&self, folder: &Folder, name: &AttachmentName) -> Result<Vec<u8>, StoreError> {
        self.store.read_file(folder, name)
    }

    fn write_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
        bytes: &[u8],
    ) -> Result<(), StoreError> {
        self.store.write_attachment(note, name, bytes)
    }

    fn attachment_location(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<AttachmentLocation, StoreError> {
        self.store.attachment_location(note, name)
    }
}
