//! `Journal`, `journal` et `JOURNAL` sont le même dossier (fiche 0172) : sur le disque du Mac, qui
//! ignore la casse, la logique ne les prend plus pour deux dossiers. Les cas d'usage jouent avec les
//! vrais adaptateurs sur un espace de travail temporaire.
//!
//! Ces tests ne créent jamais deux dossiers qui ne diffèrent que par la casse : ils tiennent aussi
//! sur un volume qui la distingue. Le seul cas qui n'y est pas joué (deux dossiers `Journal/` et
//! `journal/` déjà présents côte à côte) est hors périmètre.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::path::Path;

use application::AppError;
use application::NoteStore;
use application::testing::{FixedClock, indexed};
use application::use_cases::{
    CreateDailyNote, CreateFolder, OpenWeeklyReporting, RenameFolder, Trash, TrashFolder,
};
use domain::reporting::{ReportingSettings, WeekTexts};
use domain::{Folder, FolderName, NotePath};
use infrastructure::FsNoteStore;
use tempfile::TempDir;

const CRM: &str = "---\ntype: crm\n---\n# Clients\n";
const PERSON: &str = "---\ntype: crm-personne\n---\n# Jean\n";
const AGENDA: &str = "---\ntype: agenda-12\n---\n# Salons\n";
const EVENT: &str = "---\ntype: agenda-12-evenement\n---\n# Salon\n";

fn note(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn folder(text: &str) -> Folder {
    Folder::parse(text).unwrap()
}

fn name(text: &str) -> FolderName {
    FolderName::parse(text).unwrap()
}

fn workspace() -> (TempDir, FsNoteStore) {
    let dir = TempDir::new().unwrap();
    let store = FsNoteStore::new(dir.path().to_path_buf());
    (dir, store)
}

/// Les noms exacts des entrées visibles d'un dossier du disque, triés.
fn entries(path: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(path)
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .filter(|n| !n.starts_with('.'))
        .collect();
    names.sort();
    names
}

#[test]
fn the_daily_note_goes_into_the_existing_folder_whatever_its_case() {
    let (dir, store) = workspace();
    store.create_folder(&folder("journal")).unwrap();
    let clock = FixedClock::default();

    let created = CreateDailyNote::new(&store, &clock)
        .execute(&folder("Journal"), None)
        .unwrap();

    assert_eq!(created.to_path(), "journal/2026-11-16.md");
    assert_eq!(entries(dir.path()), ["journal"]);
    assert_eq!(entries(&dir.path().join("journal")), ["2026-11-16.md"]);
    let again = CreateDailyNote::new(&store, &clock)
        .execute(&folder("JOURNAL"), None)
        .unwrap();
    assert_eq!(again, created);
    assert_eq!(entries(dir.path()), ["journal"]);
}

#[test]
fn the_daily_note_keeps_the_spelling_of_the_folders_above_a_new_journal() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Perso")).unwrap();
    let created = CreateDailyNote::new(&store, &FixedClock::default())
        .execute(&folder("perso/Journal"), None)
        .unwrap();
    assert_eq!(created.to_path(), "Perso/Journal/2026-11-16.md");
    assert_eq!(entries(dir.path()), ["Perso"]);
    assert_eq!(entries(&dir.path().join("Perso")), ["Journal"]);
}

#[test]
fn a_folder_thrown_away_beside_a_trashed_one_of_another_case_gets_a_number() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Travail")).unwrap();
    store.write(&note("Travail/a.md"), "# A").unwrap();
    let index = indexed(&store);
    TrashFolder::new(&store, &index)
        .execute(&folder("Travail"))
        .unwrap();
    store.create_folder(&folder("travail")).unwrap();
    store.write(&note("travail/b.md"), "# B").unwrap();
    let index = indexed(&store);

    let at = TrashFolder::new(&store, &index)
        .execute(&folder("travail"))
        .unwrap();

    assert_eq!(at, folder("travail 2"));
    assert_eq!(
        entries(&dir.path().join(".trash")),
        ["Travail", "travail 2"]
    );
    assert!(dir.path().join(".trash/Travail/a.md").is_file());
    assert!(dir.path().join(".trash/travail 2/b.md").is_file());
    assert_eq!(entries(dir.path()), Vec::<String>::new());
}

