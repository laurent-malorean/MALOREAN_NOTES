//! Un fichier Markdown trouvé avec une extension en majuscules (`Clients.MD`, `Ma note.Md`) est
//! renommé en `.md` quand l'index se met à jour (ouverture, reconstruction, surveillance) ; seule
//! l'extension change (fiche 0174). Jeté sur les vrais adaptateurs, sur un espace de travail
//! temporaire. Tous les tests tiennent sur un volume qui ignore la casse (APFS du Mac) comme sur
//! un volume qui la distingue (la CI de nuit) ; le cas de deux fichiers distincts ne se joue que
//! sur ce dernier et passe son tour sur l'autre.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::cell::Cell;
use std::fs;
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::Path;
use std::sync::Arc;
use std::sync::mpsc::channel;
use std::time::Duration;

use application::testing::waiting::wait_until;
use application::use_cases::{
    CreateNote, ListShownFolders, RebuildIndex, RefreshIndex, RenameFolder, TrashFolder,
};
use application::{
    AppError, IndexedStore, MemoryIndex, NoteIndex, NoteStore, WorkspaceLocation, WorkspaceWatcher,
};
use domain::{Folder, FolderName, NotePath};
use infrastructure::{FsNoteStore, FsWorkspaceWatcher, SqliteIndex};
use tempfile::TempDir;

use crate::logged::logged;

