//! L'aide à l'écriture vue de l'interface : les actions, l'état de l'assistant, la proposition.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::DifferenceItem;
use crate::ApiError;

/// Une action d'aide à l'écriture.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum WritingActionItem {
    /// Corriger l'orthographe, la grammaire et la ponctuation.
    Correct,
    /// Reformuler.
    Rephrase,
    /// Résumer.
    Summarize,
}

impl From<WritingActionItem> for domain::writing::WritingAction {
    fn from(action: WritingActionItem) -> Self {
        match action {
            WritingActionItem::Correct => Self::Correct,
            WritingActionItem::Rephrase => Self::Rephrase,
            WritingActionItem::Summarize => Self::Summarize,
        }
    }
}

/// Si l'assistant d'écriture peut répondre, sinon pourquoi.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum AssistantStatus {
    /// Les actions d'aide à l'écriture sont possibles.
    Available,
    /// Elles ne le sont pas, pour cette raison.
    Unavailable {
        /// Ce qui manque, et ce qu'on peut faire : le texte que l'interface traduit.
        text: ApiError,
    },
}

/// Ce que l'assistant d'écriture propose pour une sélection.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ProposalItem {
    /// Le texte proposé à la place de la sélection.
    pub text: String,
    /// La sélection et la proposition comparées mot à mot.
    pub differences: Vec<DifferenceItem>,
}
