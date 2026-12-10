//! La colonne Codex vue depuis l'interface (fiche 0176) : si Codex peut répondre, ses modèles, un
//! tour joué dans l'espace de travail ouvert, dans la conversation que l'interface désigne, avec
//! les mêmes outils de l'application que Claude et les mêmes notes modifiées annoncées.

use std::sync::Arc;

use application::{Codex, CodexError, CodexStatus, CodexTurn};
use domain::assistant::{Assistant, WebWatch};
use domain::claude::ConversationId;
use domain::codex::CodexTurnSettings;

use super::Session;
use super::changed_notes::ChangedNotes;
use crate::{ApiError, ClaudeEventItem, CodexModelItem, CodexStatusItem};

impl Session {
    /// La même session, dont la colonne Codex passe par `codex`. Sans lui, Codex se dit
    /// introuvable.
    #[must_use]
    pub fn with_codex(mut self, codex: Arc<dyn Codex>) -> Self {
        self.codex = Some(codex);
        self
    }

    fn codex(&self) -> Result<&Arc<dyn Codex>, CodexError> {
        self.codex.as_ref().ok_or(CodexError::Missing)
    }

    /// Si Codex peut répondre, sinon pourquoi et quoi faire, prêt à afficher. Le modèle n'est
    /// pas appelé.
    #[must_use]
    pub fn codex_status(&self) -> CodexStatusItem {
        self.codex
            .as_ref()
            .map_or(CodexStatus::Missing, |codex| codex.status())
            .into()
    }

    /// Les modèles que Codex offre au compte, dans son ordre.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit pourquoi Codex ne les a pas donnés.
    pub fn codex_models(&self) -> Result<Vec<CodexModelItem>, ApiError> {
        Ok(self
            .codex()?
            .models()?
            .into_iter()
            .map(CodexModelItem::from)
            .collect())
    }

    /// Joue un tour : envoie `message` à Codex dans l'espace de travail ouvert, en continuant
    /// `conversation` (rien en commence une neuve) avec les réglages `settings`, et donne à
    /// `on_event` chaque événement prêt pour l'interface dès qu'il arrive, avec chaque note
    /// modifiée par Codex. Pendant le tour, Codex a les outils de l'application dans cet espace de
    /// travail ; le garde-fou du web du tour, tenu par l'application, retient ceux qui changent
    /// une note après une lecture du web, sauf si `settings` les autorise. Rend la main à la fin
    /// du tour.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a empêché le tour : aucun espace de travail
    /// ouvert, Codex introuvable, déjà occupé, arrêté ou parti sans bilan.
    pub fn send_to_codex(
        &self,
        message: &str,
        conversation: Option<&ConversationId>,
        settings: &CodexTurnSettings,
        mut on_event: impl FnMut(ClaudeEventItem),
    ) -> Result<(), ApiError> {
        let opened = self.opened()?;
        let location = opened.location;
        let codex = self.codex()?;
        // Le choix des serveurs est relu à chaque message : cocher ou décocher vaut au suivant.
        let servers = self.allowed_codex_mcp_servers()?;
        // Les outils de l'application restent ouverts jusqu'à la fin du tour.
        let watch = WebWatch::new(settings.changes_after_web);
        let tools = self.open_tools_for(Assistant::Codex, opened.name, Some(watch));
        let key = tools.as_ref().map(|tools| tools.key());
        let mut notes = ChangedNotes::new(&location);
        codex.send(
            CodexTurn {
                workspace: &location,
                conversation,
                settings,
                tools: key,
                servers: &servers,
            },
            message,
            &mut |event| {
                self.follow_tools_turn(Assistant::Codex, &event);
                let changed = notes.follow(&event);
                on_event(ClaudeEventItem::from_event(event));
                if let Some(path) = changed {
                    on_event(ClaudeEventItem::ChangedNote { path });
                }
            },
        )?;
        Ok(())
    }

    /// Déconnecte Codex de son compte ChatGPT, pour tout le Mac.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a empêché la déconnexion : Codex introuvable,
    /// occupé, ou qui n'a pas pu.
    pub fn log_out_of_codex(&self) -> Result<(), ApiError> {
        self.codex()?.log_out()?;
        Ok(())
    }

    /// Connecte Codex à un compte ChatGPT, pour tout le Mac : le navigateur s'ouvre sur la page de
    /// connexion, dont `on_address` reçoit l'adresse. Rend la main une fois la connexion
    /// terminée. [`Self::stop_codex`] l'annule.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a empêché la connexion : Codex introuvable,
    /// occupé, connexion annulée ou qui n'a pas abouti.
    pub fn log_in_to_codex(&self, mut on_address: impl FnMut(String)) -> Result<(), ApiError> {
        self.codex()?
            .log_in(&mut |address| on_address(address.to_owned()))?;
        Ok(())
    }

    /// Arrête le tour en cours de Codex, s'il y en a un (ce qu'il a déjà écrit reste écrit), ou
    /// annule la connexion en cours.
    pub fn stop_codex(&self) {
        if let Some(codex) = &self.codex {
            codex.stop();
        }
    }
}

#[cfg(test)]
#[path = "codex_tests.rs"]
mod tests;
