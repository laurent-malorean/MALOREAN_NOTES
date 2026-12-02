//! Contrat des noms : sur le Mac, `Courses.md` et `courses.md` (comme `é` composé ou décomposé)
//! sont le même fichier ; le stockage, vrai ou faux, n'écrase jamais l'un par l'autre.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::{FileName, Folder, NotePath};

use crate::{NoteStore, StoreError};

fn name(text: &str) -> NotePath {
    NotePath::parse(text).unwrap_or_else(|e| unreachable!("{e}"))
}

fn file(text: &str) -> FileName {
    FileName::parse(text).unwrap_or_else(|e| unreachable!("{e}"))
}

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap_or_else(|e| unreachable!("{e}"))
}

/// Joue tout le contrat des noms ; `empty_store` fabrique un espace de travail vide à chaque appel.
pub fn name_contract<S: NoteStore>(empty_store: impl Fn() -> S) {
    writing_onto_a_name_differing_by_case_is_refused(&empty_store());
    writing_onto_a_name_differing_by_unicode_form_is_refused(&empty_store());
    renaming_onto_a_name_differing_by_case_is_refused(&empty_store());
    moving_onto_a_name_differing_by_case_is_refused(&empty_store());
    a_note_may_change_only_the_case_of_its_own_name(&empty_store());
    trashing_and_restoring_onto_a_name_differing_by_case_is_refused(&empty_store());
}

fn writing_onto_a_name_differing_by_case_is_refused(store: &impl NoteStore) {
    store.write(&name("Courses.md"), "importée").unwrap();
    assert_eq!(
        store.write(&name("courses.md"), "tapée"),
        Err(StoreError::AlreadyExists(name("courses.md")))
    );
    assert_eq!(store.read(&name("Courses.md")).unwrap().content, "importée");
    assert_eq!(store.names(&Folder::root()).unwrap(), [file("Courses.md")]);
    // Réécrire la note sous son nom exact reste permis.
    store.write(&name("Courses.md"), "relue").unwrap();
    assert_eq!(store.read(&name("Courses.md")).unwrap().content, "relue");
}

fn writing_onto_a_name_differing_by_unicode_form_is_refused(store: &impl NoteStore) {
    store.write(&name("\u{e9}t\u{e9}.md"), "composé").unwrap();
    assert_eq!(
        store.write(&name("e\u{301}te\u{301}.md"), "décomposé"),
        Err(StoreError::AlreadyExists(name("e\u{301}te\u{301}.md")))
    );
    assert_eq!(
        store.read(&name("\u{e9}t\u{e9}.md")).unwrap().content,
        "composé"
    );
}

fn renaming_onto_a_name_differing_by_case_is_refused(store: &impl NoteStore) {
    store.write(&name("Courses.md"), "importée").unwrap();
    store.write(&name("x.md"), "x").unwrap();
    assert_eq!(
        store.rename(&name("x.md"), &file("courses.md")),
        Err(StoreError::AlreadyExists(name("courses.md")))
    );
    assert_eq!(store.read(&name("Courses.md")).unwrap().content, "importée");
    assert_eq!(store.read(&name("x.md")).unwrap().content, "x");
}

fn moving_onto_a_name_differing_by_case_is_refused(store: &impl NoteStore) {
    store.create_folder(&folder("a")).unwrap();
    store.write(&name("a/Courses.md"), "importée").unwrap();
    store.write(&name("courses.md"), "racine").unwrap();
    assert_eq!(
        store.move_note(&name("courses.md"), &name("a/courses.md")),
        Err(StoreError::AlreadyExists(name("a/courses.md")))
    );
    assert_eq!(
        store.read(&name("a/Courses.md")).unwrap().content,
        "importée"
    );
    assert_eq!(store.read(&name("courses.md")).unwrap().content, "racine");
}

fn a_note_may_change_only_the_case_of_its_own_name(store: &impl NoteStore) {
    store.write(&name("courses.md"), "pain").unwrap();
    store
        .rename(&name("courses.md"), &file("Courses.md"))
        .unwrap();
    assert_eq!(store.names(&Folder::root()).unwrap(), [file("Courses.md")]);
    assert_eq!(store.read(&name("Courses.md")).unwrap().content, "pain");
}

fn trashing_and_restoring_onto_a_name_differing_by_case_is_refused(store: &impl NoteStore) {
    store.write(&name("Courses.md"), "importée").unwrap();
    store.write(&name("x.md"), "x").unwrap();
    store
        .trash_note(&name("Courses.md"), &name("Courses.md"))
        .unwrap();
    assert_eq!(
        store.trash_note(&name("x.md"), &name("courses.md")),
        Err(StoreError::AlreadyExists(name("courses.md")))
    );
    store.write(&name("courses.md"), "neuve").unwrap();
    assert_eq!(
        store.restore_note(&name("Courses.md"), &name("Courses.md")),
        Err(StoreError::AlreadyExists(name("Courses.md")))
    );
    assert_eq!(store.read(&name("courses.md")).unwrap().content, "neuve");
    assert_eq!(store.read(&name("x.md")).unwrap().content, "x");
    assert_eq!(store.trash().unwrap().notes.len(), 1);
}
