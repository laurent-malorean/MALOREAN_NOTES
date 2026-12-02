//! Un renommage change le chemin d'un contenu : la version à garder au départ de l'espace de travail
//! suit ce chemin (fiche 0090). Un renommage qui garde le même fichier n'ajoute rien à attendre.

use std::sync::Arc;

use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use domain::NotePath;

use super::Session;

fn session() -> Session {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(&[
            ("plan.md", "# Plan\n\ntexte"),
        ])))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    session
}

fn waiting(session: &Session, path: &str) -> bool {
    let opened = session.opened().unwrap();
    let pending = opened.pending.lock().unwrap();
    pending.contains(&NotePath::parse(path).unwrap())
}

#[test]
fn a_renamed_note_waits_for_its_version_under_its_new_path_only() {
    let session = session();
    let renamed = session.rename_note("plan.md", "Projet").unwrap();
    assert_eq!(renamed.path, "projet.md");
    assert!(waiting(&session, "projet.md"));
    assert!(!waiting(&session, "plan.md"));
}

#[test]
fn a_renaming_that_keeps_the_same_file_waits_for_nothing() {
    let session = session();
    let renamed = session.rename_note("plan.md", "PLAN").unwrap();
    assert_eq!(renamed.path, "plan.md");
    assert!(!waiting(&session, "plan.md"));
}
