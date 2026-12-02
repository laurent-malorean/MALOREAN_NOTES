//! Les liens entrants suivent chaque changement de l'espace de travail : enregistrement, renommage,
//! déplacement, corbeille, restauration, modification hors de l'application, reconstruction de
//! l'index. L'espace est vu comme l'application le voit : les fichiers, l'index qui les suit, et
//! `IndexedStore` entre les deux.

use std::sync::Arc;

use domain::{FileName, Folder, Moment, NotePath};

use super::NoteLinks;
use crate::testing::{FixedClock, InMemoryNoteStore};
use crate::use_cases::{RebuildIndex, RefreshIndex, RenameNote};
use crate::{IndexedStore, MemoryHistory, MemoryIndex, NoteStore};

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

/// Un espace de travail ouvert : ses fichiers, son index et la façon dont l'application y écrit.
struct Workspace {
    files: Arc<InMemoryNoteStore>,
    index: Arc<MemoryIndex>,
    store: IndexedStore,
}

fn open(notes: &[(&str, &str)]) -> Workspace {
    let files = Arc::new(InMemoryNoteStore::with_notes(notes));
    let index = Arc::new(MemoryIndex::default());
    RefreshIndex::new(&*files, &*index).execute().unwrap();
    let store = IndexedStore::new(files.clone(), index.clone());
    Workspace {
        files,
        index,
        store,
    }
}

impl Workspace {
    /// Les liens entrants de `note`, « chemin | titre », le plus récent d'abord.
    fn backlinks(&self, note: &str) -> Vec<String> {
        NoteLinks::new(&self.store, &*self.index)
            .backlinks(&path(note))
            .unwrap()
            .into_iter()
            .map(|n| format!("{} | {}", n.path.to_path(), n.title))
            .collect()
    }

    fn save(&self, note: &str, content: &str) {
        self.store.write(&path(note), content).unwrap();
    }

    /// Une modification faite hors de l'application, puis vue par la surveillance du dossier.
    fn change_outside(&self, note: &str, content: &str) {
        self.files.write(&path(note), content).unwrap();
        self.store.refresh_index();
    }
}

#[test]
fn saving_a_note_adds_and_removes_its_links() {
    let w = open(&[("courses.md", "# Courses"), ("a.md", "# Lundi")]);
    assert!(w.backlinks("courses.md").is_empty());
    w.save("a.md", "# Lundi\nvoir [[Courses]]");
    assert_eq!(w.backlinks("courses.md"), ["a.md | Lundi"]);
    w.save("a.md", "# Lundi\nplus rien");
    assert!(w.backlinks("courses.md").is_empty());
}

#[test]
fn a_new_note_that_links_appears_and_a_changed_link_moves_to_its_new_target() {
    let w = open(&[("courses.md", "# Courses"), ("plan.md", "# Plan")]);
    w.save("b.md", "# Mardi\n[[Courses]]");
    assert_eq!(w.backlinks("courses.md"), ["b.md | Mardi"]);
    w.save("b.md", "# Mardi\n[[Plan]]");
    assert!(w.backlinks("courses.md").is_empty());
    assert_eq!(w.backlinks("plan.md"), ["b.md | Mardi"]);
}

#[test]
fn a_changed_title_of_the_linking_note_shows_in_its_link() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
    ]);
    w.save("a.md", "# Lundi soir\n[[Courses]]");
    assert_eq!(w.backlinks("courses.md"), ["a.md | Lundi soir"]);
}

#[test]
fn renaming_the_target_cuts_the_links_written_with_its_old_title() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
        ("b.md", "# Mardi\n[[Provisions]]"),
    ]);
    let clock = FixedClock::at(Moment::new(2026, 12, 2, 10, 0).unwrap());
    let history = MemoryHistory::default();
    RenameNote::new(&w.store, &history, &clock)
        .execute(&path("courses.md"), "Provisions")
        .unwrap();
    assert_eq!(w.backlinks("provisions.md"), ["b.md | Mardi"]);
    assert!(w.store.read(&path("courses.md")).is_err());
}

