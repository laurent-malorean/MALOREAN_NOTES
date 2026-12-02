//! Un CRM (ou un agenda 12) ne se restaure pas dans un dossier qui contient déjà des notes
//! ordinaires : son dossier des fiches serait un dossier mélangé, montré et non protégé (fiche
//! 0163). Une voie par test ; créer, renommer et déplacer un CRM prennent déjà le premier nom libre,
//! dossiers compris : aucune de ces voies ne mélange.

use domain::{ContentType, Folder, NotePath};

use super::{CreateCrm, MoveNote, Trash};
use crate::testing::InMemoryNoteStore;
use crate::{AppError, NoteStore};

const CRM: &str = "---\ntype: crm\n---\n# Clients\n";
const ACTION: &str = "---\ntype: crm-action\n---\n# Appeler\n";
const AGENDA: &str = "---\ntype: agenda-12\n---\n# Salons\n";
const EVENT: &str = "---\ntype: agenda-12-evenement\n---\n# Salon\n";

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

/// Un CRM `clients` et son action, mis à la corbeille avec leur dossier.
fn trashed_crm() -> InMemoryNoteStore {
    let store =
        InMemoryNoteStore::with_notes(&[("clients.md", CRM), ("clients/actions/a.md", ACTION)]);
    Trash::new(&store).put_note(&path("clients.md")).unwrap();
    store
}

fn refused(name: &str, owner: ContentType) -> Result<NotePath, AppError> {
    Err(AppError::FolderAlreadyHoldsNotes(folder(name), owner))
}

#[test]
fn a_crm_is_not_restored_into_a_folder_that_holds_an_ordinary_note() {
    let store = trashed_crm();
    store.write(&path("clients/notes.md"), "# Notes").unwrap();
    assert_eq!(
        Trash::new(&store).restore_note(&path("clients.md")),
        refused("clients", ContentType::Crm)
    );
    // Rien ne bouge : le CRM et sa fiche restent à la corbeille, le dossier garde sa note.
    assert!(store.read(&path("clients.md")).is_err());
    assert!(store.read(&path("clients/actions/a.md")).is_err());
    assert!(store.read(&path("clients/notes.md")).is_ok());
    assert_eq!(Trash::new(&store).contents().unwrap().notes.len(), 2);
}

#[test]
fn an_ordinary_note_deep_in_a_subfolder_refuses_the_restore_too() {
    let store = trashed_crm();
    store
        .write(&path("clients/a/b/notes.md"), "# Notes")
        .unwrap();
    assert_eq!(
        Trash::new(&store).restore_note(&path("clients.md")),
        refused("clients", ContentType::Crm)
    );
}

#[test]
fn a_note_of_another_kind_in_the_folder_refuses_the_restore_too() {
    let store = trashed_crm();
    store
        .write(&path("clients/autre.md"), "---\ntype: crm\n---\n# Autre\n")
        .unwrap();
    assert_eq!(
        Trash::new(&store).restore_note(&path("clients.md")),
        refused("clients", ContentType::Crm)
    );
}

#[test]
fn an_agenda_12_is_not_restored_into_a_folder_that_holds_an_ordinary_note() {
    let store = InMemoryNoteStore::with_notes(&[("salons.md", AGENDA), ("salons/s.md", EVENT)]);
    Trash::new(&store).put_note(&path("salons.md")).unwrap();
    store.write(&path("salons/notes.md"), "# Notes").unwrap();
    assert_eq!(
        Trash::new(&store).restore_note(&path("salons.md")),
        refused("salons", ContentType::Agenda12)
    );
    assert!(store.read(&path("salons.md")).is_err());
}

#[test]
fn a_crm_is_restored_into_an_empty_folder_a_folder_of_its_fiches_or_no_folder() {
    let store = trashed_crm();
    store.create_folder(&folder("clients")).unwrap();
    assert_eq!(
        Trash::new(&store).restore_note(&path("clients.md")),
        Ok(path("clients.md"))
    );
    assert!(store.read(&path("clients/actions/a.md")).is_ok());

    let fiches = trashed_crm();
    fiches.write(&path("clients/actions/b.md"), ACTION).unwrap();
    assert!(
        Trash::new(&fiches)
            .restore_note(&path("clients.md"))
            .is_ok()
    );
    assert!(fiches.read(&path("clients/actions/b.md")).is_ok());

    let free = trashed_crm();
    assert!(Trash::new(&free).restore_note(&path("clients.md")).is_ok());
}

#[test]
fn the_folder_checked_is_the_one_of_the_name_the_crm_takes_on_arrival() {
    // `clients.md` est pris : le CRM revient en `clients-2.md`, avec le dossier `clients-2`.
    let store = trashed_crm();
    store.write(&path("clients.md"), "# Prise").unwrap();
    store.write(&path("clients/notes.md"), "# Notes").unwrap();
    assert_eq!(
        Trash::new(&store).restore_note(&path("clients.md")),
        Ok(path("clients-2.md"))
    );
    assert!(store.read(&path("clients-2/actions/a.md")).is_ok());
    assert!(store.read(&path("clients/notes.md")).is_ok());
}

#[test]
fn restoring_a_folder_refuses_before_any_change_when_its_crm_would_mix_a_folder() {
    let store = InMemoryNoteStore::with_notes(&[
        ("toto/clients.md", CRM),
        ("toto/clients/actions/a.md", ACTION),
        ("toto/ordinaire.md", "# Ordinaire"),
    ]);
    let trash = Trash::new(&store);
    trash.put_note(&path("toto/clients.md")).unwrap();
    trash.put_note(&path("toto/ordinaire.md")).unwrap();
    store
        .write(&path("toto/clients/notes.md"), "# Notes")
        .unwrap();
    assert_eq!(
        trash.restore_folder(&folder("toto")),
        Err(AppError::FolderAlreadyHoldsNotes(
            folder("toto/clients"),
            ContentType::Crm
        ))
    );
    assert_eq!(trash.contents().unwrap().notes.len(), 3);
    assert!(store.read(&path("toto/ordinaire.md")).is_err());
}

#[test]
fn restoring_the_whole_trash_refuses_before_any_change_too() {
    let store = trashed_crm();
    store.write(&path("clients/notes.md"), "# Notes").unwrap();
    let trash = Trash::new(&store);
    assert_eq!(
        trash.restore_folder(&Folder::root()),
        Err(AppError::FolderAlreadyHoldsNotes(
            folder("clients"),
            ContentType::Crm
        ))
    );
    assert_eq!(trash.contents().unwrap().notes.len(), 2);
}

#[test]
fn creating_or_moving_a_crm_beside_a_folder_of_ordinary_notes_takes_the_next_free_name() {
    let store = InMemoryNoteStore::with_notes(&[
        ("Clients/notes.md", "# Notes"),
        ("Ventes/Clients/notes.md", "# Notes"),
        ("autre.md", CRM),
    ]);
    let created = CreateCrm::new(&store)
        .execute(&Folder::root(), "Clients")
        .unwrap();
    assert_eq!(created, path("clients-2.md"));
    // Le dossier `Ventes/Clients` existe : le CRM qui y arrive ne reprend pas son nom.
    let moved = MoveNote::new(&store)
        .execute(&path("autre.md"), &folder("Ventes"))
        .unwrap();
    assert_eq!(moved, path("Ventes/clients-2.md"));
    assert!(store.read(&path("Clients/notes.md")).is_ok());
    assert!(store.read(&path("Ventes/Clients/notes.md")).is_ok());
}
