//! Les réglages de l'IN/OUT d'un espace de travail, tels qu'ils sont écrits dans le fichier des
//! préférences : absents tant qu'ils sont ceux par défaut ; une partie illisible vaut sa valeur par
//! défaut.

use domain::in_out::{InOutSettings, Weight, Weights};
use serde::{Deserialize, Serialize};

/// Les réglages de l'IN/OUT, chaque partie absente tant qu'elle est celle par défaut.
#[derive(Default, Serialize, Deserialize)]
pub(super) struct StoredInOut {
    /// L'IN/OUT est activé.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    active: bool,
    /// Le poids de SMALL.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    small: Option<u32>,
    /// Le poids de MEDIUM.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    medium: Option<u32>,
    /// Le poids de LARGE.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    large: Option<u32>,
}

/// Le poids écrit, s'il est lisible ; sinon celui par défaut.
fn weight(written: Option<u32>, default: Weight) -> Weight {
    written
        .and_then(|points| Weight::new(points).ok())
        .unwrap_or(default)
}

/// Le poids à écrire ; rien s'il est celui par défaut.
fn written(weight: Weight, default: Weight) -> Option<u32> {
    (weight != default).then(|| weight.points())
}

impl StoredInOut {
    /// Les réglages lus.
    pub(super) fn settings(&self) -> InOutSettings {
        let default = Weights::default();
        InOutSettings {
            active: self.active,
            weights: Weights {
                small: weight(self.small, default.small),
                medium: weight(self.medium, default.medium),
                large: weight(self.large, default.large),
            },
        }
    }

    /// Les réglages à écrire ; rien s'ils sont ceux par défaut.
    pub(super) fn of(settings: InOutSettings) -> Option<Self> {
        let default = Weights::default();
        let weights = settings.weights;
        (settings != InOutSettings::default()).then(|| Self {
            active: settings.active,
            small: written(weights.small, default.small),
            medium: written(weights.medium, default.medium),
            large: written(weights.large, default.large),
        })
    }
}
