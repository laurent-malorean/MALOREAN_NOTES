//! Un dossier ne se pose jamais sur une entrée qui occupe déjà sa place, même quand cette entrée
//! n'est pas un dossier de l'espace de travail (un fichier ordinaire) : l'erreur est « dossier déjà
//! présent », rien ne bouge (fiche 0172).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;

use application::{NoteStore, StoreError};
use domain::Folder;
use infrastructure::FsNoteStore;
use tempfile::TempDir;

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn workspace() -> (TempDir, FsNoteStore) {
    let dir = TempDir::new().unwrap();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    store.create_folder(&folder("Source")).unwrap();
    (dir, store)
}

#[test]
fn a_folder_cannot_move_onto_a_file_that_takes_its_place() {
    let (dir, store) = workspace();
    fs::write(dir.path().join("Occupe"), "fichier").unwrap();

    let result = store.move_folder(&folder("Source"), &folder("Occupe"));

    assert_eq!(
        result,
        Err(StoreError::FolderAlreadyExists(folder("Occupe")))
    );
    assert!(dir.path().join("Source").is_dir());
    assert_eq!(
        fs::read_to_string(dir.path().join("Occupe")).unwrap(),
        "fichier"
    );
}

#[test]
fn a_folder_cannot_go_to_the_trash_onto_a_file_that_takes_its_place() {
    let (dir, store) = workspace();
    fs::create_dir(dir.path().join(".trash")).unwrap();
    fs::write(dir.path().join(".trash/Source"), "fichier").unwrap();

    let result = store.trash_folder(&folder("Source"), &folder("Source"));

    assert_eq!(
        result,
        Err(StoreError::FolderAlreadyExists(folder("Source")))
    );
    assert!(dir.path().join("Source").is_dir());
    assert_eq!(
        fs::read_to_string(dir.path().join(".trash/Source")).unwrap(),
        "fichier"
    );
}
