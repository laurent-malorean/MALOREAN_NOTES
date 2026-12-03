//! Commandes des étiquettes : celles de l'espace de travail, et le champ d'étiquettes d'un contenu (lire, changer).

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, TagItem};

/// Les étiquettes du contenu `path`, lues dans son fichier.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn note_tags(session: SharedSession<'_>, path: String) -> Result<Vec<String>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.note_tags(&path)).await
}

/// Donne ces étiquettes au contenu `path` ; rend celles qui sont écrites.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn change_note_tags(
    session: SharedSession<'_>,
    path: String,
    tags: Vec<String>,
) -> Result<Vec<String>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.change_note_tags(&path, &tags)).await
}

/// Chaque étiquette de l'espace de travail et son nombre de notes.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn list_tags(session: SharedSession<'_>) -> Result<Vec<TagItem>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.list_tags()).await
}
