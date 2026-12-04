//! Le dossier des fiches d'un CRM (ou des événements d'un agenda 12) ne reçoit que ses fiches : par
//! aucune voie une note ordinaire n'y entre (fiche 0158). Une voie par test.

use domain::{Folder, FolderName, NotePath};

use super::{
    CreateDailyNote, CreateFolder, CreateNote, CreateNoteFromTemplate, MoveFolder, MoveNote,
    RenameFolder, SaveNote, Trash,
};
use crate::testing::{FixedClock, InMemoryNoteStore, indexed};
use crate::{AppError, NoteEdit, NoteStore};

const CRM: &str = "---\ntype: crm\n---\n# CRM1\n";
const ACTION: &str = "---\ntype: crm-action\n---\n# Appeler\n";
const AGENDA: &str = "---\ntype: agenda-12\n---\n# Salons\n";
const EVENT: &str = "---\ntype: agenda-12-evenement\n---\n# Salon\n";
const MIND_MAP: &str = "---\ntype: carte-mentale\n---\n# Carte\n";

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn name(text: &str) -> FolderName {
    FolderName::parse(text).unwrap()
}

fn reserved(text: &str) -> Result<(), AppError> {
    Err(AppError::OnlyFichesInTheirFolder(folder(text)))
}

/// Un CRM `toto/crm1` avec une action, un agenda 12 `salons` avec un événement, et des dossiers
/// ordinaires.
fn workspace() -> InMemoryNoteStore {
    InMemoryNoteStore::with_notes(&[
        ("toto/crm1.md", CRM),
        ("toto/crm1/actions/a.md", ACTION),
        ("salons.md", AGENDA),
        ("salons/s.md", EVENT),
        ("toto/autre/x.md", "# X"),
        ("racine.md", "# Racine"),
        ("carte.md", MIND_MAP),
    ])
}

fn files(store: &InMemoryNoteStore) -> Vec<String> {
    let mut all: Vec<String> = store
        .folders()
        .unwrap()
        .iter()
        .flat_map(|f| store.list(f).unwrap())
        .map(|n| n.path.to_path())
        .collect();
    all.extend(
        store
            .list(&Folder::root())
            .unwrap()
            .iter()
            .map(|n| n.path.to_path()),
    );
    all.sort();
    all.dedup();
    all
}

// Création

#[test]
fn an_ordinary_note_is_not_created_in_the_folder_of_the_fiches() {
    let store = workspace();
    let before = files(&store);
    for target in ["toto/crm1", "toto/crm1/actions", "salons"] {
        let result = CreateNote::new(&store).with_content(&folder(target), "# Intrus\n");
        assert_eq!(
            result,
            Err(AppError::OnlyFichesInTheirFolder(folder(target)))
        );
        assert_eq!(
            CreateNote::new(&store).execute(&folder(target)),
            Err(AppError::OnlyFichesInTheirFolder(folder(target)))
        );
    }
    assert_eq!(files(&store), before);
}

#[test]
fn nothing_but_a_fiche_is_created_in_the_folder_of_a_crm() {
    let store = workspace();
    for content in [CRM, EVENT, AGENDA, MIND_MAP] {
        assert!(
            CreateNote::new(&store)
                .with_content(&folder("toto/crm1/actions"), content)
                .is_err(),
            "{content}"
        );
    }
    assert!(
        CreateNote::new(&store)
            .with_content(
                &folder("toto/crm1/actions"),
                "---\ntype: crm-projet\n---\n# P\n"
            )
            .is_ok()
    );
}

#[test]
fn nothing_but_an_event_is_created_in_the_folder_of_an_agenda_12() {
    let store = workspace();
    assert!(
        CreateNote::new(&store)
            .with_content(&folder("salons"), ACTION)
            .is_err()
    );
    assert!(
        CreateNote::new(&store)
            .with_content(&folder("salons"), EVENT)
            .is_ok()
    );
}

