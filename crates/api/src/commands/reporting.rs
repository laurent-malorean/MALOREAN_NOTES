//! Commandes du reporting de la semaine de l'espace de travail ouvert : ses réglages, et l'ouverture du reporting de
//! la semaine d'aujourd'hui (créé seulement s'il n'existe pas).

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, ReportingSettingsItem, WeeklyReportingItem};

/// Les réglages des reportings de l'espace de travail ouvert.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::reporting_settings`].
#[tauri::command]
pub async fn reporting_settings(
    session: SharedSession<'_>,
) -> Result<ReportingSettingsItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.reporting_settings()).await
}

/// Choisit les réglages des reportings de l'espace de travail ouvert.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::set_reporting_settings`].
#[tauri::command]
pub async fn set_reporting_settings(
    session: SharedSession<'_>,
    settings: ReportingSettingsItem,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.set_reporting_settings(&settings)).await
}

/// Le reporting de la semaine d'aujourd'hui, créé s'il n'existe pas ; rend son chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::open_weekly_reporting`].
#[tauri::command]
pub async fn open_weekly_reporting(
    session: SharedSession<'_>,
) -> Result<WeeklyReportingItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.open_weekly_reporting(None)).await
}
