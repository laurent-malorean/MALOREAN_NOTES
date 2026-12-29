//! La colonne Claude Code vue depuis l'interface : si Claude Code peut répondre, un tour joué dans
//! l'espace de travail ouvert, dans la conversation que l'interface désigne (fiche 0032).

use std::sync::Arc;

use application::{AssistantError, ClaudeCode, ClaudeStatus, ClaudeTurn};
use domain::assistant::{Assistant, TurnId};
use domain::claude::{ConversationId, TurnSettings};

use super::Session;
use crate::{ApiError, ClaudeEventItem, ClaudeStatusItem};

impl Session {
    /// La même session, dont la colonne Claude Code passe par `claude`. Sans lui, Claude Code se
    /// dit introuvable.
    #[must_use]
    pub fn with_claude(mut self, claude: Arc<dyn ClaudeCode>) -> Self {
        self.claude = Some(claude);
        self
    }

    /// Si Claude Code peut répondre, sinon pourquoi et quoi faire, prêt à afficher. Le modèle
    /// n'est pas appelé.
    #[must_use]
    pub fn claude_status(&self) -> ClaudeStatusItem {
        match self
            .claude
            .as_ref()
            .map_or(ClaudeStatus::Missing, |claude| claude.status())
        {
            ClaudeStatus::Ready(account) => ClaudeStatusItem::Ready {
                email: account.email,
                organization: account.organization,
            },
            unavailable => ClaudeStatusItem::Unavailable {
                text: unavailable.into(),
            },
        }
    }

    /// Joue le tour `turn` : envoie `message` à Claude dans l'espace de travail ouvert, en continuant
    /// `conversation` (celle de l'onglet de conversation ; rien en commence une neuve) avec le
    /// modèle et le niveau d'effort de `settings`, et donne à `on_event` chaque événement prêt pour
    /// l'interface dès qu'il arrive, dont le début de la conversation, avec chaque note modifiée
    /// par Claude. Pendant le tour, Claude a aussi les outils de l'application (fiche 0040), dans
    /// cet espace de travail, avec le dossier des modèles que gardent les préférences (fiche 0077),
    /// et ceux des serveurs MCP extérieurs que l'utilisateur a cochés (fiche 0105).
    /// Rend la main à la fin du tour.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a empêché le tour : aucun espace de travail
    /// ouvert, Claude Code introuvable, déjà occupé, arrêté ou
    /// parti sans bilan.
    pub fn send_to_claude(
        &self,
        turn: TurnId,
        message: &str,
        conversation: Option<&ConversationId>,
        settings: TurnSettings,
        on_event: impl FnMut(ClaudeEventItem),
    ) -> Result<(), ApiError> {
        self.play_assistant_turn(
            Assistant::ClaudeCode,
            self.claude.as_deref(),
            None,
            |claude, place, on_event| {
                claude.send(
                    ClaudeTurn {
                        id: turn,
                        workspace: place.workspace,
                        conversation,
                        settings,
                        tools: Some(place.tools),
                        servers: place.servers,
                    },
                    message,
                    on_event,
                )
            },
            on_event,
        )
    }

    /// Déconnecte Claude Code de son compte Claude, pour tout le Mac.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a empêché la déconnexion : Claude Code
    /// introuvable, occupé, ou qui n'a pas pu.
    pub fn log_out_of_claude(&self) -> Result<(), ApiError> {
        let claude = self
            .claude
            .as_ref()
            .ok_or(AssistantError::Missing(Assistant::ClaudeCode))?;
        claude.log_out()?;
        Ok(())
    }

    /// Connecte Claude Code à un compte Claude, pour tout le Mac : le navigateur s'ouvre sur la
    /// page de connexion, dont `on_address` reçoit l'adresse. Rend la main une fois la connexion
    /// terminée. [`Self::stop_claude`] l'annule.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a empêché la connexion : Claude Code
    /// introuvable, occupé, connexion annulée ou qui n'a pas abouti.
    pub fn log_in_to_claude(&self, mut on_address: impl FnMut(String)) -> Result<(), ApiError> {
        let claude = self
            .claude
            .as_ref()
            .ok_or(AssistantError::Missing(Assistant::ClaudeCode))?;
        claude.log_in(&mut |address| on_address(address.to_owned()))?;
        Ok(())
    }

    /// Arrête le tour `turn` s'il est en cours (ce que Claude a déjà écrit reste écrit) ; les autres
    /// tours continuent. Sans tour, annule la connexion en cours.
    pub fn stop_claude(&self, turn: Option<TurnId>) {
        if let Some(claude) = &self.claude {
            claude.stop(turn);
        }
    }
}

#[cfg(test)]
mod tests {
    use application::testing::{
        FakeClaudeCode, FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore,
    };
    use domain::claude::{ChangesAfterWeb, ClaudeEvent, ClaudeModel, Effort};

    use super::*;

    // Ce qui est commun aux deux colonnes est joué par le contrat de session des assistants
    // (`assistant_turn_tests`) : ici, seuls les réglages propres à Claude Code.

    #[test]
    fn the_settings_of_each_turn_reach_claude_code_even_to_continue_the_conversation() {
        let started = ClaudeEvent::ConversationStarted(ConversationId::new("c1").unwrap());
        let claude = Arc::new(FakeClaudeCode::replaying(vec![started]));
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::default()));
        let session = Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        )
        .with_claude(Arc::clone(&claude) as Arc<dyn ClaudeCode>);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let opus = TurnSettings {
            model: Some(ClaudeModel::Opus),
            effort: Some(Effort::Low),
            changes_after_web: ChangesAfterWeb::Allowed,
        };
        let c1 = ConversationId::new("c1").unwrap();
        session
            .send_to_claude(TurnId::new(1), "Un", None, TurnSettings::default(), |_| {})
            .unwrap();
        session
            .send_to_claude(TurnId::new(1), "Deux", Some(&c1), opus, |_| {})
            .unwrap();
        let requests = claude.requests();
        assert_eq!(requests[0].2, TurnSettings::default());
        assert_eq!(
            (
                requests[1].1.as_ref().map(ConversationId::as_str),
                requests[1].2
            ),
            (Some("c1"), opus)
        );
    }
}
