//! Un fichier de préférences illisible n'est jamais écrasé sans copie (fiche 0147) ; le fichier
//! porte sa version ; deux enregistrements en même temps ne se perdent pas.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, UNIX_EPOCH};

use application::{Preferences, Workspace, WorkspaceLocation, WorkspaceName, Workspaces};
use domain::MeaningModel;
use domain::voice_shortcut::VoiceShortcut;
use infrastructure::JsonPreferences;
use tempfile::TempDir;

const DAMAGED: &str = "{ pas du json";

fn one() -> Workspaces {
    Workspaces::default()
        .added(Workspace {
            name: WorkspaceName::new("Notes").unwrap(),
            location: WorkspaceLocation::new("/Users/moi/Notes").unwrap(),
        })
        .unwrap()
}

fn preferences_in(dir: &TempDir) -> (PathBuf, JsonPreferences) {
    let file = dir.path().join("preferences.json");
    (file.clone(), JsonPreferences::new(file))
}

/// Les fichiers `preferences.json.abime…` du dossier, triés par nom.
fn set_aside(dir: &TempDir) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir.path())
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .filter(|name| name.starts_with("preferences.json.abime"))
        .collect();
    names.sort();
    names
}

fn text_of(dir: &TempDir, name: &str) -> Vec<u8> {
    fs::read(dir.path().join(name)).unwrap()
}

/// Date de dernière modification du fichier : 2026-11-18 11:06:40 UTC.
fn modified_at_known_moment(file: &Path) {
    let moment = UNIX_EPOCH + Duration::from_secs(1_795_000_000);
    fs::File::options()
        .write(true)
        .open(file)
        .unwrap()
        .set_modified(moment)
        .unwrap();
}

#[test]
fn a_damaged_file_is_set_aside_whole_and_the_defaults_are_given() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(&file, DAMAGED).unwrap();
    assert_eq!(preferences.workspaces().unwrap(), Workspaces::default());
    assert_eq!(set_aside(&dir), ["preferences.json.abime"]);
    assert_eq!(text_of(&dir, "preferences.json.abime"), DAMAGED.as_bytes());
    assert!(!file.exists());
}

#[test]
fn reading_again_does_not_pile_up_copies() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(&file, DAMAGED).unwrap();
    preferences.workspaces().unwrap();
    preferences.voice_beeps().unwrap();
    preferences.meaning_model().unwrap();
    assert_eq!(set_aside(&dir), ["preferences.json.abime"]);
}

#[test]
fn the_workspaces_are_saved_after_the_copy_and_the_copy_stays_as_it_was() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(&file, DAMAGED).unwrap();
    preferences.save_workspaces(&one()).unwrap();
    assert_eq!(preferences.workspaces().unwrap(), one());
    assert_eq!(text_of(&dir, "preferences.json.abime"), DAMAGED.as_bytes());
}

#[test]
fn a_second_damaged_file_does_not_overwrite_the_first_copy() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(&file, DAMAGED).unwrap();
    preferences.workspaces().unwrap();
    fs::write(&file, "{ autre texte abîmé").unwrap();
    modified_at_known_moment(&file);
    preferences.workspaces().unwrap();
    assert_eq!(
        set_aside(&dir),
        [
            "preferences.json.abime",
            "preferences.json.abime-2026-11-18-110640"
        ]
    );
    assert_eq!(text_of(&dir, "preferences.json.abime"), DAMAGED.as_bytes());
    assert_eq!(
        text_of(&dir, "preferences.json.abime-2026-11-18-110640"),
        "{ autre texte abîmé".as_bytes()
    );
}

#[test]
fn a_dated_name_already_taken_gets_a_number() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    for text in ["un", "deux", "trois", "quatre"] {
        fs::write(&file, format!("{{ {text}")).unwrap();
        modified_at_known_moment(&file);
        preferences.workspaces().unwrap();
    }
    assert_eq!(
        set_aside(&dir),
        [
            "preferences.json.abime",
            "preferences.json.abime-2026-11-18-110640",
            "preferences.json.abime-2026-11-18-110640-2",
            "preferences.json.abime-2026-11-18-110640-3",
        ]
    );
    assert_eq!(
        text_of(&dir, "preferences.json.abime-2026-11-18-110640-3"),
        b"{ quatre"
    );
}

#[test]
fn a_file_that_is_not_text_is_damaged_too() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(&file, [0xff, 0xfe, 0x00, 0x7b]).unwrap();
    assert_eq!(preferences.workspaces().unwrap(), Workspaces::default());
    assert_eq!(
        text_of(&dir, "preferences.json.abime"),
        [0xff, 0xfe, 0x00, 0x7b]
    );
}

#[test]
fn a_readable_file_is_never_set_aside() {
    let dir = TempDir::new().unwrap();
    let (_file, preferences) = preferences_in(&dir);
    preferences.save_workspaces(&one()).unwrap();
    preferences.workspaces().unwrap();
    assert!(set_aside(&dir).is_empty());
}

#[test]
fn the_version_is_written_at_each_save_and_read_back() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    let version = |file: &Path| -> serde_json::Value {
        let written: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(file).unwrap()).unwrap();
        written["version"].clone()
    };
    preferences.save_workspaces(&one()).unwrap();
    assert_eq!(version(&file), 1);
    preferences.save_voice_beeps(true).unwrap();
    assert_eq!(version(&file), 1);
    preferences.save_meaning_model(MeaningModel::Large).unwrap();
    assert_eq!(version(&file), 1);
    assert_eq!(JsonPreferences::new(file).workspaces().unwrap(), one());
}

