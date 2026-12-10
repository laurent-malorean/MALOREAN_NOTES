//! Tests de contrat des préférences : les réglages de l'IN/OUT de chaque espace de travail.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::in_out::{InOutSettings, Weight, Weights};

use super::workspace;
use crate::{Preferences, WorkspaceName, Workspaces};

pub(super) fn in_out_settings_are_read_back_and_inactive_at_first(preferences: &impl Preferences) {
    let travail = WorkspaceName::new("Travail").unwrap();
    let workspaces = Workspaces::default()
        .added(workspace("Notes", "/Users/moi/Notes"))
        .unwrap()
        .added(workspace("Travail", "/Users/moi/Travail"))
        .unwrap();
    preferences.save_workspaces(&workspaces).unwrap();
    let read = preferences.workspaces().unwrap();
    assert_eq!(read.in_out_settings(&travail), InOutSettings::default());
    let settings = InOutSettings {
        active: true,
        weights: Weights {
            small: Weight::new(2).unwrap(),
            medium: Weight::new(5).unwrap(),
            large: Weight::new(100).unwrap(),
        },
    };
    let chosen = workspaces
        .choosing_in_out_settings(&travail, settings)
        .unwrap();
    preferences.save_workspaces(&chosen).unwrap();
    assert_eq!(preferences.workspaces().unwrap(), chosen);
    let renamed = chosen
        .renamed(&travail, WorkspaceName::new("Pro").unwrap())
        .unwrap();
    preferences.save_workspaces(&renamed).unwrap();
    let pro = WorkspaceName::new("Pro").unwrap();
    assert_eq!(
        preferences.workspaces().unwrap().in_out_settings(&pro),
        settings
    );
    let off = InOutSettings {
        active: false,
        ..settings
    };
    let back = renamed.choosing_in_out_settings(&pro, off).unwrap();
    preferences.save_workspaces(&back).unwrap();
    assert_eq!(preferences.workspaces().unwrap().in_out_settings(&pro), off);
}
