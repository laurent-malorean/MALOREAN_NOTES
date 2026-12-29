//! Commandes de la colonne Codex (fiche 0176). Les événements d'un tour sont ceux de la colonne
//! Claude Code, envoyés sous leur propre nom.

use std::sync::Arc;

use domain::assistant::TurnId;
use tauri::{AppHandle, Runtime};

use super::{SharedSession, emit_or_warn, in_background};
use crate::dto::{codex_turn_settings, continued_conversation};
use crate::{
    ApiError, CodexModelItem, CodexStatusItem, CodexTurnSettingsItem, TurnEventItem, TurnStartItem,
};

/// Événement envoyé à l'interface pour chaque événement de Codex d'un tour ; il porte un
/// [`crate::TurnEventItem`].
pub const CODEX_EVENT: &str = "codex-event";

/// Événement envoyé à l'interface pendant une connexion de Codex : il porte l'adresse de la page
/// de connexion, à montrer si le navigateur ne s'est pas ouvert.
pub const CODEX_SIGN_IN: &str = "codex-sign-in";

/// Si Codex peut répondre, sinon pourquoi et quoi faire ; le modèle n'est pas appelé.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn codex_status(session: SharedSession<'_>) -> Result<CodexStatusItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.codex_status())).await
}

/// Les modèles que Codex offre au compte.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::codex_models`].
#[tauri::command]
pub async fn codex_models(session: SharedSession<'_>) -> Result<Vec<CodexModelItem>, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.codex_models()).await
}

/// Commence le tour `turn` (numéro donné par l'interface, neuf à chaque message ; plusieurs tours
/// peuvent courir en même temps, fiche 0195) : envoie un message à Codex dans l'espace de travail ouvert, en continuant sa conversation (rien
/// en commence une neuve), avec le modèle et le niveau d'effort choisis (`settings`) ; ses
/// modifications après une lecture du web sont retenues, sauf si `changes_allowed`. Chaque
/// événement du tour est envoyé à l'interface dès qu'il arrive ([`CODEX_EVENT`]). Rend la main à
/// la fin du tour.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::send_to_codex`] ; une
/// conversation ou un modèle dont le nom ne ressemble pas à ceux de Codex est dit inconnu.
#[tauri::command]
pub async fn send_to_codex<R: Runtime>(
    app: AppHandle<R>,
    session: SharedSession<'_>,
    turn: TurnStartItem,
    message: String,
    settings: CodexTurnSettingsItem,
    changes_allowed: bool,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    let conversation = continued_conversation(turn.conversation)?;
    let turn = TurnId::new(turn.id);
    let settings = codex_turn_settings(settings, changes_allowed)?;
    in_background(move || {
        session.send_to_codex(turn, &message, conversation.as_ref(), &settings, |event| {
            emit_or_warn(
                &app,
                CODEX_EVENT,
                TurnEventItem::new(turn, event),
                "send-codex-event",
            );
        })
    })
    .await
}

/// Déconnecte Codex de son compte ChatGPT, pour tout le Mac.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::log_out_of_codex`].
#[tauri::command]
pub async fn log_out_of_codex(session: SharedSession<'_>) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.log_out_of_codex()).await
}

/// Connecte Codex à un compte ChatGPT, pour tout le Mac : le navigateur s'ouvre sur la page de
/// connexion, dont l'adresse est envoyée à l'interface ([`CODEX_SIGN_IN`]). Rend la main une fois
/// la connexion terminée ; `stop_codex` l'annule.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::log_in_to_codex`].
#[tauri::command]
pub async fn log_in_to_codex<R: Runtime>(
    app: AppHandle<R>,
    session: SharedSession<'_>,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        session.log_in_to_codex(|address| {
            emit_or_warn(&app, CODEX_SIGN_IN, address, "send-sign-in-address");
        })
    })
    .await
}

/// Arrête le tour `turn` s'il est en cours (ce que Codex a déjà écrit reste écrit) ; les autres tours
/// continuent. Sans tour, annule la connexion en cours.
///
/// # Errors
///
/// Seulement une erreur interne, si le fil d'arrière-plan s'arrête.
#[tauri::command]
pub async fn stop_codex(session: SharedSession<'_>, turn: Option<u64>) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || {
        session.stop_codex(turn.map(TurnId::new));
        Ok(())
    })
    .await
}
