//! Le stockage sur disque ne perd ni ne mélange une note : écritures simultanées, fichiers
//! temporaires orphelins, dossiers liés vers l'extérieur de l'espace de travail.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::symlink;
use std::sync::{Arc, Barrier};
use std::thread;
use std::time::Duration;

use application::testing::FixedClock;
use application::use_cases::SaveNote;
use application::{NoteStore, StoreError, WorkspaceLocation, WorkspaceOpener};
use domain::{FileName, Fingerprint, Folder, NotePath};
use infrastructure::{FsNoteStore, FsWorkspaceOpener};
use tempfile::TempDir;

use crate::logged::logged;

fn name(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn workspace() -> (TempDir, FsNoteStore) {
    let dir = TempDir::new().unwrap();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    (dir, store)
}

/// Un texte entier d'un seul caractère : un mélange de deux écritures se voit.
fn block(letter: char) -> String {
    letter.to_string().repeat(300_000)
}

#[test]
fn a_held_note_makes_another_writer_wait_until_it_is_released() {
    let (_dir, store) = workspace();
    let store = Arc::new(store);
    store.write(&name("x.md"), "avant").unwrap();
    let guard = store.lock_note(&name("x.md"));
    let writer = {
        let store = Arc::clone(&store);
        thread::spawn(move || store.write(&name("x.md"), "après"))
    };
    thread::sleep(Duration::from_millis(200));
    assert_eq!(store.read(&name("x.md")).unwrap().content, "avant");
    drop(guard);
    writer.join().unwrap().unwrap();
    assert_eq!(store.read(&name("x.md")).unwrap().content, "après");
}

#[test]
fn simultaneous_writes_of_one_note_never_mix_their_contents() {
    let (dir, store) = workspace();
    let store = Arc::new(store);
    store.write(&name("x.md"), &block('0')).unwrap();
    let barrier = Arc::new(Barrier::new(4));
    let writers: Vec<_> = ['a', 'b', 'c']
        .into_iter()
        .map(|letter| {
            let (store, barrier) = (Arc::clone(&store), Arc::clone(&barrier));
            thread::spawn(move || {
                barrier.wait();
                for _ in 0..30 {
                    store.write(&name("x.md"), &block(letter)).unwrap();
                }
            })
        })
        .collect();
    barrier.wait();
    let uniform = |text: &str| text.chars().all(|c| text.starts_with(c));
    for _ in 0..60 {
        let read = store.read(&name("x.md")).unwrap().content;
        assert!(uniform(&read) && read.len() == 300_000, "contenu mélangé");
    }
    for writer in writers {
        writer.join().unwrap();
    }
    let last = store.read(&name("x.md")).unwrap().content;
    assert!(uniform(&last) && last.len() == 300_000);
    let files: Vec<_> = fs::read_dir(dir.path()).unwrap().collect();
    assert_eq!(files.len(), 1, "aucun temporaire ne reste : {files:?}");
}

#[test]
fn two_simultaneous_saves_keep_both_texts_one_in_the_note_and_one_in_a_copy() {
    for round in 0..150 {
        let (dir, store) = workspace();
        let store = Arc::new(store);
        store.write(&name("n.md"), "# N\ndépart").unwrap();
        let known = Fingerprint::of("# N\ndépart");
        let barrier = Arc::new(Barrier::new(2));
        let savers: Vec<_> = ["# N\nécran", "# N\nmcp"]
            .into_iter()
            .map(|text| {
                let (store, barrier, known) =
                    (Arc::clone(&store), Arc::clone(&barrier), known.clone());
                thread::spawn(move || {
                    barrier.wait();
                    let clock = FixedClock::default();
                    SaveNote::new(&*store, &clock)
                        .execute(&name("n.md"), text, &known)
                        .unwrap()
                })
            })
            .collect();
        for saver in savers {
            saver.join().unwrap();
        }
        let mut texts: Vec<String> = fs::read_dir(dir.path())
            .unwrap()
            .map(|entry| fs::read_to_string(entry.unwrap().path()).unwrap())
            .collect();
        texts.sort();
        assert_eq!(texts, ["# N\nmcp", "# N\nécran"], "tour {round}");
    }
}

fn open(dir: &TempDir) {
    let location = WorkspaceLocation::new(dir.path().to_str().unwrap()).unwrap();
    FsWorkspaceOpener.open(&location).unwrap();
}

/// Date le fichier d'il y a `minutes` minutes.
fn aged(path: &std::path::Path, minutes: u64) {
    let file = fs::File::options().write(true).open(path).unwrap();
    let now = file.metadata().unwrap().modified().unwrap();
    file.set_modified(now - Duration::from_secs(minutes * 60))
        .unwrap();
}

#[test]
fn opening_a_workspace_removes_the_temporary_files_of_an_interrupted_write() {
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("Travail/idee.assets")).unwrap();
    fs::create_dir_all(dir.path().join(".obsidian")).unwrap();
    let orphans = [
        ".0123456789abcdef.enregistrement",
        "Travail/.fedcba9876543210.enregistrement",
        "Travail/idee.assets/.0000000000000001.enregistrement",
        ".courses.md.enregistrement",
    ];
    for orphan in orphans {
        fs::write(dir.path().join(orphan), "à moitié").unwrap();
        aged(&dir.path().join(orphan), 61);
    }
    let in_progress = dir.path().join(".1111111111111111.enregistrement");
    fs::write(&in_progress, "en cours").unwrap();
    aged(&in_progress, 59);
    let kept = [".obsidian/.2222222222222222.enregistrement", "note.md"];
    for file in kept {
        fs::write(dir.path().join(file), "reste").unwrap();
        aged(&dir.path().join(file), 600);
    }
    open(&dir);
    for orphan in orphans {
        assert!(!dir.path().join(orphan).exists(), "{orphan}");
    }
    assert!(
        in_progress.exists(),
        "une écriture en cours n'est pas touchée"
    );
    for file in kept {
        assert!(dir.path().join(file).exists(), "{file}");
    }
}