#[test]
fn a_note_from_a_template_and_the_daily_note_are_refused_there_too() {
    let store = workspace();
    store
        .write(&path("racine.md"), "# Modèle {{title}}")
        .unwrap();
    let clock = FixedClock::default();
    assert_eq!(
        CreateNoteFromTemplate::new(&store, &clock).execute(&path("racine.md"), &folder("salons")),
        Err(AppError::OnlyFichesInTheirFolder(folder("salons")))
    );
    assert_eq!(
        CreateNoteFromTemplate::new(&store, &clock).titled(
            &path("racine.md"),
            &folder("toto/crm1"),
            "Intrus"
        ),
        Err(AppError::OnlyFichesInTheirFolder(folder("toto/crm1")))
    );
    // Le journal d'un utilisateur qui l'a nommé comme son CRM : la note du jour est refusée.
    let journal = folder("toto/crm1");
    assert_eq!(
        CreateDailyNote::new(&store, &clock).execute(&journal, None),
        Err(AppError::OnlyFichesInTheirFolder(journal))
    );
}

#[test]
fn an_empty_folder_named_like_a_crm_is_the_folder_of_its_fiches_all_the_same() {
    let store = InMemoryNoteStore::with_notes(&[("clients.md", CRM)]);
    store.create_folder(&folder("clients")).unwrap();
    assert_eq!(
        CreateNote::new(&store).with_content(&folder("clients"), "# Intrus\n"),
        Err(AppError::OnlyFichesInTheirFolder(folder("clients")))
    );
    assert!(store.read(&path("clients/intrus.md")).is_err());
}

#[test]
fn a_folder_with_the_name_of_a_note_that_is_not_a_crm_takes_ordinary_notes() {
    let store = InMemoryNoteStore::with_notes(&[("clients.md", "# Clients\n")]);
    store.create_folder(&folder("clients")).unwrap();
    assert!(
        CreateNote::new(&store)
            .with_content(&folder("clients"), "# Intrus\n")
            .is_ok()
    );
}

#[test]
fn a_folder_that_already_holds_an_ordinary_note_is_not_touched() {
    // Un dossier qui avait déjà une note ordinaire avant son CRM n'est pas un dossier de fiches :
    // hors du périmètre de la fiche 0158.
    let store =
        InMemoryNoteStore::with_notes(&[("clients.md", CRM), ("clients/ancienne.md", "# A")]);
    assert!(
        CreateNote::new(&store)
            .with_content(&folder("clients"), "# Autre\n")
            .is_ok()
    );
}

#[test]
fn the_fiches_of_the_crm_itself_are_created_in_its_folder() {
    let store = InMemoryNoteStore::with_notes(&[("clients.md", CRM)]);
    let edit = NoteEdit::new(&store);
    edit.create(
        &path("clients/entreprises/a.md"),
        "---\ntype: crm-entreprise\n---\n# A\n",
    )
    .unwrap();
}

// Enregistrement et changement de type

#[test]
fn a_fiche_does_not_become_an_ordinary_note_by_losing_its_type() {
    let store = workspace();
    let edit = NoteEdit::new(&store);
    let open = edit.open(&path("salons/s.md")).unwrap();
    assert_eq!(edit.overwrite(&open, "# Salon\n"), reserved("salons"));
    assert_eq!(
        edit.overwrite_keeping_date(&open, "# Salon\n"),
        reserved("salons")
    );
    assert_eq!(store.read(&path("salons/s.md")).unwrap().content, EVENT);
}

#[test]
fn saving_an_event_without_its_type_is_refused_and_saving_its_text_is_not() {
    let store = workspace();
    let clock = FixedClock::default();
    let known = domain::Fingerprint::of(EVENT);
    let saved = SaveNote::new(&store, &clock).execute(&path("salons/s.md"), "# Salon\n", &known);
    assert_eq!(
        saved,
        Err(AppError::OnlyFichesInTheirFolder(folder("salons")))
    );
    let text = "---\ntype: agenda-12-evenement\n---\n# Salon\nNotes\n";
    assert!(
        SaveNote::new(&store, &clock)
            .execute(&path("salons/s.md"), text, &known)
            .is_ok()
    );
}

