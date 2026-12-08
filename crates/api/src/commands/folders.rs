//! Commandes des dossiers : leur liste, leurs compteurs, créer, renommer, déplacer un dossier ou une note.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, FolderCountItem, SavedNote};

/// Le nombre de notes de chaque dossier : les compteurs de la liste des dossiers.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn count_notes_by_folder(
    session: SharedSession<'_>,
) -> Result<Vec<FolderCountItem>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.count_notes_by_folder()).await
}

/// Les chemins de tous les dossiers, dans l'ordre de l'arbre.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn list_folders(session: SharedSession<'_>) -> Result<Vec<String>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.list_folders()).await
}

/// Crée un dossier dans un autre (`""` pour la racine) ; rend son chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn create_folder(
    session: SharedSession<'_>,
    parent: String,
    name: String,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.create_folder(&parent, &name)).await
}

/// Renomme un dossier ; rend son nouveau chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn rename_folder(
    session: SharedSession<'_>,
    path: String,
    name: String,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.rename_folder(&path, &name)).await
}

/// Déplace un dossier dans un autre (`""` pour la racine) ; rend son nouveau chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn move_folder(
    session: SharedSession<'_>,
    path: String,
    into: String,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.move_folder(&path, &into)).await
}

/// Déplace une note dans un dossier (`""` pour la racine) ; rend son nouveau chemin.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir la méthode correspondante de [`Session`].
#[tauri::command]
pub async fn move_note(
    session: SharedSession<'_>,
    path: String,
    into: String,
) -> Result<SavedNote, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.move_note(&path, &into)).await
}
