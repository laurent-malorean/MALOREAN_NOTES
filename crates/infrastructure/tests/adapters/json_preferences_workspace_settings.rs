//! Les réglages de l'IN/OUT et de l'Inbox de chaque espace de travail, gardés dans les préférences :
//! écrits seulement là où ils diffèrent de la valeur par défaut.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use application::{Preferences, WorkspaceName};
use infrastructure::JsonPreferences;
use tempfile::TempDir;

/// Les préférences écrites dans un fichier qui contient `text`.
fn written(text: &str) -> (TempDir, JsonPreferences) {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("preferences.json");
    std::fs::write(&file, text).unwrap();
    (dir, JsonPreferences::new(file))
}

#[test]
fn the_in_out_settings_are_written_only_where_they_differ_and_an_unreadable_weight_is_the_default()
{
    use domain::in_out::{InOutSettings, Weight, Weights};
    let (dir, preferences) = written(
        r#"{ "workspaces": [
            { "name": "Notes", "folder": "/Users/moi/Notes",
              "in_out": { "active": true, "small": 0, "medium": 7, "large": 101 } }
        ] }"#,
    );
    let name = WorkspaceName::new("Notes").unwrap();
    let workspaces = preferences.workspaces().unwrap();
    let read = workspaces.in_out_settings(&name);
    assert_eq!(
        read,
        InOutSettings {
            active: true,
            weights: Weights {
                medium: Weight::new(7).unwrap(),
                ..Weights::default()
            },
        }
    );
    preferences.save_workspaces(&workspaces).unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(text.contains(r#""medium": 7"#), "{text}");
    assert!(!text.contains("small") && !text.contains("large"), "{text}");
    let off = workspaces
        .choosing_in_out_settings(&name, InOutSettings::default())
        .unwrap();
    preferences.save_workspaces(&off).unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(!text.contains("in_out"), "{text}");
}

#[test]
fn the_inbox_settings_are_written_only_while_the_inbox_is_activated() {
    use domain::inbox::InboxSettings;
    let (dir, preferences) = written(
        r#"{ "workspaces": [
            { "name": "Notes", "folder": "/Users/moi/Notes", "inbox": { "active": true } }
        ] }"#,
    );
    let name = WorkspaceName::new("Notes").unwrap();
    let workspaces = preferences.workspaces().unwrap();
    assert_eq!(
        workspaces.inbox_settings(&name),
        InboxSettings { active: true }
    );
    preferences.save_workspaces(&workspaces).unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(text.contains(r#""inbox": {"#), "{text}");
    let off = workspaces
        .choosing_inbox_settings(&name, InboxSettings::default())
        .unwrap();
    preferences.save_workspaces(&off).unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(!text.contains("inbox"), "{text}");
}