#[test]
fn an_ordinary_note_is_still_saved_and_changes_type_freely_elsewhere() {
    let store = workspace();
    let edit = NoteEdit::new(&store);
    let open = edit.open(&path("racine.md")).unwrap();
    edit.overwrite(&open, MIND_MAP).unwrap();
}

// Déplacement d'une note

#[test]
fn an_ordinary_note_is_not_moved_into_the_folder_of_the_fiches() {
    let store = workspace();
    for target in ["toto/crm1", "toto/crm1/actions", "salons"] {
        for note in ["racine.md", "carte.md", "toto/autre/x.md"] {
            assert_eq!(
                MoveNote::new(&store).execute(&path(note), &folder(target)),
                Err(AppError::OnlyFichesInTheirFolder(folder(target))),
                "{note} -> {target}"
            );
        }
    }
    assert!(store.read(&path("racine.md")).is_ok());
}

#[test]
fn a_crm_is_not_moved_into_the_folder_of_the_fiches_of_another() {
    let store = workspace();
    store.write(&path("autre.md"), CRM).unwrap();
    assert_eq!(
        MoveNote::new(&store).execute(&path("autre.md"), &folder("toto/crm1")),
        Err(AppError::OnlyFichesInTheirFolder(folder("toto/crm1")))
    );
}

#[test]
fn a_crm_that_cannot_be_read_does_not_open_its_folder_of_fiches_to_an_ordinary_note() {
    let store = workspace();
    store.fail_reads_of(&path("toto/crm1.md"));
    let result = MoveNote::new(&store).execute(&path("racine.md"), &folder("toto/crm1/actions"));
    assert!(
        matches!(result, Err(AppError::StorageUnavailable(_))),
        "{result:?}"
    );
    assert!(store.read(&path("racine.md")).is_ok());
}

#[test]
fn a_fiche_still_moves_inside_the_folder_of_its_crm() {
    let store = workspace();
    store.create_folder(&folder("toto/crm1/autres")).unwrap();
    let moved = MoveNote::new(&store)
        .execute(&path("toto/crm1/actions/a.md"), &folder("toto/crm1/autres"))
        .unwrap();
    assert_eq!(moved, path("toto/crm1/autres/a.md"));
}

#[test]
fn a_crm_still_moves_with_its_fiches_and_an_event_into_its_archives() {
    let store = workspace();
    let moved = MoveNote::new(&store)
        .execute(&path("toto/crm1.md"), &folder("toto/autre"))
        .unwrap();
    assert_eq!(moved, path("toto/autre/crm1.md"));
    store.create_folder(&folder("salons/archives")).unwrap();
    MoveNote::new(&store)
        .execute(&path("salons/s.md"), &folder("salons/archives"))
        .unwrap();
}

// Restauration

#[test]
fn an_ordinary_note_trashed_before_its_crm_is_not_restored_into_its_folder() {
    let store = InMemoryNoteStore::with_notes(&[("clients/ancienne.md", "# A")]);
    let trash = Trash::new(&store);
    trash.put_note(&path("clients/ancienne.md")).unwrap();
    store.write(&path("clients.md"), CRM).unwrap();
    assert_eq!(
        trash.restore_note(&path("clients/ancienne.md")),
        Err(AppError::OnlyFichesInTheirFolder(folder("clients")))
    );
    assert_eq!(trash.contents().unwrap().notes.len(), 1);
    assert!(store.read(&path("clients/ancienne.md")).is_err());
}

#[test]
fn a_folder_with_an_ordinary_note_is_not_restored_into_the_folder_of_the_fiches() {
    let store = InMemoryNoteStore::with_notes(&[("toto/clients/ancienne.md", "# A")]);
    let trash = Trash::new(&store);
    trash.put_folder(&folder("toto/clients")).unwrap();
    store.write(&path("toto/clients.md"), CRM).unwrap();
    assert_eq!(
        trash.restore_folder(&folder("toto/clients")),
        Err(AppError::OnlyFichesInTheirFolder(folder("toto/clients")))
    );
    assert_eq!(trash.contents().unwrap().notes.len(), 1);
}

