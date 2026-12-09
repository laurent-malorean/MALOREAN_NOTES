//! Les préférences isolées d'un fichier lisible qui ne se lisent pas : chacune vaut sa valeur par
//! défaut, et le journal technique dit laquelle a été écartée, jamais sa valeur.

use application::WorkspaceName;
use domain::reporting::{ActiveDays, Weekday};
use domain::voice_shortcut::VoiceShortcut;
use domain::{Folder, MeaningModel, NotePath};

use super::{Stored, StoredReporting, workspace};

impl Stored {
    /// Les préférences isolées du fichier qui ne se lisent pas, et valent donc leur valeur par
    /// défaut : le nom de chacune, jamais sa valeur.
    pub(super) fn discarded(&self) -> Vec<&'static str> {
        let mut discarded = Vec::new();
        let mut note = |invalid: bool, setting: &'static str| {
            if invalid && !discarded.contains(&setting) {
                discarded.push(setting);
            }
        };
        let meaning_model = self.meaning_model.as_deref();
        note(
            meaning_model.is_some_and(|name| MeaningModel::from_name(name).is_none()),
            "meaning-model",
        );
        let voice_shortcut = self.voice_shortcut.as_deref();
        note(
            voice_shortcut.is_some_and(|written| written.parse::<VoiceShortcut>().is_err()),
            "voice-shortcut",
        );
        let active = self.active.as_deref();
        note(
            active.is_some_and(|name| WorkspaceName::new(name).is_err()),
            "active-workspace",
        );
        for stored in &self.workspaces {
            note(
                workspace(&stored.name, stored.folder.clone()).is_none(),
                "workspace",
            );
            let templates = stored.templates.as_deref();
            note(
                templates.is_some_and(|folder| Folder::parse(folder).is_err()),
                "templates-folder",
            );
            let favorites = stored.favorites.as_deref();
            note(
                favorites.is_some_and(|note| NotePath::parse(note).is_err()),
                "favorites-note",
            );
            if let Some(reporting) = &stored.reporting {
                for setting in reporting.discarded() {
                    note(true, setting);
                }
            }
        }
        discarded
    }
}

impl StoredReporting {
    /// Les parties écrites qui ne se lisent pas, par leur nom.
    pub(super) fn discarded(&self) -> Vec<&'static str> {
        let folder = self.folder.as_deref();
        let week_start = self.week_start.as_deref();
        let active_days = self.active_days.as_ref().is_some_and(|keys| {
            let days: Vec<Weekday> = keys
                .iter()
                .filter_map(|key| Weekday::from_key(key))
                .collect();
            days.len() != keys.len() || ActiveDays::from_days(&days).is_none()
        });
        [
            (
                folder.is_some_and(|folder| Folder::parse(folder).is_err()),
                "reporting-folder",
            ),
            (
                week_start.is_some_and(|key| Weekday::from_key(key).is_none()),
                "reporting-week-start",
            ),
            (active_days, "reporting-active-days"),
        ]
        .into_iter()
        .filter_map(|(invalid, setting)| invalid.then_some(setting))
        .collect()
    }
}
