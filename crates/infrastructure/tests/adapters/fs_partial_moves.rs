//! Un déplacement de note qui échoue à mi-chemin ne laisse ni une note sans ses pièces jointes, ni
//! une réussite annoncée comme un échec : la note revient à sa place, et un nettoyage de la
//! corbeille qui échoue après une restauration réussie ne la défait pas (audit des erreurs
//! ignorées).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;

use application::{NoteStore, StoreError};
use domain::{Folder, NotePath};
use infrastructure::FsNoteStore;
use tempfile::TempDir;

const READ_ONLY_FOLDER: u32 = 0o555;
const WRITABLE_FOLDER: u32 = 0o755;

fn note(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn set_mode(path: &Path, mode: u32) {
    fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
}

/// `Travail/voyage.md` avec son image `Travail/voyage.assets/vue.png`, et un dossier `Perso`.
fn workspace_with_a_trip() -> (TempDir, FsNoteStore) {
    let dir = TempDir::new().unwrap();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    store.create_folder(&folder("Travail")).unwrap();
    store.create_folder(&folder("Perso")).unwrap();
    store
        .write(&note("Travail/voyage.md"), "![vue](voyage.assets/vue.png)")
        .unwrap();
    fs::create_dir(dir.path().join("Travail/voyage.assets")).unwrap();
    fs::write(dir.path().join("Travail/voyage.assets/vue.png"), [1, 2, 3]).unwrap();
    (dir, store)
}

/// Le dossier des pièces jointes ne peut pas changer de dossier (un dossier qu'on ne peut pas
/// écrire ne se déplace pas ailleurs), alors que la note, elle, le peut.
fn freeze_attachments(dir: &TempDir, relative: &str) {
    set_mode(&dir.path().join(relative), READ_ONLY_FOLDER);
}

fn unfreeze(dir: &TempDir, relative: &str) {
    set_mode(&dir.path().join(relative), WRITABLE_FOLDER);
}

#[test]
fn a_moved_note_whose_attachments_cannot_follow_stays_where_it_was() {
    let (dir, store) = workspace_with_a_trip();
    freeze_attachments(&dir, "Travail/voyage.assets");
    let result = store.move_note(&note("Travail/voyage.md"), &note("Perso/voyage.md"));
    unfreeze(&dir, "Travail/voyage.assets");
    assert!(
        matches!(result, Err(StoreError::Unavailable(_))),
        "{result:?}"
    );
    assert!(dir.path().join("Travail/voyage.md").is_file());
    assert!(!dir.path().join("Perso/voyage.md").exists());
    assert!(dir.path().join("Travail/voyage.assets/vue.png").is_file());
}

#[test]
fn a_trashed_note_whose_attachments_cannot_follow_stays_where_it_was() {
    let (dir, store) = workspace_with_a_trip();
    freeze_attachments(&dir, "Travail/voyage.assets");
    let voyage = note("Travail/voyage.md");
    let result = store.trash_note(&voyage, &voyage);
    unfreeze(&dir, "Travail/voyage.assets");
    assert!(
        matches!(result, Err(StoreError::Unavailable(_))),
        "{result:?}"
    );
    assert!(dir.path().join("Travail/voyage.md").is_file());
    assert!(!dir.path().join(".trash/Travail/voyage.md").exists());
    assert!(dir.path().join("Travail/voyage.assets/vue.png").is_file());
}

#[test]
fn a_restored_note_whose_attachments_cannot_follow_stays_in_the_trash() {
    let (dir, store) = workspace_with_a_trip();
    let voyage = note("Travail/voyage.md");
    store.trash_note(&voyage, &voyage).unwrap();
    freeze_attachments(&dir, ".trash/Travail/voyage.assets");
    let result = store.restore_note(&voyage, &voyage);
    unfreeze(&dir, ".trash/Travail/voyage.assets");
    assert!(
        matches!(result, Err(StoreError::Unavailable(_))),
        "{result:?}"
    );
    assert!(dir.path().join(".trash/Travail/voyage.md").is_file());
    assert!(!dir.path().join("Travail/voyage.md").exists());
    assert!(
        dir.path()
            .join(".trash/Travail/voyage.assets/vue.png")
            .is_file()
    );
}

#[test]
fn a_restored_note_stays_restored_when_the_empty_trash_folder_cannot_be_removed() {
    let (dir, store) = workspace_with_a_trip();
    let voyage = note("Travail/voyage.md");
    store.trash_note(&voyage, &voyage).unwrap();
    fs::remove_dir_all(dir.path().join(".trash/Travail/voyage.assets")).unwrap();
    // Le dossier de la corbeille ne peut plus perdre une entrée : le nettoyage du dossier vide
    // échoue, la note, elle, sort bien de la corbeille.
    set_mode(&dir.path().join(".trash"), READ_ONLY_FOLDER);
    let result = store.restore_note(&voyage, &voyage);
    set_mode(&dir.path().join(".trash"), WRITABLE_FOLDER);
    assert_eq!(result, Ok(()));
    assert!(dir.path().join("Travail/voyage.md").is_file());
    assert!(!dir.path().join(".trash/Travail/voyage.md").exists());
}

#[test]
fn a_restored_folder_stays_restored_when_the_empty_trash_folder_cannot_be_removed() {
    let (dir, store) = workspace_with_a_trip();
    store
        .trash_folder(&folder("Travail"), &folder("Archives/Travail"))
        .unwrap();
    set_mode(&dir.path().join(".trash"), READ_ONLY_FOLDER);
    let result = store.restore_folder(&folder("Archives/Travail"), &folder("Travail"));
    set_mode(&dir.path().join(".trash"), WRITABLE_FOLDER);
    assert_eq!(result, Ok(()));
    assert!(dir.path().join("Travail/voyage.md").is_file());
}
