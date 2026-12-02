//! Un dossier ou un fichier dont le nom commence ou finit par une espace (`Matériel `, `ma note .md`)
//! se gère comme les autres sur le vrai disque, et reste distinct de son frère sans espace
//! (fiche 0161) : listé, lu, déplacé, jeté, restauré, indexé, avec ses pièces jointes.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::symlink;
use std::path::Path;

use application::use_cases::RefreshIndex;
use application::{NoteIndex, NoteStore, StoreError};
use domain::search::SearchQuery;
use domain::{AttachmentName, ContentType, FileName, Folder, NotePath};
use infrastructure::{FsNoteStore, SqliteIndex};
use tempfile::TempDir;

const DEEP: &str = "Matériel /Sous /Niveau 3 /Niveau 4 ";

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn note(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn file(text: &str) -> FileName {
    FileName::parse(text).unwrap()
}

fn names_in(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

fn folders(store: &FsNoteStore) -> Vec<String> {
    let mut paths: Vec<String> = store
        .folders()
        .unwrap()
        .iter()
        .map(Folder::to_path)
        .collect();
    paths.sort();
    paths
}

/// `Matériel ` (une note et un sous-dossier à quatre niveaux, chaque nom finissant par une espace)
/// à côté de son frère `Matériel` (une autre note).
fn workspace() -> (TempDir, FsNoteStore) {
    let dir = TempDir::new().unwrap();
    for (path, content) in [
        ("Matériel /perceuse.md", "# Perceuse avec espace"),
        ("Matériel/perceuse.md", "# Perceuse sans espace"),
        (&format!("{DEEP}/ma note .md"), "# Ma note"),
    ] {
        let path = dir.path().join(path);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, content).unwrap();
    }
    let store = FsNoteStore::new(dir.path().to_path_buf());
    (dir, store)
}

#[test]
fn folders_with_edge_spaces_are_listed_at_every_level_beside_their_twin() {
    let (_dir, store) = workspace();
    assert_eq!(
        folders(&store),
        [
            "Matériel",
            "Matériel ",
            "Matériel /Sous ",
            "Matériel /Sous /Niveau 3 ",
            DEEP,
        ]
    );
}

#[test]
fn the_notes_are_read_listed_and_written_by_their_exact_path() {
    let (_dir, store) = workspace();
    let contents = |folder: &Folder| -> Vec<String> {
        store
            .list(folder)
            .unwrap()
            .into_iter()
            .map(|note| note.content)
            .collect()
    };
    assert_eq!(contents(&folder("Matériel ")), ["# Perceuse avec espace"]);
    assert_eq!(contents(&folder("Matériel")), ["# Perceuse sans espace"]);
    let deep = note(&format!("{DEEP}/ma note .md"));
    assert_eq!(store.read(&deep).unwrap().content, "# Ma note");
    assert_eq!(store.names(&folder(DEEP)).unwrap(), [file("ma note .md")]);
    assert_eq!(store.stamps(&folder(DEEP)).unwrap()[0].path, deep);
    assert_eq!(store.read_indexed(&deep).unwrap().content, "# Ma note");
}

#[test]
fn the_notes_are_written_by_their_exact_path() {
    let (dir, store) = workspace();
    let deep = note(&format!("{DEEP}/ma note .md"));
    store.write(&deep, "# Changée").unwrap();
    store
        .write(&note("Matériel /neuve .md"), "# Neuve")
        .unwrap();

    assert_eq!(
        fs::read_to_string(dir.path().join(DEEP).join("ma note .md")).unwrap(),
        "# Changée"
    );
    assert_eq!(
        names_in(&dir.path().join("Matériel ")),
        ["Sous ", "neuve .md", "perceuse.md"]
    );
    // Une autre note de la même forme ne passe pas pour la première.
    assert!(store.read(&note("Matériel/neuve .md")).is_err());
    assert!(store.read(&note(&format!("{DEEP}/ma note.md"))).is_err());
}

#[test]
fn a_file_with_a_space_after_its_extension_is_not_a_note() {
    let (dir, store) = workspace();
    fs::write(dir.path().join("Matériel /intrus.md "), "# Intrus").unwrap();
    assert_eq!(
        store.names(&folder("Matériel ")).unwrap(),
        [file("perceuse.md")]
    );
}

#[test]
fn a_folder_is_created_renamed_and_moved_by_its_exact_name() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Matériel /Neuf ")).unwrap();
    assert_eq!(
        store.create_folder(&folder("Matériel /Neuf ")),
        Err(StoreError::FolderAlreadyExists(folder("Matériel /Neuf ")))
    );
    // Le frère sans espace n'est pas « déjà là » : c'est un autre dossier.
    store.create_folder(&folder("Matériel /Neuf")).unwrap();
    assert_eq!(
        names_in(&dir.path().join("Matériel ")),
        ["Neuf", "Neuf ", "Sous ", "perceuse.md"]
    );

    store
        .move_folder(&folder("Matériel /Sous "), &folder("Matériel/Sous "))
        .unwrap();
    assert_eq!(
        store
            .read(&note("Matériel/Sous /Niveau 3 /Niveau 4 /ma note .md"))
            .unwrap()
            .content,
        "# Ma note"
    );
    assert!(!dir.path().join("Matériel /Sous ").exists());

    store
        .move_folder(&folder("Matériel "), &folder("Équipement"))
        .unwrap();
    assert_eq!(
        names_in(&dir.path().join("Équipement")),
        ["Neuf", "Neuf ", "perceuse.md"]
    );
    assert_eq!(
        names_in(&dir.path().join("Matériel")),
        ["Sous ", "perceuse.md"]
    );
}