#[test]
fn a_folder_restored_onto_an_existing_one_of_another_case_merges_without_loss() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Travail")).unwrap();
    store.write(&note("Travail/a.md"), "# A").unwrap();
    store
        .write(&note("Travail/commun.md"), "# Commun du corbeille")
        .unwrap();
    let index = indexed(&store);
    TrashFolder::new(&store, &index)
        .execute(&folder("Travail"))
        .unwrap();
    store.create_folder(&folder("travail")).unwrap();
    store.write(&note("travail/b.md"), "# B").unwrap();
    store
        .write(&note("travail/commun.md"), "# Commun resté")
        .unwrap();

    let restored = Trash::new(&store)
        .restore_folder(&folder("Travail"))
        .unwrap();

    assert_eq!(restored, folder("travail"));
    assert_eq!(entries(dir.path()), ["travail"]);
    assert_eq!(
        entries(&dir.path().join("travail")),
        ["a.md", "b.md", "commun-2.md", "commun.md"]
    );
    assert_eq!(
        fs::read_to_string(dir.path().join("travail/commun.md")).unwrap(),
        "# Commun resté"
    );
    assert!(!dir.path().join(".trash/Travail").exists());
}

#[test]
fn a_sub_folder_restored_into_a_parent_of_another_case_goes_in_it() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Travail")).unwrap();
    store.create_folder(&folder("Travail/Réunions")).unwrap();
    store
        .write(&note("Travail/Réunions/lundi.md"), "# Lundi")
        .unwrap();
    let index = indexed(&store);
    TrashFolder::new(&store, &index)
        .execute(&folder("Travail/Réunions"))
        .unwrap();
    fs::rename(dir.path().join("Travail"), dir.path().join("travail-tmp")).unwrap();
    fs::rename(dir.path().join("travail-tmp"), dir.path().join("travail")).unwrap();

    let restored = Trash::new(&store)
        .restore_folder(&folder("Travail/Réunions"))
        .unwrap();

    assert_eq!(restored, folder("travail/Réunions"));
    assert_eq!(entries(dir.path()), ["travail"]);
    assert_eq!(entries(&dir.path().join("travail")), ["Réunions"]);
}

#[test]
fn creating_a_folder_by_hand_beside_one_of_another_case_is_refused() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Journal")).unwrap();
    let refused = CreateFolder::new(&store).execute(&Folder::root(), name("journal"));
    assert_eq!(refused, Err(AppError::FolderNameTaken(folder("journal"))));
    assert_eq!(entries(dir.path()), ["Journal"]);
}

#[test]
fn a_folder_changes_case_alone_when_renamed() {
    let (dir, store) = workspace();
    store.create_folder(&folder("journal")).unwrap();
    store.write(&note("journal/a.md"), "# A").unwrap();
    let index = indexed(&store);
    let renamed = RenameFolder::new(&store, &index)
        .execute(&folder("journal"), name("Journal"))
        .unwrap();
    assert_eq!(renamed, folder("Journal"));
    assert_eq!(entries(dir.path()), ["Journal"]);
    assert!(dir.path().join("Journal/a.md").is_file());
}

#[test]
fn a_folder_reached_by_another_spelling_of_its_parent_is_renamed_under_the_real_one() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Perso")).unwrap();
    store.create_folder(&folder("Perso/x")).unwrap();
    let index = indexed(&store);
    let renamed = RenameFolder::new(&store, &index)
        .execute(&folder("perso/x"), name("Y"))
        .unwrap();
    assert_eq!(renamed, folder("Perso/Y"));
    assert_eq!(entries(&dir.path().join("Perso")), ["Y"]);
}

