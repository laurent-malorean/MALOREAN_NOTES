//! Commandes des serveurs MCP extérieurs des colonnes Claude Code et Codex (fiches 0105 et
//! 0176) : la liste que l'assistant connaît, cocher et décocher un serveur.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{ApiError, McpServersItem};

/// Les serveurs MCP extérieurs que Claude Code connaît, avec leur état et ceux que l'utilisateur a
/// cochés. La lecture peut durer plus de dix secondes : l'interface affiche « Lecture des serveurs
/// de Claude Code… » pendant ce temps. Claude Code absent ou pas connecté : `kind: "unavailable"`
/// et une phrase prête à afficher.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::mcp_servers`].
#[tauri::command]
pub async fn list_mcp_servers(session: SharedSession<'_>) -> Result<McpServersItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.mcp_servers()).await
}

/// Coche le serveur nommé `name` : Claude s'en sert dès le message suivant.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::allow_mcp_server`].
#[tauri::command]
pub async fn allow_mcp_server(session: SharedSession<'_>, name: String) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.allow_mcp_server(&name)).await
}

/// Décoche le serveur nommé `name` : Claude ne le voit plus dès le message suivant.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::disallow_mcp_server`].
#[tauri::command]
pub async fn disallow_mcp_server(session: SharedSession<'_>, name: String) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.disallow_mcp_server(&name)).await
}

/// Les serveurs MCP extérieurs que Codex connaît (ceux de sa configuration et les connecteurs du
/// compte ChatGPT), avec leur état et ceux que l'utilisateur a cochés pour Codex (fiche 0176).
/// Codex absent ou pas connecté : `kind: "unavailable"` et une phrase prête à afficher.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::codex_mcp_servers`].
#[tauri::command]
pub async fn list_codex_mcp_servers(
    session: SharedSession<'_>,
) -> Result<McpServersItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.codex_mcp_servers()).await
}

/// Coche pour Codex le serveur nommé `name` : Codex s'en sert dès le message suivant.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::allow_codex_mcp_server`].
#[tauri::command]
pub async fn allow_codex_mcp_server(
    session: SharedSession<'_>,
    name: String,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.allow_codex_mcp_server(&name)).await
}

/// Décoche pour Codex le serveur nommé `name` : Codex ne le voit plus dès le message suivant.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::disallow_codex_mcp_server`].
#[tauri::command]
pub async fn disallow_codex_mcp_server(
    session: SharedSession<'_>,
    name: String,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.disallow_codex_mcp_server(&name)).await
}
