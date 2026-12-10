//! Tests de contrat des préférences, affichage du panneau des annotations : joués à l'identique sur le faux et sur le
//! vrai fichier, depuis le contrat des préférences.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::MeaningModel;
use domain::annotations::AnnotationsPanel;

use super::preferences_contract::workspace;
use crate::{Preferences, Workspaces};

/// Le panneau des annotations est montré au premier lancement, et le choix est relu sans toucher aux autres préférences.
pub(super) fn annotations_panel_contract<P: Preferences>(fresh: &impl Fn() -> P) {
    the_annotations_panel_is_shown_at_first_launch_and_is_read_back(&fresh());
    the_annotations_panel_survives_the_other_preferences(&fresh());
}

fn the_annotations_panel_is_shown_at_first_launch_and_is_read_back(preferences: &impl Preferences) {
    assert_eq!(
        preferences.annotations_panel().unwrap(),
        AnnotationsPanel::Shown
    );
    preferences
        .save_annotations_panel(AnnotationsPanel::Hidden)
        .unwrap();
    assert_eq!(
        preferences.annotations_panel().unwrap(),
        AnnotationsPanel::Hidden
    );
    preferences
        .save_annotations_panel(AnnotationsPanel::Shown)
        .unwrap();
    assert_eq!(
        preferences.annotations_panel().unwrap(),
        AnnotationsPanel::Shown
    );
}

fn the_annotations_panel_survives_the_other_preferences(preferences: &impl Preferences) {
    let workspaces = Workspaces::default()
        .added(workspace("Notes", "/Users/moi/Notes"))
        .unwrap();
    preferences
        .save_annotations_panel(AnnotationsPanel::Hidden)
        .unwrap();
    preferences.save_workspaces(&workspaces).unwrap();
    preferences.save_meaning_model(MeaningModel::Large).unwrap();
    preferences.save_voice_beeps(true).unwrap();
    preferences.save_interface_language(Some("en")).unwrap();
    assert_eq!(
        preferences.annotations_panel().unwrap(),
        AnnotationsPanel::Hidden
    );
    preferences
        .save_annotations_panel(AnnotationsPanel::Shown)
        .unwrap();
    assert_eq!(preferences.workspaces().unwrap(), workspaces);
    assert_eq!(preferences.meaning_model().unwrap(), MeaningModel::Large);
    assert!(preferences.voice_beeps().unwrap());
    assert_eq!(
        preferences.interface_language().unwrap().as_deref(),
        Some("en")
    );
}
