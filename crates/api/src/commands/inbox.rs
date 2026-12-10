//! Commandes de l'Inbox de l'espace de travail ouvert : ses réglages, ses éléments, et l'ajout, la
//! lecture, la modification, la mise à la corbeille et le collage d'un élément.

use std::sync::Arc;

use application::use_cases::AttachmentSource;
use base64::Engine;

use super::{SharedSession, in_background};
use crate::{ApiError, InboxItemItem, InboxSettingsItem, InboxViewItem, SavedNote};

/// Les réglages de l'Inbox de l'espace de travail ouvert.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::inbox_settings`].
#[tauri::command]
pub async fn inbox_settings(session: SharedSession<'_>) -> Result<InboxSettingsItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.inbox_settings()).await
}

/// Choisit les réglages de l'Inbox de l'espace de travail ouvert.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::set_inbox_settings`].
#[tauri::command]
pub async fn set_inbox_settings(
    session: SharedSession<'_>,
    settings: InboxSettingsItem,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.set_inbox_settings(settings)).await
}

/// L'Inbox : ses éléments par semaine, leur nombre, les illisibles.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::read_inbox`].
#[tauri::command]
pub async fn read_inbox(session: SharedSession<'_>) -> Result<InboxViewItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.read_inbox()).await
}

/// Le nombre d'éléments de l'Inbox.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::count_inbox`].
#[tauri::command]
pub async fn count_inbox(session: SharedSession<'_>) -> Result<u32, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.count_inbox()).await
}

/// Un élément de l'Inbox, pour l'ouvrir en grand.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::read_inbox_item`].
#[tauri::command]
pub async fn read_inbox_item(
    session: SharedSession<'_>,
    path: String,
) -> Result<InboxItemItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.read_inbox_item(&path)).await
}

/// Ajoute un texte écrit (`pasted` faux) ou collé à l'Inbox.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::add_text_to_inbox`].
#[tauri::command]
pub async fn add_text_to_inbox(
    session: SharedSession<'_>,
    text: String,
    pasted: bool,
) -> Result<SavedNote, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.add_text_to_inbox(&text, pasted)).await
}

/// Ajoute un fichier collé ou glissé à l'Inbox. Le contenu arrive en base64, comme celui d'une
/// pièce jointe (`attach_file`) ; `file_name` est le nom d'un fichier glissé, `media_type` le type
/// d'un contenu collé, donné quand il n'y a pas de nom.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::add_file_to_inbox`]. S'y
/// ajoutent un contenu vide ou qui n'est pas du base64 valide, et ni nom ni type.
#[tauri::command]
pub async fn add_file_to_inbox(
    session: SharedSession<'_>,
    file_name: Option<String>,
    media_type: Option<String>,
    content: String,
) -> Result<SavedNote, ApiError> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(content)
        .ok()
        .filter(|bytes| !bytes.is_empty())
        .ok_or_else(ApiError::incomplete_attachment)?;
    let session = Arc::clone(&session);
    in_background(move || {
        let source = match (&file_name, &media_type) {
            (Some(file_name), _) => AttachmentSource::Dropped { file_name },
            (None, Some(media_type)) => AttachmentSource::Pasted { media_type },
            (None, None) => return Err(ApiError::incomplete_attachment()),
        };
        session.add_file_to_inbox(source, &bytes)
    })
    .await
}

/// Change le texte d'un élément texte.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::change_inbox_text`].
#[tauri::command]
pub async fn change_inbox_text(
    session: SharedSession<'_>,
    path: String,
    text: String,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.change_inbox_text(&path, &text)).await
}

/// Met un élément à la corbeille ; rend son chemin dans la corbeille.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::delete_inbox_item`].
#[tauri::command]
pub async fn delete_inbox_item(
    session: SharedSession<'_>,
    path: String,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.delete_inbox_item(&path)).await
}

/// Colle un élément dans la note `into` ; rend le Markdown à insérer, et l'élément quitte l'Inbox.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::paste_inbox_item`].
#[tauri::command]
pub async fn paste_inbox_item(
    session: SharedSession<'_>,
    path: String,
    into: String,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.paste_inbox_item(&path, &into)).await
}
