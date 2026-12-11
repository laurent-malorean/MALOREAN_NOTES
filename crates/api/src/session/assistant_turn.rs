//! Un tour d'assistant vu depuis l'interface, par le même code pour Claude Code et pour Codex
//! (fiche 0190) : l'espace de travail ouvert, les outils de l'application ouverts jusqu'à la fin
//! du tour, les serveurs MCP extérieurs permis relus à chaque message, et chaque événement donné à
//! l'interface avec chaque note modifiée.

use application::{AssistantError, WorkspaceLocation};
use domain::app_tools::AppToolsKey;
use domain::assistant::{Assistant, WebWatch};
use domain::claude::ClaudeEvent;
use domain::external_servers::ServerName;

use super::Session;
use super::changed_notes::ChangedNotes;
use crate::{ApiError, ClaudeEventItem};

/// Ce que l'application donne à un tour d'assistant, sans le message ni les réglages.
pub(super) struct TurnPlace<'a> {
    /// L'espace de travail ouvert.
    pub(super) workspace: &'a WorkspaceLocation,
    /// La clé du tour, si les outils de l'application sont offerts (fiche 0040).
    pub(super) tools: Option<&'a AppToolsKey>,
    /// Les serveurs MCP extérieurs que l'utilisateur a permis à cet assistant (fiche 0105).
    pub(super) servers: &'a [ServerName],
}

impl Session {
    /// Joue un tour de `assistant`, joint par `program` (sans lui, il se dit introuvable), dans
    /// l'espace de travail ouvert : `play` l'envoie, avec les outils de l'application gardés par
    /// `watch` si l'application tient le garde-fou du web de ce tour. Chaque événement est donné à
    /// `on_event`, prêt pour l'interface, suivi de la note modifiée s'il en dit une.
    pub(super) fn play_assistant_turn<P: ?Sized>(
        &self,
        assistant: Assistant,
        program: Option<&P>,
        watch: Option<WebWatch>,
        play: impl FnOnce(&P, TurnPlace<'_>, &mut dyn FnMut(ClaudeEvent)) -> Result<(), AssistantError>,
        mut on_event: impl FnMut(ClaudeEventItem),
    ) -> Result<(), ApiError> {
        let opened = self.opened()?;
        let location = opened.location;
        let program = program.ok_or(AssistantError::Missing(assistant))?;
        // Le choix des serveurs est relu à chaque message : cocher ou décocher vaut au suivant.
        let servers = match assistant {
            Assistant::ClaudeCode => self.allowed_mcp_servers()?,
            Assistant::Codex => self.allowed_codex_mcp_servers()?,
        };
        // Les outils de l'application restent ouverts jusqu'à la fin du tour.
        let tools = self.open_tools_for(assistant, opened.name, watch);
        let mut notes = ChangedNotes::new(&location);
        play(
            program,
            TurnPlace {
                workspace: &location,
                tools: tools.as_ref().map(|tools| tools.key()),
                servers: &servers,
            },
            &mut |event| {
                self.follow_tools_turn(assistant, &event);
                let changed = notes.follow(&event);
                on_event(ClaudeEventItem::from_event(event));
                if let Some(path) = changed {
                    on_event(ClaudeEventItem::ChangedNote { path });
                }
            },
        )?;
        Ok(())
    }
}

#[cfg(test)]
#[path = "assistant_turn_tests.rs"]
mod tests;
