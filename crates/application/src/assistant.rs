//! Ce qui empêche un assistant (Claude Code ou Codex) d'aller au bout d'un tour, d'une connexion
//! ou d'une lecture : une seule erreur pour les deux, qui porte l'assistant (fiche 0190). Chaque
//! message nomme l'assistant et dit quoi faire ; chacun a sa clé du catalogue `erreurs.ftl`.

use std::fmt::{self, Display, Formatter};

use domain::assistant::Assistant;
use domain::{ErrorText, HasErrorText};

/// Ce qui peut empêcher un tour, une connexion ou une lecture d'un assistant d'aller jusqu'au bout.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AssistantError {
    /// L'assistant ne peut pas être lancé.
    Missing(Assistant),
    /// Un tour ou une connexion est déjà en cours : on peut l'arrêter, pas en commencer un autre.
    Busy(Assistant),
    /// Le tour a été arrêté avant la fin de la réponse.
    Stopped(Assistant),
    /// L'assistant s'est arrêté sans bilan ; la cause est lisible.
    Failed(Assistant, String),
    /// L'assistant n'a pas pu se déconnecter.
    LogoutFailed(Assistant),
    /// La connexion n'a pas été menée à son terme dans le navigateur.
    LoginFailed(Assistant),
}

/// Ce qui change d'un assistant à l'autre dans ses messages.
struct Names {
    /// Le nom du programme (« Claude Code »), qui est aussi celui de sa colonne.
    program: &'static str,
    /// Le nom de celui qui répond (« Claude »).
    speaker: &'static str,
    /// La commande du Terminal qui le déconnecte.
    logout: &'static str,
    /// La commande du Terminal qui le connecte.
    login: &'static str,
}

const fn names(assistant: Assistant) -> Names {
    match assistant {
        Assistant::ClaudeCode => Names {
            program: "Claude Code",
            speaker: "Claude",
            logout: "claude auth logout",
            login: "claude auth login",
        },
        Assistant::Codex => Names {
            program: "Codex",
            speaker: "Codex",
            logout: "codex logout",
            login: "codex login",
        },
    }
}

impl AssistantError {
    /// L'assistant qui n'est pas allé au bout.
    #[must_use]
    pub const fn assistant(&self) -> Assistant {
        match self {
            Self::Missing(assistant)
            | Self::Busy(assistant)
            | Self::Stopped(assistant)
            | Self::Failed(assistant, _)
            | Self::LogoutFailed(assistant)
            | Self::LoginFailed(assistant) => *assistant,
        }
    }
}

impl Display for AssistantError {
    fn fmt(&self, formatter: &mut Formatter<'_>) -> fmt::Result {
        let Names {
            program,
            speaker,
            logout,
            login,
        } = names(self.assistant());
        match self {
            Self::Missing(_) => write!(
                formatter,
                "{program} est introuvable : installez-le, puis rouvrez la colonne {program}"
            ),
            Self::Busy(_) => write!(
                formatter,
                "{speaker} répond déjà : attendez la fin de sa réponse ou arrêtez-la"
            ),
            Self::Stopped(_) => write!(formatter, "la réponse de {speaker} a été arrêtée"),
            Self::Failed(_, reason) => {
                write!(formatter, "{program} s'est arrêté sans répondre : {reason}")
            }
            Self::LogoutFailed(_) => write!(
                formatter,
                "la déconnexion n'a pas abouti : réessayez, ou tapez « {logout} » dans le Terminal"
            ),
            Self::LoginFailed(_) => write!(
                formatter,
                "la connexion n'a pas abouti : réessayez, ou tapez « {login} » dans le Terminal"
            ),
        }
    }
}

impl std::error::Error for AssistantError {}