#[test]
fn renaming_a_folder_to_the_name_of_a_neighbour_of_another_case_is_refused() {
    let (dir, store) = workspace();
    store.create_folder(&folder("Journal")).unwrap();
    store.create_folder(&folder("autre")).unwrap();
    let index = indexed(&store);
    let refused = RenameFolder::new(&store, &index).execute(&folder("autre"), name("JOURNAL"));
    assert_eq!(refused, Err(AppError::FolderNameTaken(folder("JOURNAL"))));
    assert_eq!(entries(dir.path()), ["Journal", "autre"]);
}

fn crm_workspace() -> (TempDir, FsNoteStore) {
    let (dir, store) = workspace();
    store.write(&note("clients.md"), CRM).unwrap();
    store.create_folder(&folder("clients")).unwrap();
    store.create_folder(&folder("clients/personnes")).unwrap();
    store
        .write(&note("clients/personnes/jean.md"), PERSON)
        .unwrap();
    (dir, store)
}

#[test]
fn the_folder_of_the_fiches_of_a_crm_is_protected_under_any_spelling_of_its_path() {
    let (dir, store) = crm_workspace();
    let index = indexed(&store);
    for path in ["Clients", "clients/Personnes", "CLIENTS/personnes"] {
        let protected = AppError::FicheFolderProtected(folder(path));
        let trashed = TrashFolder::new(&store, &index).execute(&folder(path));
        assert_eq!(trashed.unwrap_err(), protected, "{path}");
        let renamed = RenameFolder::new(&store, &index).execute(&folder(path), name("autre"));
        assert_eq!(renamed.unwrap_err(), protected, "{path}");
    }
    assert_eq!(entries(dir.path()), ["clients", "clients.md"]);
}

#[test]
fn the_folder_of_the_fiches_of_a_crm_takes_no_folder_under_any_spelling() {
    let (_dir, store) = crm_workspace();
    let refused = CreateFolder::new(&store).execute(&folder("Clients/Personnes"), name("x"));
    assert_eq!(
        refused,
        Err(AppError::OnlyFichesInTheirFolder(folder(
            "Clients/Personnes"
        )))
    );
}

#[test]
fn the_events_folder_of_an_agenda_12_is_protected_under_any_spelling() {
    let (dir, store) = workspace();
    store.write(&note("salons.md"), AGENDA).unwrap();
    store.create_folder(&folder("salons")).unwrap();
    store.write(&note("salons/s.md"), EVENT).unwrap();
    let index = indexed(&store);
    for path in ["Salons", "SALONS"] {
        assert_eq!(
            TrashFolder::new(&store, &index).execute(&folder(path)),
            Err(AppError::FicheFolderProtected(folder(path))),
            "{path}"
        );
    }
    assert_eq!(
        CreateFolder::new(&store).execute(&folder("Salons"), name("x")),
        Err(AppError::OnlyFichesInTheirFolder(folder("Salons")))
    );
    assert_eq!(entries(dir.path()), ["salons", "salons.md"]);
}

#[test]
fn the_weekly_reporting_goes_into_the_existing_reporting_folder_whatever_its_case() {
    let (dir, store) = workspace();
    store.create_folder(&folder("suivi")).unwrap();
    let settings = ReportingSettings {
        folder: folder("Suivi"),
        ..ReportingSettings::default()
    };
    let texts =
        WeekTexts::from_catalog(include_str!("../../../../locales/fr/fichiers.ftl")).unwrap();
    let clock = FixedClock::default();

    let first = OpenWeeklyReporting::new(&store, &clock)
        .execute(&settings, &texts, None)
        .unwrap();
    assert!(first.created);
    assert_eq!(first.path.folder(), &folder("suivi/2026"));
    assert_eq!(entries(dir.path()), ["suivi"]);

    let second = OpenWeeklyReporting::new(&store, &clock)
        .execute(&settings, &texts, None)
        .unwrap();
    assert!(!second.created);
    assert_eq!(second.path, first.path);
    assert_eq!(entries(&dir.path().join("suivi/2026")).len(), 1);
}