#[test]
fn moving_a_folder_onto_its_twin_is_refused_not_merged() {
    let (dir, store) = workspace();
    assert_eq!(
        store.move_folder(&folder("Matériel "), &folder("Matériel")),
        Err(StoreError::FolderAlreadyExists(folder("Matériel")))
    );
    assert_eq!(names_in(dir.path()), ["Matériel", "Matériel "]);
}

#[test]
fn a_note_is_moved_and_renamed_with_its_attachments() {
    let (dir, store) = workspace();
    let deep = note(&format!("{DEEP}/ma note .md"));
    let picture = AttachmentName::existing("mer.png").unwrap();
    store.write_attachment(&deep, &picture, b"png").unwrap();
    assert_eq!(
        names_in(&dir.path().join(DEEP)),
        ["ma note .assets", "ma note .md"]
    );

    store.rename(&deep, &file("ma note-2 .md")).unwrap();
    let renamed = note(&format!("{DEEP}/ma note-2 .md"));
    assert_eq!(store.read_attachment(&renamed, &picture).unwrap(), b"png");

    store
        .move_note(&renamed, &note("Matériel /ma note-2 .md"))
        .unwrap();
    let moved = note("Matériel /ma note-2 .md");
    assert_eq!(store.read_attachment(&moved, &picture).unwrap(), b"png");
    assert_eq!(store.attachment_names(&moved).unwrap(), [picture]);
    assert!(store.read(&note("Matériel/ma note-2 .md")).is_err());
}

#[test]
fn a_folder_is_trashed_and_restored_under_its_own_name() {
    let (dir, store) = workspace();
    store
        .trash_folder(&folder("Matériel "), &folder("Matériel "))
        .unwrap();
    assert_eq!(names_in(dir.path()), [".trash", "Matériel"]);
    let trashed = store.trash().unwrap();
    assert_eq!(
        trashed
            .folders
            .iter()
            .map(Folder::to_path)
            .collect::<Vec<_>>()
            .len(),
        4
    );
    assert!(trashed.folders.contains(&folder("Matériel ")));
    assert!(trashed.folders.contains(&folder(DEEP)));
    assert_eq!(trashed.notes.len(), 2);
    assert!(
        trashed
            .notes
            .iter()
            .any(|n| n.path == note(&format!("{DEEP}/ma note .md")))
    );

    store
        .restore_folder(&folder("Matériel "), &folder("Matériel "))
        .unwrap();
    assert_eq!(names_in(dir.path()), [".trash", "Matériel", "Matériel "]);
    assert_eq!(
        store
            .read(&note(&format!("{DEEP}/ma note .md")))
            .unwrap()
            .content,
        "# Ma note"
    );
    assert_eq!(
        store.read(&note("Matériel/perceuse.md")).unwrap().content,
        "# Perceuse sans espace"
    );
}

