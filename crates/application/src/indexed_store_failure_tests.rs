//! Un index qui ne peut plus écrire ne fait pas échouer un changement de fichier déjà fait.

use std::sync::atomic::{AtomicBool, Ordering};

use domain::{FileName, Folder, NotePath, NoteSummary};

use super::*;
use crate::testing::InMemoryNoteStore;
use crate::{MemoryIndex, NoteIndex};

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

/// Un index en mémoire qui, tant qu'il est « en panne », ne peut ni garder ni oublier une note.
#[derive(Debug, Default)]
struct FlakyIndex {
    index: MemoryIndex,
    broken: AtomicBool,
}

impl FlakyIndex {
    fn break_down(&self, broken: bool) {
        self.broken.store(broken, Ordering::SeqCst);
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
    fn search(
        &self,
        query: &domain::search::SearchQuery,
        types: &[domain::ContentType],
    ) -> Result<Vec<(NoteSummary, String)>, StoreError> {
        self.index.search(query, types)
    }
}

struct Workspace {
    files: Arc<InMemoryNoteStore>,
    index: Arc<FlakyIndex>,
    store: IndexedStore,
}

fn workspace(notes: &[(&str, &str)]) -> Workspace {
    let files = Arc::new(InMemoryNoteStore::with_notes(notes));
    let index = Arc::new(FlakyIndex::default());
    refresh(&*files, &*index).unwrap();
    let store = IndexedStore::new(files.clone(), index.clone());
    Workspace {
        files,
        index,
        store,
    }
}

impl Workspace {
    fn titles(&self) -> Vec<String> {
        let mut titles: Vec<String> = self
            .index
            .all_notes()
            .unwrap()
            .iter()
            .map(|n| format!("{} {}", n.path().to_path(), n.title()))
            .collect();
        titles.sort();
        titles
    }
}

#[test]
fn a_note_written_while_the_index_is_down_is_saved_and_the_index_is_to_rebuild() {
    let w = workspace(&[("a.md", "# A")]);
    w.index.break_down(true);
    w.store.write(&path("a.md"), "# Alpha").unwrap();
    assert_eq!(w.files.read(&path("a.md")).unwrap().content, "# Alpha");
    assert!(w.store.index_to_rebuild());
    assert_eq!(w.titles(), ["a.md A"], "l'index n'a pas suivi");
}

#[test]
fn every_change_of_a_file_succeeds_while_the_index_is_down() {
    let w = workspace(&[("a.md", "# A"), ("b.md", "# B"), ("T/c.md", "# C")]);
    w.store.create_folder(&Folder::parse("U").unwrap()).unwrap();
    w.index.break_down(true);
    w.store
        .write_keeping_date(&path("a.md"), "---\npinned: true\n---\n# A")
        .unwrap();
    w.store.move_note(&path("a.md"), &path("U/a.md")).unwrap();
    w.store
        .rename(&path("U/a.md"), &FileName::parse("z.md").unwrap())
        .unwrap();
    w.store.trash_note(&path("b.md"), &path("b.md")).unwrap();
    w.store.restore_note(&path("b.md"), &path("b.md")).unwrap();
    let t = Folder::parse("T").unwrap();
    w.store
        .move_folder(&t, &Folder::parse("V").unwrap())
        .unwrap();
    let v = Folder::parse("V").unwrap();
    w.store.trash_folder(&v, &v).unwrap();
    w.store.restore_folder(&v, &v).unwrap();
    assert!(w.store.index_to_rebuild());
    assert!(w.files.read(&path("U/z.md")).is_ok());
    assert!(w.files.read(&path("b.md")).is_ok());
    assert!(w.files.read(&path("V/c.md")).is_ok());
}

#[test]
fn the_next_change_the_index_can_follow_brings_it_back_up_to_date() {
    let w = workspace(&[("a.md", "# A")]);
    w.index.break_down(true);
    w.store.write(&path("a.md"), "# Alpha").unwrap();
    w.store.write(&path("b.md"), "# B").unwrap();
    assert!(w.store.index_to_rebuild());
    w.index.break_down(false);
    w.store.write(&path("c.md"), "# C").unwrap();
    assert!(!w.store.index_to_rebuild());
    assert_eq!(w.titles(), ["a.md Alpha", "b.md B", "c.md C"]);
}

#[test]
fn an_index_that_keeps_up_is_never_to_rebuild() {
    let w = workspace(&[("a.md", "# A")]);
    w.store.write(&path("a.md"), "# Alpha").unwrap();
    assert!(!w.store.index_to_rebuild());
    assert_eq!(w.titles(), ["a.md Alpha"]);
}

#[test]
fn a_copy_of_the_store_shares_what_the_index_missed() {
    let w = workspace(&[("a.md", "# A")]);
    let copy = w.store.clone();
    w.index.break_down(true);
    w.store.write(&path("a.md"), "# Alpha").unwrap();
    assert!(copy.index_to_rebuild());
}
