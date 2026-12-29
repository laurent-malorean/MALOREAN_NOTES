//! Le tour que l'interface commence, et chaque événement d'assistant avec le tour qui l'annonce : plusieurs conversations répondent en même
//! temps, l'interface le donne à la bonne (fiche 0195).

use domain::assistant::TurnId;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::ClaudeEventItem;

/// Le tour que commence un message : son numéro, neuf à chaque message, et la conversation qu'il
/// continue, celle de son onglet de conversation (rien en commence une neuve).
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, TS)]
#[ts(export)]
pub struct TurnStartItem {
    /// Son numéro, rendu avec chacun de ses événements et reçu pour l'arrêter.
    #[ts(type = "number")]
    pub id: u64,
    /// La conversation à continuer, s'il y en a une.
    pub conversation: Option<String>,
}

/// Un événement d'un tour de Claude Code ou de Codex.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct TurnEventItem {
    /// Le numéro du tour, donné par l'interface à son envoi.
    #[ts(type = "number")]
    pub turn: u64,
    /// Ce que l'assistant annonce.
    pub event: ClaudeEventItem,
}

impl TurnEventItem {
    /// `event`, annoncé par `turn`.
    #[must_use]
    pub const fn new(turn: TurnId, event: ClaudeEventItem) -> Self {
        Self {
            turn: turn.number(),
            event,
        }
    }
}