#[test]
fn renaming_a_linking_note_keeps_its_links_under_its_new_name() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
    ]);
    let clock = FixedClock::at(Moment::new(2026, 12, 2, 10, 0).unwrap());
    let history = MemoryHistory::default();
    RenameNote::new(&w.store, &history, &clock)
        .execute(&path("a.md"), "Mardi")
        .unwrap();
    assert_eq!(w.backlinks("courses.md"), ["mardi.md | Mardi"]);
}

#[test]
fn moving_the_target_or_a_linking_note_keeps_the_links() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
    ]);
    w.store
        .create_folder(&Folder::parse("Travail").unwrap())
        .unwrap();
    w.store
        .move_note(&path("a.md"), &path("Travail/a.md"))
        .unwrap();
    assert_eq!(w.backlinks("courses.md"), ["Travail/a.md | Lundi"]);
    w.store
        .move_note(&path("courses.md"), &path("Travail/courses.md"))
        .unwrap();
    assert_eq!(w.backlinks("Travail/courses.md"), ["Travail/a.md | Lundi"]);
}

#[test]
fn moving_a_folder_carries_its_links_with_it() {
    let w = open(&[
        ("Vieux/courses.md", "# Courses"),
        ("Vieux/a.md", "# Lundi\n[[Courses]]"),
    ]);
    w.store
        .move_folder(
            &Folder::parse("Vieux").unwrap(),
            &Folder::parse("Neuf").unwrap(),
        )
        .unwrap();
    assert_eq!(w.backlinks("Neuf/courses.md"), ["Neuf/a.md | Lundi"]);
}

#[test]
fn a_trashed_note_no_longer_links_and_a_restored_one_links_again() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
    ]);
    w.store.trash_note(&path("a.md"), &path("a.md")).unwrap();
    assert!(w.backlinks("courses.md").is_empty());
    w.store.restore_note(&path("a.md"), &path("a.md")).unwrap();
    assert_eq!(w.backlinks("courses.md"), ["a.md | Lundi"]);
}

#[test]
fn a_trashed_folder_takes_its_links_away_and_restoring_it_brings_them_back() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("Travail/a.md", "# Lundi\n[[Courses]]"),
    ]);
    let folder = Folder::parse("Travail").unwrap();
    w.store.trash_folder(&folder, &folder).unwrap();
    assert!(w.backlinks("courses.md").is_empty());
    w.store.restore_folder(&folder, &folder).unwrap();
    assert_eq!(w.backlinks("courses.md"), ["Travail/a.md | Lundi"]);
}

#[test]
fn a_link_to_a_deleted_note_is_valid_again_when_the_note_comes_back() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
    ]);
    w.store
        .trash_note(&path("courses.md"), &path("courses.md"))
        .unwrap();
    assert!(
        NoteLinks::new(&w.store, &*w.index)
            .backlinks(&path("courses.md"))
            .is_err()
    );
    w.save("courses.md", "# Courses");
    assert_eq!(w.backlinks("courses.md"), ["a.md | Lundi"]);
    w.store
        .trash_note(&path("courses.md"), &path("autre-nom.md"))
        .unwrap();
    w.save("Recreee/ici.md", "# Courses");
    assert_eq!(w.backlinks("Recreee/ici.md"), ["a.md | Lundi"]);
}

#[test]
fn a_second_note_of_the_same_title_makes_the_links_ambiguous_until_it_goes() {
    let w = open(&[("a.md", "# Courses"), ("c.md", "# Lundi\n[[Courses]]")]);
    assert_eq!(w.backlinks("a.md"), ["c.md | Lundi"]);
    w.save("Vieux/b.md", "# Courses");
    assert!(w.backlinks("a.md").is_empty());
    assert!(w.backlinks("Vieux/b.md").is_empty());
    w.store
        .trash_note(&path("Vieux/b.md"), &path("Vieux/b.md"))
        .unwrap();
    assert_eq!(w.backlinks("a.md"), ["c.md | Lundi"]);
}