#[test]
fn opening_a_workspace_logs_the_removal_only_when_something_was_removed() {
    let dir = TempDir::new().unwrap();
    let journal = TempDir::new().unwrap();
    assert!(
        !logged(&journal, || open(&dir)).contains("remove-orphan-writes"),
        "rien à retirer : rien à dire"
    );
    let orphan = dir.path().join(".0123456789abcdef.enregistrement");
    fs::write(&orphan, "à moitié").unwrap();
    aged(&orphan, 61);
    let written = logged(&journal, || open(&dir));
    assert!(written.contains("remove-orphan-writes"), "{written}");
    assert!(written.contains("removed"), "{written}");
    assert!(!orphan.exists());
}

/// Un espace de travail avec un dossier `Raccourci` qui est un lien vers un dossier extérieur
/// où se trouve `secret.md`.
fn workspace_with_a_link_outside() -> (TempDir, TempDir, FsNoteStore) {
    let (dir, store) = workspace();
    let outside = TempDir::new().unwrap();
    fs::write(outside.path().join("secret.md"), "# Secret").unwrap();
    symlink(outside.path(), dir.path().join("Raccourci")).unwrap();
    store.write(&name("x.md"), "# X").unwrap();
    (dir, outside, store)
}

fn outside_names(outside: &TempDir) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(outside.path())
        .unwrap()
        .map(|e| e.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

fn linked() -> Folder {
    Folder::parse("Raccourci").unwrap()
}

#[test]
fn a_note_of_a_linked_folder_is_never_read() {
    let (_dir, _outside, store) = workspace_with_a_link_outside();
    let missing = Err(StoreError::FolderNotFound(linked()));
    assert_eq!(store.read(&name("Raccourci/secret.md")), missing);
    assert_eq!(
        store.read_indexed(&name("Raccourci/secret.md")),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(
        store.names(&linked()),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(
        store.list(&linked()),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(
        store.stamps(&linked()),
        Err(StoreError::FolderNotFound(linked()))
    );
}

#[test]
fn a_note_is_never_written_into_a_linked_folder() {
    let (_dir, outside, store) = workspace_with_a_link_outside();
    assert_eq!(
        store.write(&name("Raccourci/neuve.md"), "dehors"),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(
        store.write_keeping_date(&name("Raccourci/secret.md"), "dehors"),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(outside_names(&outside), ["secret.md"]);
    assert_eq!(
        fs::read_to_string(outside.path().join("secret.md")).unwrap(),
        "# Secret"
    );
}

#[test]
fn a_note_never_moves_into_or_out_of_a_linked_folder() {
    let (dir, outside, store) = workspace_with_a_link_outside();
    assert_eq!(
        store.move_note(&name("x.md"), &name("Raccourci/x.md")),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(
        store.move_note(&name("Raccourci/secret.md"), &name("pris.md")),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(
        store.rename(
            &name("Raccourci/secret.md"),
            &FileName::parse("pris.md").unwrap()
        ),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(outside_names(&outside), ["secret.md"]);
    assert!(dir.path().join("x.md").exists());
    assert!(!dir.path().join("pris.md").exists());
}

#[test]
fn a_note_of_a_linked_folder_is_never_trashed() {
    let (dir, outside, store) = workspace_with_a_link_outside();
    assert_eq!(
        store.trash_note(&name("Raccourci/secret.md"), &name("Raccourci/secret.md")),
        Err(StoreError::FolderNotFound(linked()))
    );
    assert_eq!(outside_names(&outside), ["secret.md"]);
    assert!(!dir.path().join(".trash").exists());
}

#[test]
fn a_trash_that_is_a_link_outside_is_never_used() {
    let (dir, outside, store) = workspace_with_a_link_outside();
    symlink(outside.path(), dir.path().join(".trash")).unwrap();
    assert!(matches!(
        store.trash_note(&name("x.md"), &name("x.md")),
        Err(StoreError::Unavailable(_))
    ));
    assert!(matches!(
        store.empty_trash(),
        Err(StoreError::Unavailable(_))
    ));
    assert_eq!(outside_names(&outside), ["secret.md"]);
    assert!(dir.path().join("x.md").exists());
}

#[test]
fn a_link_that_stays_inside_the_workspace_is_not_a_way_out() {
    let (dir, store) = workspace();
    fs::create_dir(dir.path().join("Vrai")).unwrap();
    fs::write(dir.path().join("Vrai/n.md"), "# N").unwrap();
    symlink(dir.path().join("Vrai"), dir.path().join("Alias")).unwrap();
    let alias = Folder::parse("Alias").unwrap();
    assert_eq!(store.names(&alias).unwrap().len(), 1);
}
