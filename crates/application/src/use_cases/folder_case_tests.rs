//! `Journal`, `journal` et `JOURNAL` sont le même dossier (fiche 0172), jouée ici sur le faux
//! stockage ; les mêmes gestes sont joués sur le vrai disque dans les tests des adaptateurs.

use domain::{Folder, FolderName, NotePath};

use super::{
    CreateDailyNote, CreateFolder, EnsureFolder, MoveFolder, MoveNote, Trash, TrashFolder,
};
use crate::testing::{FixedClock, InMemoryNoteStore, indexed};
use crate::{AppError, NoteStore};

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn name(text: &str) -> FolderName {
    FolderName::parse(text).unwrap()
}

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn paths(folders: &[Folder]) -> Vec<String> {
    let mut all: Vec<String> = folders.iter().map(Folder::to_path).collect();
    all.sort();
    all
}

#[test]
fn an_existing_folder_is_reused_under_its_own_spelling() {
    let store = InMemoryNoteStore::with_notes(&[("journal/a.md", "# A")]);
    let ensured = EnsureFolder::new(&store)
        .execute(&folder("Journal"))
        .unwrap();
    assert_eq!(ensured, folder("journal"));
    assert_eq!(paths(&store.folders().unwrap()), ["journal"]);
}

#[test]
fn only_the_missing_levels_are_created_under_the_spelling_asked() {
    let store = InMemoryNoteStore::with_notes(&[("Perso/a.md", "# A")]);
    let ensured = EnsureFolder::new(&store)
        .execute(&folder("perso/Vie/Journal"))
        .unwrap();
    assert_eq!(ensured, folder("Perso/Vie/Journal"));
    assert_eq!(
        paths(&store.folders().unwrap()),
        ["Perso", "Perso/Vie", "Perso/Vie/Journal"]
    );
}

#[test]
fn creating_by_hand_a_folder_that_exists_under_another_case_is_refused() {
    let store = InMemoryNoteStore::with_notes(&[("Journal/a.md", "# A")]);
    let refused = CreateFolder::new(&store).execute(&Folder::root(), name("journal"));
    assert_eq!(refused, Err(AppError::FolderNameTaken(folder("journal"))));
    assert_eq!(paths(&store.folders().unwrap()), ["Journal"]);
}

#[test]
fn a_folder_is_created_in_its_parent_under_the_parent_s_own_spelling() {
    let store = InMemoryNoteStore::with_notes(&[("Travail/a.md", "# A")]);
    let created = CreateFolder::new(&store)
        .execute(&folder("travail"), name("Neuf"))
        .unwrap();
    assert_eq!(created, folder("Travail/Neuf"));
}

#[test]
fn the_daily_note_is_written_in_the_existing_journal_whatever_its_case() {
    let store = InMemoryNoteStore::with_notes(&[("journal/a.md", "# A")]);
    let clock = FixedClock::default();
    let created = CreateDailyNote::new(&store, &clock)
        .execute(&folder("Journal"), None)
        .unwrap();
    assert_eq!(created.to_path(), "journal/2026-11-16.md");
    let again = CreateDailyNote::new(&store, &clock)
        .execute(&folder("JOURNAL"), None)
        .unwrap();
    assert_eq!(again, created);
    assert_eq!(paths(&store.folders().unwrap()), ["journal"]);
}

#[test]
fn a_folder_thrown_away_beside_a_trashed_one_of_another_case_gets_a_number() {
    let store = InMemoryNoteStore::with_notes(&[("Travail/a.md", "# A")]);
    let index = indexed(&store);
    TrashFolder::new(&store, &index)
        .execute(&folder("Travail"))
        .unwrap();
    store.create_folder(&folder("travail")).unwrap();
    store.write(&path("travail/b.md"), "# B").unwrap();
    let index = indexed(&store);
    let at = TrashFolder::new(&store, &index)
        .execute(&folder("travail"))
        .unwrap();
    assert_eq!(at, folder("travail 2"));
    assert_eq!(
        paths(&store.trash().unwrap().folders),
        ["Travail", "travail 2"]
    );
}

#[test]
fn a_note_thrown_away_goes_in_the_trashed_folder_of_another_case_without_taking_a_name() {
    let store = InMemoryNoteStore::with_notes(&[("Travail/a.md", "# A")]);
    Trash::new(&store).put_note(&path("Travail/a.md")).unwrap();
    store.write(&path("travail/a.md"), "# A bis").unwrap();
    let trashed = Trash::new(&store).put_note(&path("travail/a.md")).unwrap();
    assert_eq!(trashed.at, path("Travail/a-2.md"));
    assert_eq!(paths(&store.trash().unwrap().folders), ["Travail"]);
}

