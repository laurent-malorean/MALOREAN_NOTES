//! Un CRM écrit à la main sous `Clients.MD` : son dossier des fiches reste protégé avant que le
//! fichier soit renommé en `.md`, après, et quand le renommage échoue (fiche 0174). Chaque geste
//! interdit est refusé sans le moindre effet de bord.

use domain::{Folder, FolderName, NotePath};

use super::{
    CreateFolder, CreateNote, ListShownFolders, MoveFolder, MoveNote, RenameFolder, TrashFolder,
};
use crate::testing::{InMemoryNoteStore, indexed};
use crate::{AppError, MemoryIndex, NoteIndex, NoteStore, StoreError};

const CRM: &str = "---\ntype: crm\n---\n# Clients\n";
const PERSON: &str = "---\ntype: crm-personne\n---\n# Jean\n";

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn name(text: &str) -> FolderName {
    FolderName::parse(text).unwrap()
}

fn workspace(crm_file: &str) -> InMemoryNoteStore {
    InMemoryNoteStore::with_notes(&[
        (crm_file, CRM),
        ("Clients/personnes/jean.md", PERSON),
        ("Autre/x.md", "# X"),
        ("racine.md", "# Racine"),
    ])
}

fn files(store: &InMemoryNoteStore) -> Vec<String> {
    let mut all: Vec<String> = std::iter::once(Folder::root())
        .chain(store.folders().unwrap())
        .flat_map(|f| store.list(&f).unwrap())
        .map(|n| n.path.to_path())
        .collect();
    all.sort();
    all
}

/// L'index d'avant la normalisation : les notes telles que le disque les nomme.
fn index_without_normalizing(store: &InMemoryNoteStore) -> MemoryIndex {
    let index = MemoryIndex::default();
    for file in files(store) {
        index
            .put(&[store.read_indexed(&path(&file)).unwrap()])
            .unwrap();
    }
    index
}

/// Les gestes qui changent le dossier des fiches lui-même.
fn assert_the_folder_cannot_be_changed(store: &InMemoryNoteStore, index: &MemoryIndex) {
    let protected = |target: &str| Err(AppError::FicheFolderProtected(folder(target)));
    for target in ["Clients", "Clients/personnes"] {
        assert_eq!(
            RenameFolder::new(store, index).execute(&folder(target), name("Autre nom")),
            protected(target),
            "renommer {target}"
        );
        assert_eq!(
            MoveFolder::new(store, index).execute(&folder(target), &folder("Autre")),
            protected(target),
            "déplacer {target}"
        );
        assert_eq!(
            TrashFolder::new(store, index).execute(&folder(target)),
            protected(target),
            "jeter {target}"
        );
    }
}

/// Les gestes qui voudraient y ranger autre chose que ses fiches.
fn assert_nothing_else_enters_the_folder(store: &InMemoryNoteStore) {
    let reserved = |target: &str| AppError::OnlyFichesInTheirFolder(folder(target));
    for target in ["Clients", "Clients/personnes"] {
        let created = CreateNote::new(store).with_content(&folder(target), "# Intrus\n");
        assert_eq!(created.unwrap_err(), reserved(target), "note dans {target}");
        let empty = CreateNote::new(store).execute(&folder(target));
        assert_eq!(empty.unwrap_err(), reserved(target));
        let sub = CreateFolder::new(store).execute(&folder(target), name("Neuf"));
        assert_eq!(sub.unwrap_err(), reserved(target), "dossier dans {target}");
        let moved = MoveNote::new(store).execute(&path("racine.md"), &folder(target));
        assert_eq!(
            moved.unwrap_err(),
            reserved(target),
            "déplacer dans {target}"
        );
    }
}

/// Tous les gestes interdits sur le dossier des fiches : refusés, rien ne change.
fn assert_the_folder_of_the_fiches_is_protected(store: &InMemoryNoteStore, index: &MemoryIndex) {
    let before = (files(store), store.folders().unwrap().len());
    assert_the_folder_cannot_be_changed(store, index);
    assert_nothing_else_enters_the_folder(store);
    assert_eq!((files(store), store.folders().unwrap().len()), before);
    let shown: Vec<String> = ListShownFolders::new(store, index)
        .execute()
        .unwrap()
        .iter()
        .map(Folder::to_path)
        .collect();
    assert_eq!(shown, ["Autre"]);
}

#[test]
fn before_the_rename_the_folder_of_a_crm_file_in_capitals_is_protected() {
    for file in ["Clients.MD", "Clients.Md", "Clients.mD"] {
        let store = workspace(file);
        let index = index_without_normalizing(&store);
        assert_the_folder_of_the_fiches_is_protected(&store, &index);
    }
}

#[test]
fn after_the_rename_the_folder_is_protected_and_the_crm_has_its_new_name() {
    let store = workspace("Clients.MD");
    let index = indexed(&store);
    assert!(files(&store).contains(&"Clients.md".to_owned()));
    assert!(!files(&store).contains(&"Clients.MD".to_owned()));
    assert_eq!(store.read(&path("Clients.md")).unwrap().content, CRM);
    assert_the_folder_of_the_fiches_is_protected(&store, &index);
    let kept: Vec<String> = index
        .all_notes()
        .unwrap()
        .iter()
        .map(|note| note.path().to_path())
        .collect();
    assert!(kept.contains(&"Clients.md".to_owned()) && !kept.contains(&"Clients.MD".to_owned()));
}

#[test]
fn when_the_rename_fails_the_folder_stays_protected_and_nothing_is_lost() {
    let store = workspace("Clients.MD");
    store.fail_moves_of(
        &path("Clients.MD"),
        StoreError::Unavailable("lecture seule".to_owned()),
    );
    let index = indexed(&store);
    assert!(files(&store).contains(&"Clients.MD".to_owned()));
    assert_eq!(store.read(&path("Clients.MD")).unwrap().content, CRM);
    assert_the_folder_of_the_fiches_is_protected(&store, &index);
}

#[test]
fn the_crm_keeps_its_fiches_when_it_is_listed_under_the_capital_extension() {
    let store = workspace("Clients.MD");
    let index = index_without_normalizing(&store);
    let person = index
        .all_notes()
        .unwrap()
        .into_iter()
        .find(|note| note.path().to_path() == "Clients/personnes/jean.md")
        .unwrap();
    assert!(
        person
            .container()
            .is_some_and(|crm| crm.same_note_as(&path("Clients.MD")))
    );
}

#[test]
fn among_two_files_named_alike_the_one_that_owns_a_folder_protects_it() {
    // Volume qui distingue la casse : `Clients.md` et `Clients.MD` côte à côte, l'un est le CRM,
    // l'autre une note ordinaire ; le dossier reste protégé par celui qui le possède, quel que soit
    // l'ordre des noms.
    for (owner, other) in [("Clients.md", "Clients.MD"), ("Clients.MD", "Clients.md")] {
        let store = InMemoryNoteStore::with_notes(&[
            (owner, CRM),
            ("Clients/personnes/jean.md", PERSON),
            ("Autre/x.md", "# X"),
        ])
        .with_case_twin(other, "# Ordinaire\n");
        let intruder = CreateNote::new(&store).with_content(&folder("Clients"), "# Intrus\n");

        assert_eq!(
            intruder.unwrap_err(),
            AppError::OnlyFichesInTheirFolder(folder("Clients")),
            "le CRM est {owner}"
        );
        assert!(!files(&store).contains(&"Clients/intrus.md".to_owned()));
    }
}