const CRM: &str = "---\ntype: crm\n---\n# Clients\n";
const PERSON: &str = "---\ntype: crm-personne\n---\n# Jean\n";
const WRITABLE_FOLDER: u32 = 0o755;
const READ_ONLY_FOLDER: u32 = 0o555;

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn note(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

/// Les noms exacts (graphie du disque) des entrées visibles d'un dossier, triés.
fn entries(path: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(path)
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .filter(|n| !n.starts_with('.'))
        .collect();
    names.sort();
    names
}

fn indexed_paths(index: &dyn NoteIndex) -> Vec<String> {
    let mut all: Vec<String> = index
        .all_notes()
        .unwrap()
        .iter()
        .map(|n| n.path().to_path())
        .collect();
    all.sort();
    all
}

fn write(dir: &TempDir, relative: &str, content: &str) {
    let file = dir.path().join(relative);
    fs::create_dir_all(file.parent().unwrap()).unwrap();
    fs::write(file, content).unwrap();
}

fn refresh(store: &FsNoteStore, index: &dyn NoteIndex) {
    RefreshIndex::new(store, index).execute().unwrap();
}

#[test]
fn a_markdown_file_found_in_capitals_takes_md_and_nothing_else_changes() {
    let dir = TempDir::new().unwrap();
    write(&dir, "Ma note.Md", "# Ma note\nun texte accentué : été\n");
    write(&dir, "Ma note.assets/Photo.PNG", "image");
    write(&dir, "Travail/Plan.MD", "# Plan");
    write(&dir, "autre.md", "# Autre");
    write(&dir, "carte.CANVAS", "{}");
    write(&dir, "notes.txt", "pas une note");
    // Un fichier Markdown joint à une note n'est pas une note de l'espace : il n'est pas touché.
    write(&dir, "Autre.assets/Piece.MD", "pièce jointe");
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index_dir = TempDir::new().unwrap();
    let index = SqliteIndex::open(&index_dir.path().join("index.sqlite")).unwrap();
    refresh(&store, &index);

    assert_eq!(
        entries(dir.path()),
        [
            "Autre.assets",
            "Ma note.assets",
            "Ma note.md",
            "Travail",
            "autre.md",
            "carte.CANVAS",
            "notes.txt"
        ]
    );
    assert_eq!(entries(&dir.path().join("Travail")), ["Plan.md"]);
    assert_eq!(
        fs::read(dir.path().join("Ma note.md")).unwrap(),
        "# Ma note\nun texte accentué : été\n".as_bytes()
    );
    assert_eq!(
        entries(&dir.path().join("Ma note.assets")),
        ["Photo.PNG"],
        "les pièces jointes ne bougent pas"
    );
    assert_eq!(entries(&dir.path().join("Autre.assets")), ["Piece.MD"]);
    assert_eq!(
        indexed_paths(&index),
        ["Ma note.md", "Travail/Plan.md", "autre.md", "carte.CANVAS"]
    );
}

#[test]
fn a_file_already_in_md_is_not_written_and_a_second_pass_changes_nothing() {
    let dir = TempDir::new().unwrap();
    write(&dir, "a.md", "# A");
    write(&dir, "B.MD", "# B");
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index = MemoryIndex::default();
    let before = fs::metadata(dir.path().join("a.md")).unwrap();
    let first_log = TempDir::new().unwrap();
    let written = logged(&first_log, || refresh(&store, &index));
    assert!(written.contains("normalize-extension"), "{written}");
    assert!(written.contains("renamed"), "{written}");
    assert!(
        !written.contains("B."),
        "aucun nom dans le journal : {written}"
    );
    let after = fs::metadata(dir.path().join("a.md")).unwrap();
    assert_eq!(
        (before.ino(), before.mtime(), before.mtime_nsec()),
        (after.ino(), after.mtime(), after.mtime_nsec())
    );
    let renamed = fs::metadata(dir.path().join("B.md")).unwrap();
    let second = TempDir::new().unwrap();
    let again = logged(&second, || {
        refresh(&store, &index);
        RebuildIndex::new(&store, &index).execute().unwrap();
    });
    assert!(again.is_empty(), "rien à dire la seconde fois : {again}");
    let still = fs::metadata(dir.path().join("B.md")).unwrap();
    assert_eq!(
        (renamed.ino(), renamed.mtime(), renamed.mtime_nsec()),
        (still.ino(), still.mtime(), still.mtime_nsec())
    );
    assert_eq!(entries(dir.path()), ["B.md", "a.md"]);
}

/// Un espace de travail avec un CRM `Clients.MD`, ses fiches et un dossier ordinaire.
fn crm_workspace() -> TempDir {
    let dir = TempDir::new().unwrap();
    write(&dir, "Clients.MD", CRM);
    write(&dir, "Clients/personnes/jean.md", PERSON);
    write(&dir, "Autre/x.md", "# X");
    write(&dir, "racine.md", "# Racine");
    dir
}

fn assert_protected(store: &FsNoteStore, index: &dyn NoteIndex, dir: &TempDir) {
    let before = (entries(dir.path()), entries(&dir.path().join("Clients")));
    assert_eq!(
        RenameFolder::new(store, index)
            .execute(&folder("Clients"), FolderName::parse("Autre nom").unwrap()),
        Err(AppError::FicheFolderProtected(folder("Clients")))
    );
    assert_eq!(
        TrashFolder::new(store, index).execute(&folder("Clients")),
        Err(AppError::FicheFolderProtected(folder("Clients")))
    );
    assert_eq!(
        CreateNote::new(store).with_content(&folder("Clients"), "# Intrus\n"),
        Err(AppError::OnlyFichesInTheirFolder(folder("Clients")))
    );
    let shown: Vec<String> = ListShownFolders::new(store, index)
        .execute()
        .unwrap()
        .iter()
        .map(Folder::to_path)
        .collect();
    assert_eq!(shown, ["Autre"]);
    assert_eq!(
        (entries(dir.path()), entries(&dir.path().join("Clients"))),
        before
    );
}

#[test]
fn the_folder_of_a_crm_found_in_capitals_stays_protected_once_the_file_is_renamed() {
    let dir = crm_workspace();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index = MemoryIndex::default();
    refresh(&store, &index);
    assert!(entries(dir.path()).contains(&"Clients.md".to_owned()));
    assert_eq!(
        fs::read_to_string(dir.path().join("Clients.md")).unwrap(),
        CRM
    );
    assert_eq!(entries(&dir.path().join("Clients")), ["personnes"]);
    assert_protected(&store, &index, &dir);
}

#[test]
fn the_folder_of_a_crm_stays_protected_when_the_rename_is_refused() {
    let dir = crm_workspace();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index = MemoryIndex::default();
    // Dossier en lecture seule : le renommage échoue, l'ouverture non.
    fs::set_permissions(dir.path(), fs::Permissions::from_mode(READ_ONLY_FOLDER)).unwrap();
    let log_dir = TempDir::new().unwrap();
    let written = logged(&log_dir, || {
        RefreshIndex::new(&store, &index).execute().unwrap();
    });
    fs::set_permissions(dir.path(), fs::Permissions::from_mode(WRITABLE_FOLDER)).unwrap();
    assert!(entries(dir.path()).contains(&"Clients.MD".to_owned()));
    assert_eq!(
        fs::read_to_string(dir.path().join("Clients.MD")).unwrap(),
        CRM
    );
    assert!(written.contains("normalize-extension"), "{written}");
    assert!(written.contains("failed"), "{written}");
    assert!(!written.contains("Clients"), "{written}");
    assert!(indexed_paths(&index).contains(&"Clients.MD".to_owned()));
    assert_protected(&store, &index, &dir);
}

#[test]
fn two_distinct_files_are_left_alone_and_the_folder_stays_protected() {
    let dir = TempDir::new().unwrap();
    write(&dir, "Clients.MD", CRM);
    write(&dir, "Clients.md", "---\ntype: crm\n---\n# Autre\n");
    if entries(dir.path()).len() != 2 {
        // Volume qui ignore la casse : les deux fichiers n'ont pas pu coexister.
        return;
    }
    write(&dir, "Clients/personnes/jean.md", PERSON);
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index = MemoryIndex::default();
    let log_dir = TempDir::new().unwrap();
    let written = logged(&log_dir, || refresh(&store, &index));
    assert_eq!(entries(dir.path()), ["Clients", "Clients.MD", "Clients.md"]);
    assert_eq!(
        fs::read_to_string(dir.path().join("Clients.MD")).unwrap(),
        CRM
    );
    assert_eq!(
        fs::read_to_string(dir.path().join("Clients.md")).unwrap(),
        "---\ntype: crm\n---\n# Autre\n"
    );
    assert!(written.contains("conflict"), "{written}");
    assert!(!written.contains("Clients"), "{written}");
    assert!(
        CreateNote::new(&store)
            .with_content(&folder("Clients"), "# Intrus\n")
            .is_err()
    );
}

#[test]
fn a_distinct_ordinary_twin_does_not_unprotect_the_folder_of_the_crm() {
    let dir = TempDir::new().unwrap();
    write(&dir, "Clients.MD", CRM);
    write(&dir, "Clients.md", "# Une note ordinaire\n");
    if entries(dir.path()).len() != 2 {
        return;
    }
    write(&dir, "Clients/personnes/jean.md", PERSON);
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index = MemoryIndex::default();
    refresh(&store, &index);
    assert_eq!(
        CreateNote::new(&store).with_content(&folder("Clients"), "# Intrus\n"),
        Err(AppError::OnlyFichesInTheirFolder(folder("Clients")))
    );
    let shown = ListShownFolders::new(&store, &index).execute().unwrap();
    assert!(shown.is_empty(), "{shown:?}");
}

#[test]
fn a_file_added_while_the_app_watches_is_renamed_once_without_a_loop() {
    let dir = TempDir::new().unwrap();
    write(&dir, "deja.md", "# Déjà");
    let store = Arc::new(FsNoteStore::new(dir.path().to_path_buf()));
    let index = Arc::new(MemoryIndex::default());
    let indexed = IndexedStore::new(store.clone(), index.clone());
    indexed.refresh_index();
    let (sender, received) = channel();
    let location = WorkspaceLocation::new(dir.path().to_str().unwrap()).unwrap();
    let refreshing = indexed.clone();
    let _watching = FsWorkspaceWatcher
        .watch(
            &location,
            Arc::new(move |_change| {
                refreshing.refresh_index();
                let _sent = sender.send(());
            }),
        )
        .unwrap();
    std::thread::sleep(Duration::from_millis(500));

    write(&dir, "Venu du Finder.MD", "# Venu\n");
    // Le renommage et son annonce, attendus en un temps borné (`WAITING_LIMIT`) : une écriture
    // supprimée par une erreur introduite, qui ferait annoncer sans fin, fait échouer le test au
    // lieu de l'attendre.
    let announcements = Cell::new(0);
    wait_until("le renommage de « Venu du Finder.MD »", || {
        while received.try_recv().is_ok() {
            announcements.set(announcements.get() + 1);
        }
        announcements.get() >= 1 && entries(dir.path()).contains(&"Venu du Finder.md".to_owned())
    });
    // Après le renommage, le silence revient : aucune annonce ne s'enchaîne sans fin.
    let mut after_silence = 0;
    while received.recv_timeout(Duration::from_millis(3000)).is_ok() {
        after_silence += 1;
        assert!(after_silence < 5, "la surveillance boucle");
    }
    assert_eq!(entries(dir.path()), ["Venu du Finder.md", "deja.md"]);
    assert_eq!(
        fs::read_to_string(dir.path().join("Venu du Finder.md")).unwrap(),
        "# Venu\n"
    );
    assert_eq!(indexed_paths(&*index), ["Venu du Finder.md", "deja.md"]);
}

#[test]
fn an_ordinary_note_with_capitals_in_its_extension_reads_and_saves_after_the_rename() {
    let dir = TempDir::new().unwrap();
    write(&dir, "Note.MD", "# Note\n");
    let store = FsNoteStore::new(dir.path().to_path_buf());
    let index = MemoryIndex::default();
    refresh(&store, &index);
    assert_eq!(store.read(&note("Note.md")).unwrap().content, "# Note\n");
    store.write(&note("Note.md"), "# Note\nplus\n").unwrap();
    assert_eq!(entries(dir.path()), ["Note.md"]);
}
