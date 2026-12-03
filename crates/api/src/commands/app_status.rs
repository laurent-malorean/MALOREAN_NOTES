//! Ce que l'application dit d'elle-même (fiche 0153) : ses avertissements du moment, son
//! journal technique, que l'utilisateur peut ouvrir dans le Finder, et sa version avec le commit
//! Git dont elle est construite (fiche 0164).

use std::path::PathBuf;
use std::sync::Arc;

use tauri::{AppHandle, Runtime, State};
use tauri_plugin_opener::OpenerExt;

use super::{SharedSession, in_background};
use crate::{ApiError, AppBuildItem, AppWarningsItem};

/// Le dossier du journal technique, tel que l'assemblage l'a préparé ; rien si le dossier des
/// données de l'application n'a pas pu recevoir le journal (le journal est alors muet).
#[derive(Debug, Clone, Default)]
pub struct TechnicalLogFolder(pub Option<PathBuf>);

impl TechnicalLogFolder {
    fn path(&self) -> Result<&PathBuf, ApiError> {
        self.0
            .as_ref()
            .ok_or_else(ApiError::technical_log_unavailable)
    }
}

/// Les avertissements du moment : l'index de l'espace de travail ouvert à reconstruire, des
/// préférences illisibles mises de côté.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn app_warnings(session: SharedSession<'_>) -> Result<AppWarningsItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.app_warnings())).await
}

/// La version de l'application et le commit dont elle est construite, fixés à la compilation par
/// l'assemblage.
#[tauri::command]
#[must_use]
pub fn app_build_info(build: State<'_, AppBuildItem>) -> AppBuildItem {
    build.inner().clone()
}

/// Où est le journal technique : le chemin de son dossier, tel que le Finder le montre.
///
/// # Errors
///
/// Le journal n'a pas de dossier : il est muet.
#[tauri::command]
pub fn technical_log_folder(folder: State<'_, TechnicalLogFolder>) -> Result<String, ApiError> {
    Ok(folder.path()?.to_string_lossy().into_owned())
}

/// Ouvre le dossier du journal technique dans le Finder.
///
/// # Errors
///
/// Le journal n'a pas de dossier, ou le Mac n'a pas pu l'ouvrir.
#[tauri::command]
pub fn open_technical_log_folder<R: Runtime>(
    app: AppHandle<R>,
    folder: State<'_, TechnicalLogFolder>,
) -> Result<(), ApiError> {
    app.opener()
        .open_path(folder.path()?.to_string_lossy(), None::<&str>)
        .map_err(|error| ApiError::internal(&error))
}
