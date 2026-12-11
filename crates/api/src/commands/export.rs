//! Commandes de l'export d'une note : le fichier choisi, puis le Markdown ou le PDF écrit ; et
//! la fenêtre d'impression du Mac, sur le même rendu ; la copie mise en forme dans le presse-papiers.

#[cfg(target_os = "macos")]
use std::ffi::c_void;
use std::sync::Arc;

use base64::Engine;
use domain::export::ExportFormat;
use tauri::{AppHandle, Manager, Runtime, Webview};
use tauri_plugin_dialog::DialogExt;

use super::{SharedSession, in_background};
#[cfg(not(target_os = "macos"))]
use crate::pdf::on_page;
use crate::{ApiError, ExportFile, ExportFormatItem};

/// Ouvre la fenêtre d'enregistrement du Mac, le nom tiré du titre de la note, dans `folder`
/// (le dossier du dernier export) ou à défaut dans le dossier Documents ; rien si l'utilisateur
/// annule. Si `near` donne une note, la fenêtre s'ouvre d'abord dans le dossier de cette note
/// (l'image d'une carte mentale va à côté de la carte).
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::chosen_export`].
#[tauri::command]
pub async fn choose_export_file<R: Runtime>(
    app: AppHandle<R>,
    session: SharedSession<'_>,
    title: String,
    format: ExportFormatItem,
    folder: Option<String>,
    near: Option<String>,
) -> Result<Option<ExportFile>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        let extension = ExportFormat::from(format).extension();
        // Où s'ouvre la fenêtre et le nom proposé : la règle est dans la session, testée ; ici
        // seulement l'appel de la fenêtre du Mac, que le simulateur de Tauri n'a pas.
        let proposal = session.export_proposal(
            &title,
            format,
            folder,
            near.as_deref(),
            app.path().document_dir().ok(),
        )?;
        let dialog = app
            .dialog()
            .file()
            .set_file_name(proposal.file_name)
            .add_filter(extension, &[extension]);
        let dialog = match proposal.folder {
            Some(folder) => dialog.set_directory(folder),
            None => dialog,
        };
        let chosen = dialog
            .blocking_save_file()
            .map(|file| file.into_path().map_err(|e| ApiError::internal(&e)))
            .transpose()?;
        session.chosen_export(chosen.as_deref())
    })
    .await
}

/// Écrit la note `path` en Markdown au fichier `destination`, ses pièces jointes copiées à côté.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::export_markdown`].
#[tauri::command]
pub async fn export_markdown(
    session: SharedSession<'_>,
    path: String,
    destination: String,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.export_markdown(&path, &destination)).await
}

/// Écrit l'image PNG d'une carte mentale au fichier `destination`. L'image arrive en base64
/// dans les arguments JSON, comme tout autre argument : un corps brut n'est pas fiable, car
/// Tauri le transforme en liste JSON quand le protocole `ipc://` de la fenêtre échoue (repli
/// `postMessage`), et WebKit peut en tronquer un gros.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::export_image`]. S'y ajoute
/// une image vide ou qui n'est pas du base64 valide (reçue en partie).
#[tauri::command]
pub async fn export_image(
    session: SharedSession<'_>,
    destination: String,
    png: String,
) -> Result<(), ApiError> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(png)
        .ok()
        .filter(|bytes| !bytes.is_empty())
        .ok_or_else(ApiError::incomplete_export_image)?;
    let session = Arc::clone(&session);
    in_background(move || session.export_image(&destination, &bytes)).await
}

/// Imprime l'interface dans le fichier PDF `destination` : seule sa feuille d'impression, où
/// l'interface a posé le rendu HTML de la note, paraît sur le papier. WebKit écrit le fichier
/// peu après la réponse.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : emplacement invalide ou que l'utilisateur n'a pas
/// choisi, impression impossible.
#[tauri::command]
pub async fn export_pdf<R: Runtime>(
    webview: Webview<R>,
    session: SharedSession<'_>,
    destination: String,
) -> Result<(), ApiError> {
    let destination = session.chosen_destination(&destination)?;
    on_page(webview, move |page, window| {
        crate::pdf::print_to_pdf(page, window, destination.location())
    })
    .await?
    .map_err(|reason| ApiError::pdf_failed(&reason))
}

/// Ouvre la fenêtre d'impression du Mac sur l'interface : seule sa feuille d'impression, où
/// l'interface a posé le rendu HTML de la note, paraît sur le papier, comme pour l'export PDF. La réponse vient
/// dès la fenêtre ouverte ; l'utilisateur imprime, ou garde un PDF, depuis elle.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : impression impossible.
#[tauri::command]
pub async fn print_page<R: Runtime>(webview: Webview<R>) -> Result<(), ApiError> {
    on_page(webview, crate::pdf::print_with_panel)
        .await?
        .map_err(|reason| ApiError::print_failed(&reason))
}

/// Pose une note copiée dans le presse-papiers du Mac, en texte mis en forme `html` (styles en
/// ligne) et en texte brut `text` à la fois.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::copy_rich_text`].
#[tauri::command]
pub async fn copy_rich_text(
    session: SharedSession<'_>,
    html: String,
    text: String,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.copy_rich_text(&html, &text)).await
}

/// Pose le texte Markdown `text` d'une note dans le presse-papiers du Mac, en texte brut seul.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::copy_plain_text`].
#[tauri::command]
pub async fn copy_plain_text(session: SharedSession<'_>, text: String) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.copy_plain_text(&text)).await
}

/// Le texte brut du presse-papiers du Mac en ce moment, `null` s'il n'en a pas : l'Inbox y
/// vérifie que l'élément coupé y est toujours.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::clipboard_plain_text`].
#[tauri::command]
pub async fn clipboard_plain_text(session: SharedSession<'_>) -> Result<Option<String>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.clipboard_plain_text()).await
}

/// Fait `print` sur le WKWebView et la NSWindow de la fenêtre, sur le fil principal, et rend
/// son résultat sans bloquer ce fil. Hors macOS (jamais livré), celle de `pdf_outside_macos.rs`.
#[cfg(target_os = "macos")]
async fn on_page<R: Runtime>(
    webview: Webview<R>,
    print: impl FnOnce(*mut c_void, *mut c_void) -> Result<(), String> + Send + 'static,
) -> Result<Result<(), String>, ApiError> {
    let (sent, received) = std::sync::mpsc::channel();
    webview
        .with_webview(move |page| {
            if let Err(error) = sent.send(print(page.inner(), page.ns_window())) {
                tracing::warn!(
                    operation = "send-print-end",
                    result = "failed",
                    cause = %error,
                    "fin de l'impression non transmise"
                );
            }
        })
        .map_err(|e| ApiError::internal(&e))?;
    in_background(move || received.recv().map_err(|e| ApiError::internal(&e))).await
}
