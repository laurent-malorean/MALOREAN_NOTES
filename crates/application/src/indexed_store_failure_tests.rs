//! Un index qui ne peut plus écrire ne fait pas échouer un changement de fichier déjà fait.

use domain::{FileName, Folder, NotePath};

use super::*;
use crate::NoteIndex;
use crate::testing::{FlakyIndex, InMemoryNoteStore};

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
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

#[test]
fn the_state_follows_what_the_session_tells_after_a_refresh_or_a_rebuild() {
    let w = workspace(&[("a.md", "# A")]);
    let broken = StoreError::Unavailable("disque plein".into());
    w.store.index_followed(Some(&broken));
    assert!(w.store.index_to_rebuild());
    w.store.index_followed(Some(&broken));
    assert!(w.store.index_to_rebuild());
    w.store.index_followed(None);
    assert!(!w.store.index_to_rebuild());
    w.store.index_followed(None);
    assert!(!w.store.index_to_rebuild());
}

/// Les champs `operation`, `result` et `cause` d'un événement et son niveau, pour comparer.
fn told(event: &crate::testing::RecordedEvent) -> (String, String, Option<String>) {
    (
        event.level.to_string(),
        event.fields["result"].clone(),
        event.fields.get("cause").cloned(),
    )
}

#[test]
fn the_technical_log_says_once_that_the_index_fell_behind_and_once_that_it_caught_up() {
    let w = workspace(&[("a.md", "# A")]);
    let broken = StoreError::Unavailable("disque plein".into());
    let events = crate::testing::recorded_events(|| {
        w.store.index_followed(None);
        w.store.index_followed(Some(&broken));
        w.store.index_followed(Some(&broken));
        w.store.index_followed(None);
        w.store.index_followed(None);
    });
    assert!(
        events
            .iter()
            .all(|event| event.fields["operation"] == "follow-index")
    );
    assert_eq!(
        events.iter().map(told).collect::<Vec<_>>(),
        [
            (
                "WARN".to_owned(),
                "index-to-rebuild".to_owned(),
                Some("disque plein".to_owned())
            ),
            ("INFO".to_owned(), "caught-up".to_owned(), None),
        ]
    );
}