#[test]
fn the_fiches_of_a_trashed_crm_come_back_with_it_and_alone() {
    let store = workspace();
    let trash = Trash::new(&store);
    let at = trash.put_note(&path("toto/crm1.md")).unwrap().at;
    trash.restore_note(&at).unwrap();
    assert!(store.read(&path("toto/crm1/actions/a.md")).is_ok());
    // Une fiche remise seule dans le dossier de son CRM revient.
    let fiche = trash.put_note(&path("toto/crm1/actions/a.md")).unwrap().at;
    assert_eq!(trash.restore_note(&fiche).unwrap(), fiche);
}

// Dossiers

#[test]
fn a_folder_is_not_created_inside_the_folder_of_the_fiches() {
    let store = workspace();
    for parent in ["toto/crm1", "toto/crm1/actions", "salons"] {
        assert_eq!(
            CreateFolder::new(&store).execute(&folder(parent), name("dedans")),
            Err(AppError::OnlyFichesInTheirFolder(folder(parent)))
        );
    }
    assert!(
        CreateFolder::new(&store)
            .execute(&folder("toto"), name("dehors"))
            .is_ok()
    );
}

#[test]
fn a_folder_is_not_moved_into_the_folder_of_the_fiches_even_when_empty() {
    let store = workspace();
    store.create_folder(&folder("vide")).unwrap();
    let index = indexed(&store);
    for source in ["vide", "toto/autre"] {
        assert_eq!(
            MoveFolder::new(&store, &index).execute(&folder(source), &folder("toto/crm1/actions")),
            Err(AppError::OnlyFichesInTheirFolder(folder(
                "toto/crm1/actions"
            )))
        );
    }
}

#[test]
fn a_folder_with_an_ordinary_note_is_not_renamed_to_the_name_of_a_crm() {
    let store = InMemoryNoteStore::with_notes(&[("clients.md", CRM), ("divers/x.md", "# X")]);
    let index = indexed(&store);
    assert_eq!(
        RenameFolder::new(&store, &index).execute(&folder("divers"), name("clients")),
        Err(AppError::OnlyFichesInTheirFolder(folder("clients")))
    );
    assert!(store.read(&path("divers/x.md")).is_ok());
}

#[test]
fn a_folder_with_an_ordinary_note_is_not_moved_under_the_name_of_a_crm() {
    let store = InMemoryNoteStore::with_notes(&[
        ("a/clients.md", CRM),
        ("clients/x.md", "# X"),
        ("a/y.md", "# Y"),
    ]);
    let index = indexed(&store);
    assert_eq!(
        MoveFolder::new(&store, &index).execute(&folder("clients"), &folder("a")),
        Err(AppError::OnlyFichesInTheirFolder(folder("a/clients")))
    );
}

#[test]
fn a_folder_with_a_deep_ordinary_note_is_refused_under_the_name_of_a_crm_too() {
    let store = InMemoryNoteStore::with_notes(&[("clients.md", CRM), ("divers/sous/x.md", "# X")]);
    let index = indexed(&store);
    assert_eq!(
        RenameFolder::new(&store, &index).execute(&folder("divers"), name("clients")),
        Err(AppError::OnlyFichesInTheirFolder(folder("clients/sous")))
    );
}

#[test]
fn an_empty_folder_and_a_folder_of_fiches_may_take_the_name_of_a_crm() {
    let store = InMemoryNoteStore::with_notes(&[("clients.md", CRM), ("divers/x.md", "# X")]);
    store.create_folder(&folder("vide")).unwrap();
    let index = indexed(&store);
    assert_eq!(
        RenameFolder::new(&store, &index)
            .execute(&folder("vide"), name("clients"))
            .unwrap(),
        folder("clients")
    );
}

#[test]
fn an_ordinary_folder_moves_and_is_renamed_freely_elsewhere() {
    let store = workspace();
    let index = indexed(&store);
    let renamed = RenameFolder::new(&store, &index)
        .execute(&folder("toto/autre"), name("divers"))
        .unwrap();
    MoveFolder::new(&store, &index)
        .execute(&renamed, &Folder::root())
        .unwrap();
}