#[test]
fn a_file_without_a_version_is_read_as_the_first_and_gets_it_at_the_next_save() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(
        &file,
        r#"{ "workspaces": [{ "name": "Notes", "folder": "/Users/moi/Notes" }], "active": "Notes" }"#,
    )
    .unwrap();
    assert_eq!(preferences.workspaces().unwrap(), one());
    preferences.save_voice_beeps(true).unwrap();
    let written: serde_json::Value =
        serde_json::from_str(&fs::read_to_string(&file).unwrap()).unwrap();
    assert_eq!(written["version"], 1);
    assert_eq!(preferences.workspaces().unwrap(), one());
    assert!(set_aside(&dir).is_empty());
}

#[test]
fn a_file_that_says_version_1_is_read() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    fs::write(&file, r#"{ "version": 1, "voice_beeps": true }"#).unwrap();
    assert!(preferences.voice_beeps().unwrap());
}

#[test]
fn settings_saved_at_the_same_time_are_all_kept() {
    let dir = TempDir::new().unwrap();
    let (_file, preferences) = preferences_in(&dir);
    let preferences = Arc::new(preferences);
    let shortcut: VoiceShortcut = "Ctrl+Maj+E".parse().unwrap();
    let workers: Vec<_> = (0..4)
        .map(|worker| {
            let preferences = Arc::clone(&preferences);
            let shortcut = shortcut.clone();
            std::thread::spawn(move || {
                for turn in 0..40 {
                    match worker {
                        0 => preferences.save_voice_beeps(true).unwrap(),
                        1 => preferences.save_meaning_model(MeaningModel::Large).unwrap(),
                        2 => preferences.save_voice_shortcut(&shortcut).unwrap(),
                        _ => preferences.save_interface_language(Some("de")).unwrap(),
                    }
                    let _ = turn;
                }
            })
        })
        .collect();
    for worker in workers {
        worker.join().unwrap();
    }
    assert!(preferences.voice_beeps().unwrap());
    assert_eq!(preferences.meaning_model().unwrap(), MeaningModel::Large);
    assert_eq!(preferences.voice_shortcut().unwrap(), shortcut);
    assert_eq!(
        preferences.interface_language().unwrap().as_deref(),
        Some("de")
    );
}

/// Joue `work` avec un journal technique qui écrit dans `dir/logs`, et rend tout ce qu'il a écrit.
fn logged(dir: &TempDir, work: impl FnOnce()) -> String {
    let log = infrastructure::TechnicalLog::default();
    log.attach(
        dir.path().join("logs"),
        infrastructure::LogLimits::default(),
    )
    .unwrap();
    let subscriber =
        tracing_subscriber::layer::SubscriberExt::with(tracing_subscriber::registry(), log.layer());
    application::testing::with_subscriber(subscriber, work);
    fs::read_dir(dir.path().join("logs"))
        .unwrap()
        .map(|entry| fs::read_to_string(entry.unwrap().path()).unwrap())
        .collect()
}

#[test]
fn a_file_set_aside_is_remembered_for_the_launch_and_logged_without_its_content() {
    let dir = TempDir::new().unwrap();
    let (file, preferences) = preferences_in(&dir);
    // Du JSON de la mauvaise forme : le message de serde citerait la valeur.
    fs::write(&file, r#"{"workspaces": "CONTENU-SECRET-DE-NOTE"}"#).unwrap();
    assert!(!preferences.was_set_aside());
    let written = logged(&dir, || {
        assert_eq!(preferences.workspaces().unwrap(), Workspaces::default());
    });
    assert!(preferences.was_set_aside());
    assert!(written.contains("read-preferences"), "{written}");
    assert!(written.contains("set-aside"), "{written}");
    assert!(!written.contains("CONTENU-SECRET"), "{written}");
    assert!(!written.contains("preferences.json"), "{written}");
}

#[test]
fn preferences_that_cannot_be_written_are_logged_as_a_failure() {
    use std::os::unix::fs::PermissionsExt;
    let dir = TempDir::new().unwrap();
    let folder = dir.path().join("config");
    fs::create_dir(&folder).unwrap();
    // Un dossier en lecture seule : l'absence du fichier se lit, mais rien ne s'y écrit.
    fs::set_permissions(&folder, fs::Permissions::from_mode(0o500)).unwrap();
    let preferences = JsonPreferences::new(folder.join("p.json"));
    let written = logged(&dir, || {
        preferences.save_workspaces(&one()).unwrap_err();
    });
    fs::set_permissions(&folder, fs::Permissions::from_mode(0o700)).unwrap();
    assert!(written.contains("save-preferences"), "{written}");
    assert!(written.contains("failed"), "{written}");
}

#[test]
fn preferences_that_cannot_be_read_are_logged_as_a_failure() {
    let dir = TempDir::new().unwrap();
    // Le fichier des préférences est un dossier : la lecture échoue, sans être une absence.
    fs::create_dir(dir.path().join("p.json")).unwrap();
    let preferences = JsonPreferences::new(dir.path().join("p.json"));
    let written = logged(&dir, || {
        preferences.workspaces().unwrap_err();
    });
    assert!(written.contains("read-preferences"), "{written}");
    assert!(written.contains("failed"), "{written}");
    assert!(!preferences.was_set_aside());
}
