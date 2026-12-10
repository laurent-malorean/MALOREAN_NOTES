//! Données de la colonne Codex échangées avec l'interface (fiche 0176) : ce que l'interface lit de
//! Codex (compte, modèles) et les réglages d'un tour qu'elle envoie. Les événements d'un tour sont
//! ceux de la colonne Claude Code ([`crate::ClaudeEventItem`]).

use application::{CodexModelInfo, CodexStatus};
use domain::claude::{ChangesAfterWeb, Effort};
use domain::codex::{CodexEffort, CodexModel, CodexTurnSettings};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::ApiError;

/// Si Codex peut répondre, et avec quel compte ChatGPT, sinon pourquoi et quoi faire. Sa forme
/// de débogage tait le compte : il n'est jamais écrit dans le journal.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum CodexStatusItem {
    /// Codex est installé et connecté à ce compte.
    Ready {
        /// L'adresse e-mail du compte, si Codex la donne.
        email: Option<String>,
        /// L'abonnement du compte (`team`, `plus`…), si Codex le donne.
        plan: Option<String>,
    },
    /// Il ne peut pas répondre, pour cette raison.
    Unavailable {
        /// Ce qui manque, et ce qu'on peut faire : le texte que l'interface traduit.
        text: ApiError,
    },
}

impl std::fmt::Debug for CodexStatusItem {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Ready { .. } => formatter.write_str("Ready { .. }"),
            Self::Unavailable { text } => formatter
                .debug_struct("Unavailable")
                .field("text", text)
                .finish(),
        }
    }
}

impl From<CodexStatus> for CodexStatusItem {
    fn from(status: CodexStatus) -> Self {
        match status {
            CodexStatus::Ready(account) => Self::Ready {
                email: account.email,
                plan: account.plan,
            },
            unavailable => Self::Unavailable {
                text: unavailable.into(),
            },
        }
    }
}

/// Un niveau d'effort de Codex : ceux de Claude, puis « Ultra », que seuls certains modèles
/// déclarent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum CodexEffortItem {
    /// Le plus bas.
    Low,
    /// Moyen.
    Medium,
    /// Élevé.
    High,
    /// Très élevé.
    ExtraHigh,
    /// Maximal.
    Max,
    /// Au-dessus de « Max » : réflexion maximale, avec délégation automatique.
    Ultra,
}

impl From<CodexEffortItem> for CodexEffort {
    fn from(effort: CodexEffortItem) -> Self {
        match effort {
            CodexEffortItem::Low => Self::Common(Effort::Low),
            CodexEffortItem::Medium => Self::Common(Effort::Medium),
            CodexEffortItem::High => Self::Common(Effort::High),
            CodexEffortItem::ExtraHigh => Self::Common(Effort::ExtraHigh),
            CodexEffortItem::Max => Self::Common(Effort::Max),
            CodexEffortItem::Ultra => Self::Ultra,
        }
    }
}

impl From<CodexEffort> for CodexEffortItem {
    fn from(effort: CodexEffort) -> Self {
        match effort {
            CodexEffort::Common(Effort::Low) => Self::Low,
            CodexEffort::Common(Effort::Medium) => Self::Medium,
            CodexEffort::Common(Effort::High) => Self::High,
            CodexEffort::Common(Effort::ExtraHigh) => Self::ExtraHigh,
            CodexEffort::Common(Effort::Max) => Self::Max,
            CodexEffort::Ultra => Self::Ultra,
        }
    }
}

/// Un modèle que Codex offre au compte : son nom technique, rendu à Codex, son nom affiché, et
/// les niveaux d'effort qu'il déclare.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CodexModelItem {
    /// Le nom technique (`gpt-6.1-sol`).
    pub id: String,
    /// Le nom affiché (« GPT-6.1-Sol »).
    pub label: String,
    /// Les niveaux d'effort qu'il déclare, du plus bas au plus haut.
    pub efforts: Vec<CodexEffortItem>,
}

impl From<CodexModelInfo> for CodexModelItem {
    fn from(info: CodexModelInfo) -> Self {
        Self {
            id: info.model.as_str().to_owned(),
            label: info.label,
            efforts: info.efforts.into_iter().map(Into::into).collect(),
        }
    }
}

/// Les réglages d'un tour de Codex ; rien de choisi laisse Codex faire son propre choix.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CodexTurnSettingsItem {
    /// Le nom technique du modèle choisi, s'il y en a un.
    pub model: Option<String>,
    /// Le niveau d'effort choisi, s'il y en a un.
    pub effort: Option<CodexEffortItem>,
}

