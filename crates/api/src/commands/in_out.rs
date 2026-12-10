//! Commandes de l'IN/OUT de l'espace de travail ouvert : ses réglages, ses chiffres d'une période,
//! et l'ajout, la modification et la mise à la corbeille d'un IN ou d'un OUT.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, InOrOutDraftItem, InOutItem, InOutPeriodItem, InOutSettingsItem, SavedNote};

/// Les réglages de l'IN/OUT de l'espace de travail ouvert.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::in_out_settings`].
#[tauri::command]
pub async fn in_out_settings(session: SharedSession<'_>) -> Result<InOutSettingsItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.in_out_settings()).await
}

/// Choisit les réglages de l'IN/OUT de l'espace de travail ouvert.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::set_in_out_settings`].
#[tauri::command]
pub async fn set_in_out_settings(
    session: SharedSession<'_>,
    settings: InOutSettingsItem,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.set_in_out_settings(settings)).await
}

/// L'IN/OUT d'une période.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::read_in_out`].
#[tauri::command]
pub async fn read_in_out(
    session: SharedSession<'_>,
    period: Option<InOutPeriodItem>,
) -> Result<InOutItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.read_in_out(period)).await
}

/// Ajoute un IN ou un OUT.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::add_in_or_out`].
#[tauri::command]
pub async fn add_in_or_out(
    session: SharedSession<'_>,
    draft: InOrOutDraftItem,
) -> Result<SavedNote, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.add_in_or_out(draft)).await
}

/// Modifie un IN ou un OUT.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::change_in_or_out`].
#[tauri::command]
pub async fn change_in_or_out(
    session: SharedSession<'_>,
    path: String,
    draft: InOrOutDraftItem,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.change_in_or_out(&path, draft)).await
}

/// Met un IN ou un OUT à la corbeille ; rend son chemin dans la corbeille.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::delete_in_or_out`].
#[tauri::command]
pub async fn delete_in_or_out(
    session: SharedSession<'_>,
    path: String,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.delete_in_or_out(&path)).await
}
