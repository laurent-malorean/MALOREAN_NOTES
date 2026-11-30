//! Les réglages du reporting de la semaine d'un espace de travail, gardés avec les préférences.

use std::sync::Arc;

use domain::Folder;
use domain::reporting::{ActiveDays, ReportingSettings, Weekday};

use super::ManageWorkspaces;
use crate::testing::{FakeOpener, FakePreferences, InMemoryNoteStore};
use crate::{AppError, Preferences, WorkspaceLocation, WorkspaceName};

fn name(text: &str) -> WorkspaceName {
    WorkspaceName::new(text).unwrap()
}

/// « Notes » puis « Travail », ouvert en dernier.
fn two() -> (FakeOpener, FakePreferences) {
    let (opener, preferences) = (
        FakeOpener::new(Arc::new(InMemoryNoteStore::default())),
        FakePreferences::default(),
    );
    let manage = ManageWorkspaces::new(&opener, &preferences);
    for (workspace, folder) in [("Notes", "/notes"), ("Travail", "/travail")] {
        manage
            .add(name(workspace), WorkspaceLocation::new(folder).unwrap())
            .unwrap();
    }
    (opener, preferences)
}

#[test]
fn reporting_settings_are_the_default_ones_until_chosen_and_belong_to_one_workspace() {
    let (opener, preferences) = two();
    let manage = ManageWorkspaces::new(&opener, &preferences);
    assert_eq!(
        manage.reporting_settings(&name("notes")).unwrap(),
        ReportingSettings::default()
    );
    let settings = ReportingSettings {
        folder: Folder::parse("Suivi").unwrap(),
        week_start: Weekday::Sunday,
        active_days: ActiveDays::from_days(&[Weekday::Monday]).unwrap(),
    };
    manage
        .choose_reporting_settings(&name("NOTES"), settings.clone())
        .unwrap();
    assert_eq!(manage.reporting_settings(&name("Notes")).unwrap(), settings);
    assert_eq!(
        manage.reporting_settings(&name("Travail")).unwrap(),
        ReportingSettings::default()
    );
    let open = preferences.workspaces().unwrap();
    assert_eq!(open.active().map(|w| w.name.as_str()), Some("Travail"));
}

#[test]
fn the_reporting_settings_of_an_unknown_workspace_are_refused() {
    let (opener, preferences) = two();
    let manage = ManageWorkspaces::new(&opener, &preferences);
    let unknown = AppError::WorkspaceNotFound("Perso".into());
    assert_eq!(
        manage.reporting_settings(&name("Perso")),
        Err(unknown.clone())
    );
    assert_eq!(
        manage.choose_reporting_settings(&name("Perso"), ReportingSettings::default()),
        Err(unknown)
    );
}
