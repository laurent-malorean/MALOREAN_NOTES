//! Les réglages des reportings d'un espace de travail, tels qu'ils sont écrits dans le fichier des
//! préférences : chaque partie absente tant qu'elle est celle par défaut.

use domain::Folder;
use domain::reporting::{ActiveDays, ReportingSettings, Weekday};
use serde::{Deserialize, Serialize};

/// Les réglages des reportings d'un espace de travail, tels qu'ils sont écrits : chaque partie
/// manque tant qu'elle est celle par défaut.
#[derive(Default, Serialize, Deserialize)]
pub(super) struct StoredReporting {
    /// Le dossier des reportings.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(super) folder: Option<String>,
    /// Le premier jour de la semaine : `monday`… `sunday`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(super) week_start: Option<String>,
    /// Les jours actifs : `monday`… `sunday`, du lundi au dimanche.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(super) active_days: Option<Vec<String>>,
}

impl StoredReporting {
    /// Les réglages lus : ce qui manque ou ne se lit pas vaut sa valeur par défaut.
    pub(super) fn settings(&self) -> ReportingSettings {
        let default = ReportingSettings::default();
        ReportingSettings {
            folder: self
                .folder
                .as_deref()
                .and_then(|folder| Folder::parse(folder).ok())
                .unwrap_or(default.folder),
            week_start: self
                .week_start
                .as_deref()
                .and_then(Weekday::from_key)
                .unwrap_or(default.week_start),
            active_days: self
                .active_days
                .as_ref()
                .and_then(|keys| {
                    let days: Vec<Weekday> = keys
                        .iter()
                        .filter_map(|key| Weekday::from_key(key))
                        .collect();
                    ActiveDays::from_days(&days)
                })
                .unwrap_or(default.active_days),
        }
    }

    /// Les réglages à écrire ; rien s'ils sont ceux par défaut.
    pub(super) fn of(settings: &ReportingSettings) -> Option<Self> {
        let default = ReportingSettings::default();
        let stored = Self {
            folder: (settings.folder != default.folder).then(|| settings.folder.to_path()),
            week_start: (settings.week_start != default.week_start)
                .then(|| settings.week_start.key().to_owned()),
            active_days: (settings.active_days != default.active_days).then(|| {
                settings
                    .active_days
                    .days()
                    .into_iter()
                    .map(|day| day.key().to_owned())
                    .collect()
            }),
        };
        (settings != &default).then_some(stored)
    }
}