impl HasErrorText for AssistantError {
    fn error_text(&self) -> ErrorText {
        let claude = self.assistant() == Assistant::ClaudeCode;
        let key = |for_claude, for_codex| if claude { for_claude } else { for_codex };
        match self {
            Self::Missing(_) => ErrorText::new(key(
                "erreurs-claude-introuvable",
                "erreurs-codex-introuvable",
            )),
            Self::Busy(_) => ErrorText::new(key("erreurs-claude-occupe", "erreurs-codex-occupe")),
            Self::Stopped(_) => {
                ErrorText::new(key("erreurs-claude-arrete", "erreurs-codex-arrete"))
            }
            Self::Failed(_, reason) if claude => {
                ErrorText::new("erreurs-claude-sans-reponse").with("raison", reason)
            }
            Self::Failed(_, reason) => {
                ErrorText::new("erreurs-codex-sans-reponse").with("raison", reason)
            }
            Self::LogoutFailed(_) => ErrorText::new(key(
                "erreurs-claude-deconnexion-echouee",
                "erreurs-codex-deconnexion-echouee",
            )),
            Self::LoginFailed(_) => ErrorText::new(key(
                "erreurs-claude-connexion-echouee",
                "erreurs-codex-connexion-echouee",
            )),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CLAUDE: Assistant = Assistant::ClaudeCode;
    const CODEX: Assistant = Assistant::Codex;

    fn every_error(assistant: Assistant) -> [AssistantError; 6] {
        [
            AssistantError::Missing(assistant),
            AssistantError::Busy(assistant),
            AssistantError::Stopped(assistant),
            AssistantError::Failed(assistant, "coupé".to_owned()),
            AssistantError::LogoutFailed(assistant),
            AssistantError::LoginFailed(assistant),
        ]
    }

    #[test]
    fn each_message_names_claude_code_and_says_what_to_do() {
        let messages = every_error(CLAUDE).map(|error| error.to_string());
        assert_eq!(
            messages,
            [
                "Claude Code est introuvable : installez-le, puis rouvrez la colonne Claude Code",
                "Claude répond déjà : attendez la fin de sa réponse ou arrêtez-la",
                "la réponse de Claude a été arrêtée",
                "Claude Code s'est arrêté sans répondre : coupé",
                "la déconnexion n'a pas abouti : réessayez, ou tapez « claude auth logout » dans le Terminal",
                "la connexion n'a pas abouti : réessayez, ou tapez « claude auth login » dans le Terminal",
            ]
        );
    }

    #[test]
    fn each_message_names_codex_and_says_what_to_do() {
        let messages = every_error(CODEX).map(|error| error.to_string());
        assert_eq!(
            messages,
            [
                "Codex est introuvable : installez-le, puis rouvrez la colonne Codex",
                "Codex répond déjà : attendez la fin de sa réponse ou arrêtez-la",
                "la réponse de Codex a été arrêtée",
                "Codex s'est arrêté sans répondre : coupé",
                "la déconnexion n'a pas abouti : réessayez, ou tapez « codex logout » dans le Terminal",
                "la connexion n'a pas abouti : réessayez, ou tapez « codex login » dans le Terminal",
            ]
        );
    }

    #[test]
    fn each_error_has_the_catalog_key_of_its_assistant() {
        let keys = |assistant| every_error(assistant).map(|error| error.error_text().key());
        assert_eq!(
            keys(CLAUDE),
            [
                "erreurs-claude-introuvable",
                "erreurs-claude-occupe",
                "erreurs-claude-arrete",
                "erreurs-claude-sans-reponse",
                "erreurs-claude-deconnexion-echouee",
                "erreurs-claude-connexion-echouee",
            ]
        );
        assert_eq!(
            keys(CODEX),
            [
                "erreurs-codex-introuvable",
                "erreurs-codex-occupe",
                "erreurs-codex-arrete",
                "erreurs-codex-sans-reponse",
                "erreurs-codex-deconnexion-echouee",
                "erreurs-codex-connexion-echouee",
            ]
        );
    }

    #[test]
    fn a_failure_gives_its_reason_to_the_interface() {
        for assistant in [CLAUDE, CODEX] {
            let text = AssistantError::Failed(assistant, "coupé".to_owned()).error_text();
            assert_eq!(text.params(), [("raison", "coupé".to_owned())]);
            assert!(
                AssistantError::Busy(assistant)
                    .error_text()
                    .params()
                    .is_empty()
            );
        }
    }
}