/// Les réglages d'un tour de Codex : ceux choisis sur la pastille, et les modifications après une
/// lecture du web autorisées pour ce tour si `changes_allowed`.
///
/// # Errors
///
/// Un [`ApiError`] qui dit le modèle inconnu, si son nom ne peut pas être celui d'un modèle de
/// Codex : rien d'autre n'est rendu à Codex.
pub(crate) fn codex_turn_settings(
    settings: CodexTurnSettingsItem,
    changes_allowed: bool,
) -> Result<CodexTurnSettings, ApiError> {
    let model = settings
        .model
        .map(|model| CodexModel::new(model).map_err(|_| ApiError::unknown_codex_model()))
        .transpose()?;
    Ok(CodexTurnSettings {
        model,
        effort: settings.effort.map(Into::into),
        changes_after_web: if changes_allowed {
            ChangesAfterWeb::Allowed
        } else {
            ChangesAfterWeb::HeldBack
        },
    })
}

#[cfg(test)]
mod tests {
    use application::CodexAccount;

    use super::*;

    #[test]
    fn the_chosen_model_and_effort_reach_codex_and_web_changes_stay_held_back_unless_allowed() {
        let chosen = CodexTurnSettingsItem {
            model: Some("gpt-6.1-sol".to_owned()),
            effort: Some(CodexEffortItem::ExtraHigh),
        };
        let settings = codex_turn_settings(chosen.clone(), false).unwrap();
        assert_eq!(settings.model.unwrap().as_str(), "gpt-6.1-sol");
        assert_eq!(
            settings.effort,
            Some(CodexEffort::Common(Effort::ExtraHigh))
        );
        assert_eq!(settings.changes_after_web, ChangesAfterWeb::HeldBack);
        let allowed = codex_turn_settings(chosen, true).unwrap();
        assert_eq!(allowed.changes_after_web, ChangesAfterWeb::Allowed);
        assert_eq!(
            codex_turn_settings(CodexTurnSettingsItem::default(), false).unwrap(),
            CodexTurnSettings::default()
        );
    }

    #[test]
    fn a_model_that_could_become_an_option_is_refused() {
        let odd = CodexTurnSettingsItem {
            model: Some("--config".to_owned()),
            effort: None,
        };
        assert_eq!(
            codex_turn_settings(odd, false).unwrap_err().key,
            "erreurs-modele-codex-inconnu"
        );
    }

    #[test]
    fn the_status_shows_the_account_or_says_why_and_never_logs_the_account() {
        let ready = CodexStatusItem::from(CodexStatus::Ready(CodexAccount {
            email: Some("moi@exemple.fr".to_owned()),
            plan: Some("team".to_owned()),
        }));
        assert_eq!(format!("{ready:?}"), "Ready { .. }");
        assert_eq!(
            serde_json::to_value(&ready).unwrap(),
            serde_json::json!({"kind": "ready", "email": "moi@exemple.fr", "plan": "team"})
        );
        let CodexStatusItem::Unavailable { text } = CodexStatusItem::from(CodexStatus::LoggedOut)
        else {
            panic!("pas connecté")
        };
        assert_eq!(text.key, "erreurs-codex-pas-connecte");
    }

    #[test]
    fn a_model_is_given_by_its_name_and_its_label() {
        let info = CodexModelInfo {
            model: CodexModel::new("gpt-6.1-sol").unwrap(),
            label: "GPT-6.1-Sol".to_owned(),
            efforts: vec![CodexEffort::Common(Effort::Max), CodexEffort::Ultra],
        };
        assert_eq!(
            CodexModelItem::from(info),
            CodexModelItem {
                id: "gpt-6.1-sol".to_owned(),
                label: "GPT-6.1-Sol".to_owned(),
                efforts: vec![CodexEffortItem::Max, CodexEffortItem::Ultra],
            }
        );
    }

    #[test]
    fn each_effort_goes_both_ways_with_its_name_for_the_interface() {
        let all = [
            (CodexEffortItem::Low, "low"),
            (CodexEffortItem::Medium, "medium"),
            (CodexEffortItem::High, "high"),
            (CodexEffortItem::ExtraHigh, "extraHigh"),
            (CodexEffortItem::Max, "max"),
            (CodexEffortItem::Ultra, "ultra"),
        ];
        for (item, name) in all {
            assert_eq!(CodexEffortItem::from(CodexEffort::from(item)), item);
            assert_eq!(serde_json::to_value(item).unwrap(), name);
        }
        assert_eq!(
            CodexEffort::from(CodexEffortItem::Ultra),
            CodexEffort::Ultra
        );
        assert_eq!(
            CodexEffort::from(CodexEffortItem::Low),
            CodexEffort::Common(Effort::Low)
        );
    }
}
