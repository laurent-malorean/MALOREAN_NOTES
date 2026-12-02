//! Un dossier ou un fichier dont le nom commence ou finit par une espace (`Matériel `, `ma note .md`)
//! se gère comme les autres, et reste distinct de son frère sans espace (fiche 0161). Une voie par
//! test, avec le faux stockage ; le vrai disque est joué par les tests de l'infrastructure.

use domain::{Folder, FolderName, NoteOrder, NotePath};

use super::{
    CreateFolder, ListFolders, ListNotes, MoveFolder, MoveNote, RenameFolder, RenameNote,
    TrashFolder,
};
use crate::testing::{FixedClock, InMemoryNoteStore, indexed};
use crate::{AppError, History, MemoryHistory, NoteIndex, NoteStore};

const DEEP: &str = "Matériel /Sous /Niveau 3 /Niveau 4 ";

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn paths(folders: &[Folder]) -> Vec<String> {
    folders.iter().map(Folder::to_path).collect()
}

/// `Matériel ` et `Matériel` côte à côte, chacun avec sa note, et un dossier à quatre niveaux dont
/// chaque nom finit par une espace, avec une note dont le nom finit par une espace avant `.md`.
fn workspace() -> InMemoryNoteStore {
    InMemoryNoteStore::with_notes(&[
        ("Matériel /perceuse.md", "# Perceuse avec espace"),
        ("Matériel/perceuse.md", "# Perceuse sans espace"),
        (&format!("{DEEP}/ma note .md"), "# Ma note"),
    ])
}