#[test]
fn a_note_is_trashed_and_restored_under_its_own_name() {
    let (dir, store) = workspace();
    let deep = note(&format!("{DEEP}/ma note .md"));
    store.trash_note(&deep, &deep).unwrap();
    assert!(!dir.path().join(DEEP).join("ma note .md").exists());
    assert_eq!(store.trash().unwrap().notes[0].path, deep);
    store.restore_note(&deep, &deep).unwrap();
    assert_eq!(store.read(&deep).unwrap().content, "# Ma note");
}

#[test]
fn the_index_follows_each_exact_path_and_finds_the_notes() {
    let (dir, store) = workspace();
    let index = SqliteIndex::open(&dir.path().join(".index.sqlite")).unwrap();
    RefreshIndex::new(&store, &index).execute().unwrap();
    let mut paths: Vec<String> = index
        .all_notes()
        .unwrap()
        .iter()
        .map(|summary| summary.path().to_path())
        .collect();
    paths.sort();
    assert_eq!(
        paths,
        [
            "Matériel /Sous /Niveau 3 /Niveau 4 /ma note .md",
            "Matériel /perceuse.md",
            "Matériel/perceuse.md",
        ]
    );
    let query = SearchQuery::parse("Perceuse").unwrap();
    assert_eq!(index.search(&query, &ContentType::ALL).unwrap().len(), 2);

    fs::remove_file(dir.path().join("Matériel /perceuse.md")).unwrap();
    RefreshIndex::new(&store, &index).execute().unwrap();
    assert_eq!(index.all_notes().unwrap().len(), 2);
    assert!(
        index
            .all_notes()
            .unwrap()
            .iter()
            .any(|summary| summary.path() == &note("Matériel/perceuse.md"))
    );
}

#[test]
fn hidden_attachment_dependency_and_blank_folders_stay_out_whatever_their_spaces() {
    let dir = TempDir::new().unwrap();
    for name in [
        ".caché",
        ".caché ",
        "voyage.assets",
        "node_modules",
        "   ",
        "Visible",
        // Une espace avant le point, ou après `.assets` : ces noms ne sont ni cachés ni de pièces jointes.
        " .pas-caché",
        "voyage.assets ",
        "node_modules ",
    ] {
        fs::create_dir(dir.path().join(name)).unwrap();
    }
    let store = FsNoteStore::new(dir.path().to_path_buf());
    assert_eq!(
        folders(&store),
        [" .pas-caché", "Visible", "node_modules ", "voyage.assets "]
    );
}

#[test]
fn a_link_to_a_folder_outside_the_workspace_is_never_followed_whatever_its_name() {
    let dir = TempDir::new().unwrap();
    let outside = TempDir::new().unwrap();
    fs::write(outside.path().join("secret.md"), "# Secret").unwrap();
    symlink(outside.path(), dir.path().join("Lien ")).unwrap();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    assert_eq!(folders(&store), Vec::<String>::new());
    assert_eq!(
        store.list(&folder("Lien ")),
        Err(StoreError::FolderNotFound(folder("Lien ")))
    );
    assert!(store.read(&note("Lien /secret.md")).is_err());
    assert_eq!(
        store.write(&note("Lien /pris.md"), "x"),
        Err(StoreError::FolderNotFound(folder("Lien ")))
    );
    assert_eq!(names_in(outside.path()), ["secret.md"]);
}
