//! Commandes de la liste des dossiers : le nombre de notes de chaque dossier.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, FolderCountItem};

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
