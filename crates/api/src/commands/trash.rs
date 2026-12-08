//! Commandes de la corbeille : mettre une note ou un dossier à la corbeille, la lire, remettre, la vider.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, NoteTrashed, SavedNote, TrashInfo};

/// Place une note dans la corbeille ; rend son chemin dans la corbeille et les chemins d'origine
/// des fichiers effectivement partis.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn trash_note(session: SharedSession<'_>, path: String) -> Result<NoteTrashed, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.trash_note(&path)).await
}

/// Place un dossier, avec tout ce qu'il contient, dans la corbeille.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn trash_folder(session: SharedSession<'_>, path: String) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.trash_folder(&path)).await
}

/// Ce que contient la corbeille.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn list_trash(session: SharedSession<'_>) -> Result<TrashInfo, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.list_trash()).await
}

/// Remet une note de la corbeille à sa place ; rend son chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn restore_note(session: SharedSession<'_>, path: String) -> Result<SavedNote, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.restore_note(&path)).await
}

/// Remet un dossier de la corbeille à sa place ; rend son chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn restore_folder(session: SharedSession<'_>, path: String) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.restore_folder(&path)).await
}

/// Supprime définitivement tout ce que contient la corbeille.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn empty_trash(session: SharedSession<'_>) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.empty_trash()).await
}