#[test]
fn a_retitled_target_changes_which_note_a_link_designates() {
    let w = open(&[
        ("a.md", "# Courses"),
        ("b.md", "# Autre"),
        ("c.md", "# Lundi\n[[Courses]]"),
    ]);
    w.save("b.md", "# Courses");
    assert!(w.backlinks("a.md").is_empty());
    w.save("a.md", "# Provisions");
    assert_eq!(w.backlinks("b.md"), ["c.md | Lundi"]);
}

#[test]
fn a_change_made_outside_the_application_is_followed_once_the_folder_is_watched() {
    let w = open(&[("courses.md", "# Courses"), ("a.md", "# Lundi")]);
    w.change_outside("a.md", "# Lundi\n[[Courses]]");
    assert_eq!(w.backlinks("courses.md"), ["a.md | Lundi"]);
    w.change_outside("b.md", "# Mardi\n[[courses]]");
    assert_eq!(w.backlinks("courses.md"), ["b.md | Mardi", "a.md | Lundi"]);
    w.change_outside("a.md", "# Lundi");
    assert_eq!(w.backlinks("courses.md"), ["b.md | Mardi"]);
}

#[test]
fn a_note_deleted_outside_the_application_stops_linking() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
    ]);
    w.files.trash_note(&path("a.md"), &path("a.md")).unwrap();
    w.store.refresh_index();
    assert!(w.backlinks("courses.md").is_empty());
}

#[test]
fn a_rebuilt_index_gives_the_same_links() {
    let w = open(&[
        ("courses.md", "# Courses"),
        ("a.md", "# Lundi\n[[Courses]]"),
        ("Travail/b.md", "# Mardi\n[[courses]]"),
    ]);
    let before = w.backlinks("courses.md");
    RebuildIndex::new(&*w.files, &*w.index).execute().unwrap();
    assert_eq!(w.backlinks("courses.md"), before);
    assert_eq!(before.len(), 2);
}

#[test]
fn a_renamed_canvas_is_linked_under_its_new_file_name() {
    let w = open(&[
        ("Plan du projet.canvas", "{}"),
        ("a.md", "# Lundi\n[[Plan du projet.canvas]]"),
    ]);
    assert_eq!(w.backlinks("Plan du projet.canvas"), ["a.md | Lundi"]);
    w.store
        .rename(
            &path("Plan du projet.canvas"),
            &FileName::parse("Autre.canvas").unwrap(),
        )
        .unwrap();
    assert!(w.backlinks("Autre.canvas").is_empty());
    w.save("a.md", "# Lundi\n[[Autre.canvas]]");
    assert_eq!(w.backlinks("Autre.canvas"), ["a.md | Lundi"]);
}

#[test]
fn an_action_links_what_it_lists_and_follows_its_own_changes() {
    let action =
        |notes: &str| format!("---\ntype: crm-action\nnotes: ['[[{notes}]]']\n---\n# Devis");
    let w = open(&[
        ("plan.md", "# Plan"),
        ("c/actions/2026-11-24-devis.md", &action("Plan")),
    ]);
    assert_eq!(
        w.backlinks("plan.md"),
        ["c/actions/2026-11-24-devis.md | Devis"]
    );
    w.save("c/actions/2026-11-24-devis.md", &action("Autre"));
    assert!(w.backlinks("plan.md").is_empty());
}

#[test]
fn a_note_that_reads_as_an_action_only_when_its_header_says_so_changes_its_rule() {
    let w = open(&[
        ("plan.md", "# Plan"),
        ("c/actions/x.md", "# Devis\nVoir [[Plan]]"),
    ]);
    assert_eq!(w.backlinks("plan.md"), ["c/actions/x.md | Devis"]);
    w.save(
        "c/actions/x.md",
        "---\ntype: crm-action\nprojet: '[[Plan]]'\n---\n# Devis",
    );
    assert!(w.backlinks("plan.md").is_empty());
}
