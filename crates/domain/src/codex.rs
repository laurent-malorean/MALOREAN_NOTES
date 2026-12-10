//! Colonne Codex : le modèle choisi et les réglages d'un tour (fiche 0176). Les modèles viennent de
//! la liste que Codex donne pour le compte : l'application n'en connaît aucun d'avance, elle
//! vérifie seulement que le nom reçu de l'interface ne peut rien être d'autre qu'un nom de modèle.

use crate::claude::{ChangesAfterWeb, Effort};

/// La longueur maximale d'un nom de modèle de Codex.
const MAX_MODEL_LENGTH: usize = 64;

/// Nom de modèle refusé : vide, trop long, ou avec un signe qui n'est pas dans un nom de modèle.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct InvalidCodexModel;

/// Le nom technique d'un modèle de Codex (`gpt-6.1-sol`) : lettres et chiffres ASCII, `.`, `-` et
/// `_`, jamais `-` au début (il ne peut pas devenir une option), 64 signes au plus.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct CodexModel(String);

impl CodexModel {
    /// Le modèle nommé `name`.
    ///
    /// # Errors
    ///
    /// [`InvalidCodexModel`] si `name` n'a pas la forme d'un nom de modèle.
    pub fn new(name: impl Into<String>) -> Result<Self, InvalidCodexModel> {
        let name = name.into();
        let allowed = |sign: char| sign.is_ascii_alphanumeric() || matches!(sign, '.' | '-' | '_');
        if name.is_empty()
            || name.len() > MAX_MODEL_LENGTH
            || name.starts_with('-')
            || !name.chars().all(allowed)
        {
            return Err(InvalidCodexModel);
        }
        Ok(Self(name))
    }

    /// Le nom tel que Codex le donne.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Combien Codex réfléchit et travaille avant de répondre : les niveaux communs avec Claude, ou
/// « Ultra », le plus haut, que seuls certains modèles de Codex déclarent (réflexion maximale avec
/// délégation automatique à des sous-agents).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum CodexEffort {
    /// Un niveau commun avec Claude.
    Common(Effort),
    /// Le plus haut, au-dessus de « Max ».
    Ultra,
}

/// Les réglages d'un tour de Codex : le modèle et le niveau d'effort ; sans l'un ou l'autre, Codex
/// garde son propre choix. Les modifications après une lecture du web sont retenues, sauf si
/// l'utilisateur les autorise pour ce tour.
#[derive(Debug, Clone, Default, PartialEq, Eq, Hash)]
pub struct CodexTurnSettings {
    /// Le modèle choisi, s'il y en a un.
    pub model: Option<CodexModel>,
    /// Le niveau d'effort choisi, s'il y en a un.
    pub effort: Option<CodexEffort>,
    /// Les modifications après une lecture du web : retenues, ou autorisées pour ce tour.
    pub changes_after_web: ChangesAfterWeb,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_model_name_given_by_codex_is_kept() {
        for name in ["gpt-6.1-sol", "gpt_5", "GPT-6-Luna", "o3"] {
            assert_eq!(CodexModel::new(name).unwrap().as_str(), name);
        }
    }

    #[test]
    fn a_name_that_could_become_an_option_or_more_is_refused() {
        for name in ["", "-m", "gpt 6", "gpt\"6", "gpt/6", "gpt=6", "é"] {
            assert_eq!(CodexModel::new(name), Err(InvalidCodexModel), "{name}");
        }
    }

    #[test]
    fn a_model_name_has_64_signs_at_most() {
        assert!(CodexModel::new("a".repeat(64)).is_ok());
        assert_eq!(CodexModel::new("a".repeat(65)), Err(InvalidCodexModel));
    }

    #[test]
    fn a_dash_is_allowed_after_the_first_sign() {
        assert!(CodexModel::new("a-").is_ok());
    }

    #[test]
    fn by_default_nothing_is_chosen_and_changes_after_the_web_are_held_back() {
        let settings = CodexTurnSettings::default();
        assert_eq!(settings.model, None);
        assert_eq!(settings.effort, None);
        assert_eq!(settings.changes_after_web, ChangesAfterWeb::HeldBack);
    }
}