#[test]
fn folders_with_edge_spaces_are_listed_beside_their_bare_twin() {
    let store = workspace();
    assert_eq!(
        paths(&ListFolders::new(&store).execute().unwrap()),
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
fn the_notes_of_a_folder_are_those_of_that_exact_folder() {
    let index = indexed(&workspace());
    let titles = |folder: &Folder| -> Vec<String> {
        ListNotes::new(&index)
            .execute(folder, NoteOrder::Title)
            .unwrap()
            .iter()
            .map(|note| note.title().to_owned())
            .collect()
    };
    assert_eq!(titles(&folder("Matériel ")), ["Perceuse avec espace"]);
    assert_eq!(titles(&folder("Matériel")), ["Perceuse sans espace"]);
    assert_eq!(titles(&folder(DEEP)), ["Ma note"]);
}

#[test]
fn a_note_whose_name_ends_with_a_space_before_its_extension_is_read_and_written() {
    let store = workspace();
    let note = path(&format!("{DEEP}/ma note .md"));
    assert_eq!(store.read(&note).unwrap().content, "# Ma note");
    store.write(&note, "# Changée").unwrap();
    assert_eq!(store.read(&note).unwrap().content, "# Changée");
    assert_eq!(
        store.names(&folder(DEEP)).unwrap()[0].as_str(),
        "ma note .md"
    );
}

#[test]
fn the_index_keeps_each_path_as_it_is() {
    let store = workspace();
    let index = indexed(&store);
    let mut all: Vec<String> = index
        .all_notes()
        .unwrap()
        .iter()
        .map(|note| note.path().to_path())
        .collect();
    all.sort();
    assert_eq!(
        all,
        [
            "Matériel /Sous /Niveau 3 /Niveau 4 /ma note .md",
            "Matériel /perceuse.md",
            "Matériel/perceuse.md",
        ]
    );
}

#[test]
fn a_folder_is_created_inside_a_folder_with_an_edge_space() {
    let store = workspace();
    let created = CreateFolder::new(&store)
        .execute(&folder("Matériel "), FolderName::parse("Neuf").unwrap())
        .unwrap();
    assert_eq!(created.to_path(), "Matériel /Neuf");
    // Un nom existant, lu tel quel, garde son espace ; un nom saisi la perd.
    let kept = CreateFolder::new(&store)
        .execute(
            &folder("Matériel "),
            FolderName::existing("Garde ").unwrap(),
        )
        .unwrap();
    assert_eq!(kept.to_path(), "Matériel /Garde ");
    assert_eq!(
        CreateFolder::new(&store).execute(
            &folder("Matériel "),
            FolderName::existing("Garde ").unwrap()
        ),
        Err(AppError::FolderNameTaken(kept))
    );
}

#[test]
fn renaming_a_folder_does_not_touch_its_twin() {
    let store = workspace();
    let index = indexed(&store);
    let renamed = RenameFolder::new(&store, &index)
        .execute(
            &folder("Matériel "),
            FolderName::parse("Équipement").unwrap(),
        )
        .unwrap();
    assert_eq!(renamed.to_path(), "Équipement");
    assert!(store.read(&path("Équipement/perceuse.md")).is_ok());
    assert!(store.read(&path("Matériel/perceuse.md")).is_ok());
    assert!(store.read(&path("Matériel /perceuse.md")).is_err());
}

#[test]
fn the_typed_name_of_a_rename_is_trimmed_and_meets_the_twin() {
    let store = workspace();
    let index = indexed(&store);
    // « Matériel  » tapé devient « Matériel » : déjà pris par le frère sans espace.
    assert_eq!(
        RenameFolder::new(&store, &index).execute(
            &folder("Matériel /Sous "),
            FolderName::parse("Matériel  ").unwrap()
        ),
        Ok(folder("Matériel /Matériel"))
    );
    assert_eq!(
        RenameFolder::new(&store, &index).execute(
            &folder("Matériel"),
            FolderName::parse("Matériel  ").unwrap()
        ),
        Ok(folder("Matériel"))
    );
}

#[test]
fn a_folder_keeps_its_edge_spaces_when_it_is_moved() {
    let store = workspace();
    let index = indexed(&store);
    let moved = MoveFolder::new(&store, &index)
        .execute(&folder("Matériel /Sous "), &folder("Matériel"))
        .unwrap();
    assert_eq!(moved.to_path(), "Matériel/Sous ");
    let note = path("Matériel/Sous /Niveau 3 /Niveau 4 /ma note .md");
    assert_eq!(store.read(&note).unwrap().content, "# Ma note");
    assert!(store.read(&path("Matériel /perceuse.md")).is_ok());
}

#[test]
fn a_note_is_moved_and_renamed_by_its_exact_path() {
    let store = workspace();
    let index = indexed(&store);
    let moved = MoveNote::new(&store)
        .execute(&path("Matériel /perceuse.md"), &folder("Matériel"))
        .unwrap();
    // Le dossier de destination porte déjà une note de ce nom : l'autre note n'est pas écrasée.
    assert_eq!(moved.to_path(), "Matériel/perceuse-2.md");
    assert!(store.read(&path("Matériel /perceuse.md")).is_err());
    assert_eq!(
        store.read(&path("Matériel/perceuse.md")).unwrap().content,
        "# Perceuse sans espace"
    );
    let history: &dyn History = &MemoryHistory::default();
    let renamed = RenameNote::new(&store, history, &FixedClock::default())
        .execute(&path(&format!("{DEEP}/ma note .md")), "Autre titre")
        .unwrap();
    assert_eq!(renamed.path.to_path(), format!("{DEEP}/autre-titre.md"));
    drop(index);
}

#[test]
fn a_folder_with_an_edge_space_is_trashed_and_restored_beside_its_twin() {
    let store = workspace();
    let index = indexed(&store);
    let trashed = TrashFolder::new(&store, &index)
        .execute(&folder("Matériel "))
        .unwrap();
    assert_eq!(trashed.to_path(), "Matériel ");
    assert!(store.read(&path("Matériel/perceuse.md")).is_ok());
    assert!(store.read(&path("Matériel /perceuse.md")).is_err());
    let restored = super::Trash::new(&store).restore_folder(&trashed).unwrap();
    assert_eq!(restored.to_path(), "Matériel ");
    assert_eq!(
        store.read(&path("Matériel /perceuse.md")).unwrap().content,
        "# Perceuse avec espace"
    );
    assert_eq!(
        store
            .read(&path(&format!("{DEEP}/ma note .md")))
            .unwrap()
            .content,
        "# Ma note"
    );
}

#[test]
fn a_taken_trash_name_does_not_confuse_the_twins() {
    let store = workspace();
    let index = indexed(&store);
    let first = TrashFolder::new(&store, &index)
        .execute(&folder("Matériel"))
        .unwrap();
    let second = TrashFolder::new(&store, &index)
        .execute(&folder("Matériel "))
        .unwrap();
    assert_eq!(
        (first.to_path(), second.to_path()),
        ("Matériel".to_owned(), "Matériel ".to_owned())
    );
}
