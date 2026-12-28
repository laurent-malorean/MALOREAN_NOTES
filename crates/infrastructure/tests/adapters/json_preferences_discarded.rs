//! Une préférence isolée illisible vaut sa valeur par défaut ; le journal technique dit laquelle
//! a été écartée, sans jamais citer sa valeur (audit des erreurs ignorées, 09/12).

use std::fs;

use application::Preferences;
use domain::MeaningModel;
use domain::voice_shortcut::VoiceShortcut;
use infrastructure::JsonPreferences;
use tempfile::TempDir;

use crate::logged::logged;

/// Un fichier lisible dont chaque préférence isolée est invalide ; `SECRET` est dans chaque valeur.
const INVALID_VALUES: &str = r#"{
  "version": 1,
  "workspaces": [
    { "name": "Notes", "folder": "/Users/moi/Notes",
      "templates": "../SECRET",
      "favorites": "../SECRET.md",
      "reporting": { "folder": "../SECRET", "week_start": "SECRET", "active_days": ["SECRET"] } },
    { "name": "", "folder": "/Users/moi/SECRET" }
  ],
  "active": "",
  "meaning_model": "SECRET",
  "voice_shortcut": "SECRET"
}"#;

/// Les lignes du journal qui disent qu'une préférence a été écartée.
fn discarded(written: &str) -> Vec<&str> {
    written
        .lines()
        .filter(|line| line.contains("value-discarded"))
        .collect()
}

#[test]
fn each_discarded_preference_is_logged_once_without_its_value() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("preferences.json");
    fs::write(&file, INVALID_VALUES).unwrap();
    let preferences = JsonPreferences::new(file);
    let written = logged(&dir, || {
        assert_eq!(preferences.meaning_model().unwrap(), MeaningModel::DEFAULT);
        assert_eq!(
            preferences.voice_shortcut().unwrap(),
            VoiceShortcut::default()
        );
        let workspaces = preferences.workspaces().unwrap();
        assert_eq!(workspaces.list().len(), 1);
        preferences.workspaces().unwrap();
    });
    assert!(!written.contains("SECRET"), "{written}");
    let lines = discarded(&written);
    for setting in [
        "meaning-model",
        "voice-shortcut",
        "workspace",
        "active-workspace",
        "templates-folder",
        "favorites-note",
        "reporting-folder",
        "reporting-week-start",
        "reporting-active-days",
    ] {
        let named: Vec<_> = lines
            .iter()
            .filter(|line| line.contains(&format!("\"{setting}\"")))
            .collect();
        assert_eq!(named.len(), 1, "{setting} : {written}");
    }
    assert_eq!(lines.len(), 9, "{written}");
    assert!(lines.iter().all(|line| line.contains("read-preferences")));
}

#[test]
fn valid_preferences_log_nothing() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("preferences.json");
    fs::write(
        &file,
        r#"{ "version": 1, "workspaces": [ { "name": "Notes", "folder": "/Users/moi/Notes",
             "templates": "Modèles", "favorites": "favoris.md",
             "reporting": { "folder": "Reportings", "week_start": "sunday", "active_days": ["monday"] } } ],
             "active": "Notes", "meaning_model": "e5-large", "voice_shortcut": "Ctrl+Maj+E" }"#,
    )
    .unwrap();
    let preferences = JsonPreferences::new(file);
    let written = logged(&dir, || {
        preferences.workspaces().unwrap();
        preferences.meaning_model().unwrap();
        preferences.voice_shortcut().unwrap();
    });
    assert!(discarded(&written).is_empty(), "{written}");
}

#[test]
fn active_days_with_one_unknown_day_among_valid_ones_are_discarded() {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("preferences.json");
    fs::write(
        &file,
        r#"{ "version": 1, "workspaces": [ { "name": "Notes", "folder": "/Users/moi/Notes",
             "reporting": { "active_days": ["monday", "SECRET"] } } ], "active": "Notes" }"#,
    )
    .unwrap();
    let preferences = JsonPreferences::new(file);
    let written = logged(&dir, || {
        preferences.workspaces().unwrap();
    });
    let lines = discarded(&written);
    assert_eq!(lines.len(), 1, "{written}");
    assert!(lines[0].contains("\"reporting-active-days\""), "{written}");
    assert!(!written.contains("SECRET"), "{written}");
}
