//! Tests de contrat des préférences : les réglages de l'Inbox de chaque espace de travail.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::inbox::InboxSettings;

use super::workspace;
use crate::{Preferences, WorkspaceName, Workspaces};

pub(super) fn inbox_settings_are_read_back_and_inactive_at_first(preferences: &impl Preferences) {
    let travail = WorkspaceName::new("Travail").unwrap();
    let workspaces = Workspaces::default()
        .added(workspace("Notes", "/Users/moi/Notes"))
        .unwrap()
        .added(workspace("Travail", "/Users/moi/Travail"))
        .unwrap();
    preferences.save_workspaces(&workspaces).unwrap();
    let read = preferences.workspaces().unwrap();
    assert_eq!(read.inbox_settings(&travail), InboxSettings::default());
    let on = InboxSettings { active: true };
    let chosen = workspaces.choosing_inbox_settings(&travail, on).unwrap();
    preferences.save_workspaces(&chosen).unwrap();
    assert_eq!(preferences.workspaces().unwrap(), chosen);
    let renamed = chosen
        .renamed(&travail, WorkspaceName::new("Pro").unwrap())
        .unwrap();
    preferences.save_workspaces(&renamed).unwrap();
    let pro = WorkspaceName::new("Pro").unwrap();
    assert_eq!(preferences.workspaces().unwrap().inbox_settings(&pro), on);
    let off = InboxSettings::default();
    let back = renamed.choosing_inbox_settings(&pro, off).unwrap();
    preferences.save_workspaces(&back).unwrap();
    assert_eq!(preferences.workspaces().unwrap().inbox_settings(&pro), off);
}
