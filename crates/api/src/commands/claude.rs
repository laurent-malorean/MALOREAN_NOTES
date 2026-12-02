//! Commandes de la colonne Claude Code (fiche 0032).

use std::sync::Arc;

use tauri::{AppHandle, Emitter, Runtime};

use super::{SharedSession, in_background};
use crate::dto::{continued_conversation, turn_settings};
use crate::{ApiError, ClaudeStatusItem, TurnSettingsItem};

/// Événement envoyé à l'interface pour chaque événement de Claude d'un tour ; il porte un
/// [`crate::ClaudeEventItem`].
pub const CLAUDE_EVENT: &str = "claude-event";

/// Événement envoyé à l'interface pendant une connexion de Claude Code : il porte l'adresse de la
/// page de connexion, à montrer si le navigateur ne s'est pas ouvert.
pub const CLAUDE_SIGN_IN: &str = "claude-sign-in";

/// Événement envoyé à l'interface quand Claude montre une note à l'utilisateur (outil de
/// l'application `show_note`, fiche 0040) : il porte le chemin de la note, à ouvrir dans la
/// colonne active.
pub const CLAUDE_SHOWS_NOTE: &str = "claude-shows-note";

/// Événement envoyé à l'interface quand Claude demande ce que l'utilisateur regarde (outil de
/// l'application `viewed_note`) : il porte le numéro de la demande, que l'interface rend avec sa
/// réponse ([`answer_view`]).
pub const CLAUDE_ASKS_VIEW: &str = "claude-asks-view";

/// L'interface, vue par les outils de l'application : elle reçoit leurs demandes par des
/// événements.
#[derive(Debug)]
pub struct TauriScreen<R: Runtime>(pub AppHandle<R>);

impl<R: Runtime> crate::AppScreen for TauriScreen<R> {
    fn show_note(&self, path: &str) {
        if let Err(error) = self.0.emit(CLAUDE_SHOWS_NOTE, path) {
            tracing::warn!(
                operation = "send-note-to-show",
                result = "failed",
                cause = %error,
                "note à montrer non transmise à l'interface"
            );
        }
    }

    fn ask_view(&self, request: u64) {
        if let Err(error) = self.0.emit(CLAUDE_ASKS_VIEW, request) {
            tracing::warn!(
                operation = "send-view-request",
                result = "failed",
                cause = %error,
                "demande de la note regardée non transmise à l'interface"
            );
        }
    }
}

/// Ce que l'utilisateur regarde, en réponse à la demande `request` ([`CLAUDE_ASKS_VIEW`]) : la
/// note de la colonne active (`null` si elle n'en montre pas) et le texte sélectionné.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn answer_view(
    session: SharedSession<'_>,
    request: u64,
    note: Option<String>,
    selection: String,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        session.answer_view(request, note, selection);
        Ok(())
    })
    .await
}

/// Si Claude Code peut répondre, sinon pourquoi et quoi faire ; le modèle n'est pas appelé.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn claude_status(session: SharedSession<'_>) -> Result<ClaudeStatusItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.claude_status())).await
}

/// Envoie un message à Claude dans l'espace de travail ouvert, en continuant `conversation` (celle
/// de l'onglet de conversation, gardée de son début ; rien en commence une neuve), avec le modèle
/// et le niveau d'effort choisis (`settings`) ; ses créations et modifications après une lecture du web sont
/// retenues, sauf si `changes_allowed` (l'utilisateur les autorise pour ce tour). Claude a aussi les
/// outils de l'application (fiche 0040), dont les modèles de note : le dossier des modèles est
/// celui que gardent les préférences pour l'espace visé (fiche 0077). Chaque événement
/// du tour est envoyé à l'interface dès qu'il arrive ([`CLAUDE_EVENT`]). Rend la main à la fin du tour.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::send_to_claude`] ; une
/// conversation dont l'identifiant ne ressemble pas à ceux de Claude Code est dite inconnue.
#[tauri::command]
pub async fn send_to_claude<R: Runtime>(
    app: AppHandle<R>,
    session: SharedSession<'_>,
    message: String,
    conversation: Option<String>,
    settings: TurnSettingsItem,
    changes_allowed: bool,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    let conversation = continued_conversation(conversation)?;
    in_background(move || {
        session.send_to_claude(
            &message,
            conversation.as_ref(),
            turn_settings(settings, changes_allowed),
            |event| {
                if let Err(error) = app.emit(CLAUDE_EVENT, event) {
                    tracing::warn!(
                        operation = "send-claude-event",
                        result = "failed",
                        cause = %error,
                        "événement de Claude non transmis à l'interface"
                    );
                }
            },
        )
    })
    .await
}

/// Déconnecte Claude Code de son compte Claude, pour tout le Mac (Terminal et VS Code compris).
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::log_out_of_claude`].
#[tauri::command]
pub async fn log_out_of_claude(session: SharedSession<'_>) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.log_out_of_claude()).await
}

/// Connecte Claude Code à un compte Claude, pour tout le Mac : le navigateur s'ouvre sur la page
/// de connexion, dont l'adresse est envoyée à l'interface ([`CLAUDE_SIGN_IN`]). Rend la main une fois
/// la connexion terminée ; `stop_claude` l'annule.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::log_in_to_claude`].
#[tauri::command]
pub async fn log_in_to_claude<R: Runtime>(
    app: AppHandle<R>,
    session: SharedSession<'_>,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        session.log_in_to_claude(|address| {
            if let Err(error) = app.emit(CLAUDE_SIGN_IN, address) {
                tracing::warn!(
                    operation = "send-sign-in-address",
                    result = "failed",
                    cause = %error,
                    "adresse de connexion non transmise à l'interface"
                );
            }
        })
    })
    .await
}

/// Arrête le tour en cours, s'il y en a un (ce que Claude a déjà écrit reste écrit), ou annule la
/// connexion en cours.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn stop_claude(session: SharedSession<'_>) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        session.stop_claude();
        Ok(())
    })
    .await
}
