//! Le reporting de la semaine, tel que l'interface le reçoit : ses réglages et le fichier d'une semaine.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Les réglages des reportings de l'espace de travail ouvert.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReportingSettingsItem {
    /// Le dossier des reportings, depuis la racine de l'espace (`agenda52`) ; vide pour la racine.
    pub folder: String,
    /// Le premier jour de la semaine : `monday`, `tuesday`… `sunday`.
    pub week_start: String,
    /// Les jours actifs, du lundi au dimanche : `monday`… `sunday` ; au moins un.
    pub active_days: Vec<String>,
}

/// Le reporting d'une semaine.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WeeklyReportingItem {
    /// Le chemin du fichier, depuis la racine de l'espace de travail.
    pub path: String,
    /// L'année de la semaine : celle de son quatrième jour.
    pub year: i32,
    /// Le numéro de la semaine dans son année.
    pub number: u32,
    /// Le premier jour de la semaine, `AAAA-MM-JJ`.
    pub first_day: String,
    /// Le dernier jour de la semaine, `AAAA-MM-JJ`.
    pub last_day: String,
    /// Vrai si le fichier vient d'être créé, faux s'il existait déjà.
    pub created: bool,
}
