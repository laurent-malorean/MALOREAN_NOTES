//! La langue de travail de Rust : celle des noms par défaut qu'il écrit dans les fichiers de
//! l'utilisateur (« Sans titre », fiche 0119). L'interface la fixe au démarrage, d'après sa propre langue.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::ApiError;

/// Fixe la langue de travail (`fr`, `en`, `pt-BR`, `it`, `es`, `de`) et rend celle qui est prise : une langue que le
/// catalogue des noms par défaut n'a pas donne le français, la langue de référence.
#[tauri::command]
#[must_use]
pub fn set_working_language(language: String) -> String {
    domain::default_names::set_working_language(&language).to_owned()
}

/// Les noms du journal (le dossier et le modèle de sa note du jour) : celui de la langue de travail d'abord, puis ceux
/// des autres langues du catalogue, qui servent à reconnaître un modèle écrit dans une autre langue.
#[tauri::command]
#[must_use]
pub fn journal_names() -> Vec<String> {
    domain::default_names::journal_names()
        .into_iter()
        .map(str::to_owned)
        .collect()
}

/// La langue de l'interface choisie par l'utilisateur (code du catalogue, ex. `en`) ; `null` : la
/// langue automatique, celle du Mac (fiche 0122).
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::interface_language`].
#[tauri::command]
pub async fn interface_language(session: SharedSession<'_>) -> Result<Option<String>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.interface_language()).await
}

/// Choisit la langue de l'interface ; `null` revient à la langue automatique.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::choose_interface_language`].
#[tauri::command]
pub async fn choose_interface_language(
    session: SharedSession<'_>,
    language: Option<String>,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.choose_interface_language(language.as_deref())).await
}
