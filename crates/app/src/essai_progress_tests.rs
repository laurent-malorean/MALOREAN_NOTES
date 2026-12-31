//! Preuves du suivi des scénarios de l'essai (fiche 0054) : le journal de l'essai, à côté du rapport, et le rapport
//! partiel qu'écrit Rust quand un scénario ne finit pas.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use tauri::Manager as _;

use super::tests::{app_with, essai_with, settings_for};
use super::{Essai, append_line};
use crate::essai_progress::{
    Blocked, SCENARIO_LIMIT, essai_scenario_finished, essai_scenario_started, essai_visibility,
    now, report_blocked, watch,
};

#[test]
fn the_journal_of_the_essai_is_written_beside_the_report() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let report = folder.path().join("rapport.json");
    let app = app_with(essai_with(Some(settings_for(&report))));
    essai_scenario_started(
        app.state(),
        "un".into(),
        "visible".into(),
        true,
        "{}".into(),
    );
    essai_visibility(app.state(), "hidden".into(), false);
    essai_scenario_finished(
        app.state(),
        "un".into(),
        "réussi".into(),
        5,
        "hidden".into(),
        false,
    );
    let journal = fs::read_to_string(folder.path().join("journal-essai.txt"))?;
    let lines: Vec<_> = journal
        .lines()
        .map(|line| line.split_once(" s  ").map(|(_, text)| text))
        .collect();
    assert_eq!(
        lines,
        [
            Some("début  un  (page visible, focus oui)"),
            Some("page   hidden  (focus non)"),
            Some("fin    un : réussi en 5 ms  (page hidden, focus non)")
        ]
    );
    // Le temps écoulé, sur sept caractères : sa valeur dépend de la vitesse de la machine, jamais écrite en dur.
    let elapsed = journal.split_once(" s  ").map(|(time, _)| time);
    assert_eq!(elapsed.map(str::len), Some(7));
    let seconds = elapsed.and_then(|time| time.trim_start().parse::<f64>().ok());
    assert!(
        seconds.is_some_and(|seconds| (0.0..60.0).contains(&seconds)),
        "{journal}"
    );
    Ok(())
}

#[test]
fn without_an_essai_the_journal_writes_nothing() {
    let essai = essai_with(None);
    assert_eq!(essai.journal_path(), None);
    essai.journal("rien");
}

#[test]
fn a_journal_that_cannot_be_written_loses_the_line_only() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let blocker = folder.path().join("fichier");
    fs::write(&blocker, "x")?;
    let essai = essai_with(Some(settings_for(&blocker.join("rapport.json"))));
    essai.journal("perdue");
    assert!(append_line(&blocker.join("journal-essai.txt"), "x").is_err());
    Ok(())
}

#[test]
fn the_report_path_is_the_one_the_launch_gave() {
    let essai = essai_with(Some(settings_for(Path::new("/r.json"))));
    assert_eq!(essai.report_path(), Some(PathBuf::from("/r.json")));
    assert_eq!(essai_with(None).report_path(), None);
}

#[test]
fn the_scenario_commands_follow_the_scenario_in_progress() {
    let app = app_with(essai_with(None));
    essai_scenario_started(
        app.state(),
        "un".into(),
        "visible".into(),
        true,
        "{}".into(),
    );
    essai_visibility(app.state(), "hidden".into(), false);
    let later = now() + std::time::Duration::from_secs(1_000);
    let limit = std::time::Duration::from_secs(1);
    essai_scenario_finished(
        app.state(),
        "un".into(),
        "réussi".into(),
        5,
        "visible".into(),
        true,
    );
    assert_eq!(app.state::<Essai>().progress.overdue(later, limit), None);
    essai_scenario_started(
        app.state(),
        "deux".into(),
        "hidden".into(),
        false,
        "{\"p\":2}".into(),
    );
    let blocked = app.state::<Essai>().progress.overdue(later, limit);
    assert_eq!(
        blocked.map(|b| (b.name, b.partial)),
        Some(("deux".into(), "{\"p\":2}".into()))
    );
}

#[test]
fn a_blocked_scenario_makes_rust_write_the_partial_report() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let report = folder.path().join("rapport.json");
    let app = app_with(essai_with(Some(settings_for(&report))));
    let long_ago = now().checked_sub(SCENARIO_LIMIT * 2).unwrap_or_else(now);
    app.state::<Essai>()
        .progress
        .start("PDF".into(), "{\"bloqué\":\"PDF\"}".into(), long_ago);
    watch(app.handle());
    application::testing::waiting::wait_until("le rapport partiel", || report.exists());
    assert_eq!(fs::read_to_string(&report)?, "{\"bloqué\":\"PDF\"}");
    Ok(())
}

#[test]
fn without_an_essai_nothing_is_watched() {
    let app = app_with(essai_with(None));
    watch(app.handle());
    assert_eq!(app.state::<Essai>().report_path(), None);
}

#[test]
fn the_partial_report_is_written_where_the_launch_said() -> io::Result<()> {
    let folder = tempfile::tempdir()?;
    let report = folder.path().join("rapport.json");
    let blocked = Blocked {
        name: "PDF".into(),
        partial: "{\"bloqué\":\"PDF\"}".into(),
    };
    assert!(report_blocked(&report, &blocked));
    assert_eq!(fs::read_to_string(&report)?, "{\"bloqué\":\"PDF\"}");
    let blocker = folder.path().join("fichier");
    fs::write(&blocker, "x")?;
    assert!(!report_blocked(&blocker.join("rapport.json"), &blocked));
    Ok(())
}