#[test]
fn a_folder_restored_onto_one_of_another_case_merges_into_it() {
    let store = InMemoryNoteStore::with_notes(&[
        ("Travail/a.md", "# A"),
        ("Travail/Sous/s.md", "# S"),
        ("Travail/commun.md", "# Commun de la corbeille"),
    ]);
    let index = indexed(&store);
    TrashFolder::new(&store, &index)
        .execute(&folder("Travail"))
        .unwrap();
    store.create_folder(&folder("travail")).unwrap();
    store.write(&path("travail/b.md"), "# B").unwrap();
    store
        .write(&path("travail/commun.md"), "# Commun resté")
        .unwrap();

    let restored = Trash::new(&store)
        .restore_folder(&folder("Travail"))
        .unwrap();

    assert_eq!(restored, folder("travail"));
    let mut names: Vec<String> = store
        .names(&folder("travail"))
        .unwrap()
        .iter()
        .map(|n| n.as_str().to_owned())
        .collect();
    names.sort();
    assert_eq!(names, ["a.md", "b.md", "commun-2.md", "commun.md"]);
    assert_eq!(
        store.read(&path("travail/commun.md")).unwrap().content,
        "# Commun resté"
    );
    assert!(store.read(&path("travail/Sous/s.md")).is_ok());
    assert!(store.trash().unwrap().folders.is_empty());
}

#[test]
fn a_note_restored_goes_into_the_existing_folder_of_another_case() {
    let store = InMemoryNoteStore::with_notes(&[("Travail/a.md", "# A")]);
    let index = indexed(&store);
    TrashFolder::new(&store, &index)
        .execute(&folder("Travail"))
        .unwrap();
    store.write(&path("travail/b.md"), "# B").unwrap();
    let restored = Trash::new(&store)
        .restore_note(&path("Travail/a.md"))
        .unwrap();
    assert_eq!(restored, path("travail/a.md"));
    assert_eq!(paths(&store.folders().unwrap()), ["travail"]);
}

#[test]
fn a_folder_dropped_into_its_own_parent_of_another_case_does_not_move() {
    let store = InMemoryNoteStore::with_notes(&[("a/x/n.md", "# N")]);
    let index = indexed(&store);
    let moved = MoveFolder::new(&store, &index)
        .execute(&folder("a/x"), &folder("A"))
        .unwrap();
    assert_eq!(moved, folder("a/x"));
    assert_eq!(paths(&store.folders().unwrap()), ["a", "a/x"]);
}

#[test]
fn a_folder_cannot_be_dropped_into_itself_under_another_case() {
    let store = InMemoryNoteStore::with_notes(&[("Travail/Sous/n.md", "# N")]);
    let index = indexed(&store);
    assert_eq!(
        MoveFolder::new(&store, &index).execute(&folder("Travail"), &folder("travail/sous")),
        Err(AppError::FolderInsideItself(folder("Travail")))
    );
}

#[test]
fn a_note_dropped_into_its_own_folder_of_another_case_does_not_move() {
    let store = InMemoryNoteStore::with_notes(&[("Travail/a.md", "# A")]);
    let moved = MoveNote::new(&store).execute(&path("Travail/a.md"), &folder("travail"));
    assert_eq!(moved, Ok(path("Travail/a.md")));
}

#[test]
fn the_folder_of_the_fiches_of_a_crm_is_protected_whatever_the_case_of_the_crm_file_and_folder() {
    let store = InMemoryNoteStore::with_notes(&[
        ("Clients.md", "---\ntype: crm\n---\n# Clients\n"),
        (
            "clients/personnes/jean.md",
            "---\ntype: crm-personne\n---\n# Jean\n",
        ),
    ]);
    let index = indexed(&store);
    for text in ["clients", "Clients", "CLIENTS/Personnes"] {
        assert_eq!(
            TrashFolder::new(&store, &index).execute(&folder(text)),
            Err(AppError::FicheFolderProtected(folder(text))),
            "{text}"
        );
    }
    assert_eq!(
        CreateFolder::new(&store).execute(&folder("Clients"), name("x")),
        Err(AppError::OnlyFichesInTheirFolder(folder("Clients")))
    );
}
