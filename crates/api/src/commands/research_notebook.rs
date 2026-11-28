//! Commandes des cahiers de recherche (fiche 0041).

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, EntryItem, SavedNote};

/// Crée dans `folder` un cahier de recherche titré `title`.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::create_research_notebook`].
#[tauri::command]
pub async fn create_research_notebook(
    session: SharedSession<'_>,
    folder: String,
    title: String,
) -> Result<SavedNote, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.create_research_notebook(&folder, &title)).await
}

/// Ajoute une entrée à la fin du cahier.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::add_entry`].
#[tauri::command]
pub async fn add_entry(
    session: SharedSession<'_>,
    path: String,
    text: String,
) -> Result<EntryItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.add_entry(&path, &text)).await
}

/// Les entrées du cahier, de la plus ancienne à la plus récente.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::list_entries`].
#[tauri::command]
pub async fn list_entries(
    session: SharedSession<'_>,
    path: String,
) -> Result<Vec<EntryItem>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.list_entries(&path)).await
}

/// Les entrées que Rust reconnaît dans le texte d'un cahier, avec leur numéro d'entrée.
///
/// Le texte est celui que montre l'écran, pas celui du disque : le numéro vu est celui de
/// [`list_entries`].
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : seulement si le travail en arrière-plan échoue.
#[tauri::command]
pub async fn entries_in_text(
    session: SharedSession<'_>,
    text: String,
) -> Result<Vec<EntryItem>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.entries_in_text(&text))).await
}
