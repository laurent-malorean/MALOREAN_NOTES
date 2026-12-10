//! Les réglages de l'Inbox d'un espace de travail, tels qu'ils sont écrits dans le fichier des
//! préférences : absents tant qu'ils sont ceux par défaut (pas activée).

use domain::inbox::InboxSettings;
use serde::{Deserialize, Serialize};

/// Les réglages de l'Inbox, écrits seulement quand ils ne sont pas ceux par défaut.
#[derive(Default, Serialize, Deserialize)]
pub(super) struct StoredInbox {
    /// L'Inbox est activée.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    active: bool,
}

impl StoredInbox {
    /// Les réglages lus.
    pub(super) fn settings(&self) -> InboxSettings {
        InboxSettings {
            active: self.active,
        }
    }

    /// Les réglages à écrire ; rien s'ils sont ceux par défaut.
    pub(super) fn of(settings: InboxSettings) -> Option<Self> {
        (settings != InboxSettings::default()).then_some(Self {
            active: settings.active,
        })
    }
}
