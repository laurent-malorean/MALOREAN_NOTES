//! Ce que l'application dit d'elle-même (fiche 0153) : ses avertissements du moment, son
//! journal technique, que l'utilisateur peut ouvrir dans le Finder, et sa version avec le commit
//! Git dont elle est construite (fiche 0165).

use std::path::PathBuf;
use std::sync::Arc;

use tauri::{AppHandle, Manager, Runtime, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

use super::{SharedSession, in_background};
use crate::{ApiError, AppBuildItem, AppWarningsItem, ComponentHealthItem};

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

/// Ce qui ouvre un dossier dans le Finder : l'assemblage y met le plugin d'ouverture du Mac
/// ([`FinderOpening::of_the_mac`]), les tests un double qui note le chemin demandé (le plugin
/// ouvrirait vraiment une fenêtre du Finder). Le chemin est celui que le Finder montre.
#[derive(Clone)]
pub struct FinderOpening(Arc<OpenFolder>);

/// Ce qu'exécute l'ouvreur : le chemin à ouvrir, ou la raison de l'échec.
type OpenFolder = dyn Fn(&str) -> Result<(), String> + Send + Sync;

impl std::fmt::Debug for FinderOpening {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("FinderOpening")
    }
}

impl FinderOpening {
    /// Un ouvreur qui exécute `open` ; son erreur est le texte de la raison de l'échec.
    pub fn new(open: impl Fn(&str) -> Result<(), String> + Send + Sync + 'static) -> Self {
        Self(Arc::new(open))
    }

    /// L'ouvreur du vrai Mac : le plugin d'ouverture de l'application.
    #[must_use]
    pub fn of_the_mac<R: Runtime>(app: AppHandle<R>) -> Self {
        Self::new(move |path| {
            app.opener()
                .open_path(path, None::<&str>)
                .map_err(|error| error.to_string())
        })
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
pub fn open_technical_log_folder(
    folder: State<'_, TechnicalLogFolder>,
    opening: State<'_, FinderOpening>,
) -> Result<(), ApiError> {
    (opening.0)(&folder.path()?.to_string_lossy()).map_err(|reason| ApiError::internal(&reason))
}

/// L'état de chaque composant de l'application, vérifié maintenant (fiche 0169) : à la demande de
/// l'utilisateur seulement, rien ne tourne en arrière-plan, rien n'est écrit.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn components_health(
    session: SharedSession<'_>,
) -> Result<Vec<ComponentHealthItem>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.components_health())).await
}

/// Le texte du diagnostic local (fiche 0169), que l'interface montre avant tout enregistrement :
/// version, commit, état des composants, réglages non sensibles, extraits expurgés du journal.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn build_diagnostic(
    session: SharedSession<'_>,
    build: State<'_, AppBuildItem>,
) -> Result<String, ApiError> {
    let session = Arc::clone(&session);
    let build = build.inner().clone();
    in_background(move || Ok(session.diagnostic(&build))).await
}

/// Ouvre la fenêtre d'enregistrement du Mac (dans le dossier Documents, sous le nom proposé), puis
/// y écrit `text`, le diagnostic que l'utilisateur vient de lire ; rien n'est écrit s'il annule.
/// Rend l'emplacement écrit. Rien n'est envoyé par le réseau.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::save_diagnostic`].
#[tauri::command]
pub async fn save_diagnostic<R: Runtime>(
    app: AppHandle<R>,
    session: SharedSession<'_>,
    text: String,
) -> Result<Option<String>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        let dialog = app
            .dialog()
            .file()
            .set_file_name(session.diagnostic_file_name())
            .add_filter("txt", &["txt"]);
        let dialog = match app.path().document_dir() {
            Ok(folder) => dialog.set_directory(folder),
            Err(_) => dialog,
        };
        let chosen = dialog
            .blocking_save_file()
            .map(|file| file.into_path().map_err(|e| ApiError::internal(&e)))
            .transpose()?;
        session.save_diagnostic(chosen.as_deref(), &text)
    })
    .await
}
