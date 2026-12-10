//! Port de Codex : le programme qui répond aux messages de la colonne Codex en travaillant sur les
//! notes de l'espace de travail, comme Claude Code dans la sienne (fiche 0176). Il annonce les mêmes
//! événements que Claude Code.

use std::fmt::Debug;

use domain::app_tools::AppToolsKey;
use domain::claude::{ClaudeEvent, ConversationId};
use domain::codex::{CodexEffort, CodexModel, CodexTurnSettings};
use domain::external_servers::{ExternalServer, ServerName};

use crate::WorkspaceLocation;

/// Ce qui peut empêcher un tour, une connexion ou une lecture d'aller jusqu'au bout.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum CodexError {
    /// Codex ne peut pas être lancé.
    #[error("Codex est introuvable : installez-le, puis rouvrez la colonne Codex")]
    Missing,
    /// Un tour ou une connexion est déjà en cours.
    #[error("Codex répond déjà : attendez la fin de sa réponse ou arrêtez-la")]
    Busy,
    /// Le tour a été arrêté avant la fin de la réponse.
    #[error("la réponse de Codex a été arrêtée")]
    Stopped,
    /// Codex s'est arrêté sans bilan ; la cause est lisible.
    #[error("Codex s'est arrêté sans répondre : {0}")]
    Failed(String),
    /// Codex n'a pas pu se déconnecter.
    #[error(
        "la déconnexion n'a pas abouti : réessayez, ou tapez « codex logout » dans le Terminal"
    )]
    LogoutFailed,
    /// La connexion n'a pas été menée à son terme dans le navigateur.
    #[error("la connexion n'a pas abouti : réessayez, ou tapez « codex login » dans le Terminal")]
    LoginFailed,
}

/// Le compte ChatGPT avec lequel Codex est connecté : adresse et abonnement, si Codex les donne.
/// Montré dans la colonne, jamais écrit dans le journal : sa forme de débogage les tait.
#[derive(Clone, Default, PartialEq, Eq)]
pub struct CodexAccount {
    /// L'adresse e-mail du compte.
    pub email: Option<String>,
    /// L'abonnement du compte (`team`, `plus`, `pro`…), tel que Codex le nomme.
    pub plan: Option<String>,
}

impl Debug for CodexAccount {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("CodexAccount { .. }")
    }
}

/// Si Codex peut répondre, et avec quel compte, sinon pourquoi ; chaque message dit quoi faire.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum CodexStatus {
    /// Codex est installé et connecté à ce compte.
    #[error("Codex est prêt, connecté à votre compte ChatGPT")]
    Ready(CodexAccount),
    /// Codex n'est pas installé sur ce Mac.
    #[error(
        "Codex n'est pas installé sur ce Mac : installez l'application ChatGPT ou Codex, tapez « codex login » dans le Terminal, puis rouvrez la colonne Codex"
    )]
    Missing,
    /// Codex est installé, mais personne n'y est connecté.
    #[error(
        "Codex n'est pas connecté à votre compte ChatGPT : cliquez sur « Se connecter », ou tapez « codex login » dans le Terminal puis rouvrez la colonne Codex"
    )]
    LoggedOut,
    /// Codex n'a pas pu dire s'il est connecté (protocole inattendu, version trop ancienne…).
    #[error(
        "Codex n'a pas pu dire s'il est connecté : mettez-le à jour, ou tapez « codex login status » dans le Terminal pour voir ce qui ne va pas"
    )]
    Failed,
}

/// Un modèle de la liste que Codex donne pour le compte.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CodexModelInfo {
    /// Son nom technique, à rendre à Codex.
    pub model: CodexModel,
    /// Son nom montré (« GPT-6.1-Sol »).
    pub label: String,
    /// Les niveaux d'effort qu'il déclare, du plus bas au plus haut (« Ultra » pour certains).
    pub efforts: Vec<CodexEffort>,
}

/// Un tour à jouer : où, dans quelle conversation, avec quels réglages, et avec quelle clé des
/// outils de l'application.
#[derive(Debug, Clone, Copy)]
pub struct CodexTurn<'a> {
    /// L'espace de travail, dossier courant de Codex.
    pub workspace: &'a WorkspaceLocation,
    /// La conversation à continuer ; aucune en commence une neuve.
    pub conversation: Option<&'a ConversationId>,
    /// Le modèle, le niveau d'effort, et les modifications après le web.
    pub settings: &'a CodexTurnSettings,
    /// La clé du tour, si les outils de l'application sont offerts (fiche 0040).
    pub tools: Option<&'a AppToolsKey>,
    /// Les serveurs MCP extérieurs que l'utilisateur a permis à Codex : les seuls ouverts, avec
    /// le serveur de l'application (fiche 0105).
    pub servers: &'a [ServerName],
}

/// Codex, lancé pour chaque tour dans le dossier de l'espace de travail.
pub trait Codex: Send + Sync + Debug {
    /// Si Codex peut répondre, et avec quel compte, sinon pourquoi ; le modèle n'est pas appelé.
    fn status(&self) -> CodexStatus;

    /// Les modèles que Codex propose pour le compte, dans son ordre ; le modèle n'est pas appelé.
    ///
    /// # Errors
    ///
    /// [`CodexError::Missing`] si Codex ne peut pas être lancé, [`CodexError::Failed`] s'il ne
    /// donne pas sa liste.
    fn models(&self) -> Result<Vec<CodexModelInfo>, CodexError>;

    /// Les serveurs MCP extérieurs que Codex connaît sur ce Mac, avec leur état : les serveurs de
    /// sa configuration qu'il utilise lui-même (sans ceux des greffons), puis les connecteurs du
    /// compte ChatGPT branchés. Lus depuis le dossier personnel, jamais depuis l'espace de
    /// travail ; le modèle n'est pas appelé.
    ///
    /// # Errors
    ///
    /// [`CodexError::Missing`] si Codex ne peut pas être lancé, [`CodexError::Failed`] s'il ne
    /// donne pas sa liste.
    fn external_servers(&self) -> Result<Vec<ExternalServer>, CodexError>;

    /// Déconnecte Codex de son compte, pour tout le Mac (application ChatGPT et Terminal compris).
    ///
    /// # Errors
    ///
    /// [`CodexError::Missing`], [`CodexError::Busy`] si un tour ou une connexion est en cours,
    /// [`CodexError::LogoutFailed`] s'il n'a pas pu.
    fn log_out(&self) -> Result<(), CodexError>;

    /// Connecte Codex à un compte ChatGPT, pour tout le Mac : Codex ouvre le navigateur sur la page
    /// de connexion ; `on_address` en reçoit l'adresse dès que Codex la donne. Rend la main une
    /// fois la connexion terminée ; [`stop`](Codex::stop) l'annule.
    ///
    /// # Errors
    ///
    /// [`CodexError::Missing`], [`CodexError::Busy`], [`CodexError::Stopped`] si elle a été
    /// annulée, [`CodexError::LoginFailed`] si elle n'a pas abouti.
    fn log_in(&self, on_address: &mut dyn FnMut(&str)) -> Result<(), CodexError>;

    /// Joue le tour `turn` : envoie `message` à Codex dans son espace de travail, en continuant sa
    /// conversation s'il y en a une, avec ses réglages, et donne à `on_event` chaque événement dès
    /// qu'il arrive. Avec la clé du tour, Codex reçoit aussi les outils de l'application. Rend la
    /// main à la fin du tour.
    ///
    /// # Errors
    ///
    /// [`CodexError::Missing`], [`CodexError::Busy`], [`CodexError::Stopped`] si le tour a été
    /// arrêté, [`CodexError::Failed`] si Codex s'est arrêté sans bilan.
    fn send(
        &self,
        turn: CodexTurn<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), CodexError>;

    /// Arrête le tour en cours, s'il y en a un (ce que Codex a déjà écrit reste écrit), ou annule
    /// la connexion en cours.
    fn stop(&self);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_account_is_never_shown_in_the_log() {
        let account = CodexAccount {
            email: Some("moi@example.com".to_owned()),
            plan: Some("team".to_owned()),
        };
        assert_eq!(format!("{account:?}"), "CodexAccount { .. }");
        assert!(!format!("{:?}", CodexStatus::Ready(account)).contains("moi@example.com"));
    }

    #[test]
    fn each_unavailable_status_says_what_to_do() {
        assert!(CodexStatus::Missing.to_string().contains("codex login"));
        assert!(CodexStatus::LoggedOut.to_string().contains("Se connecter"));
        assert!(
            CodexStatus::Failed
                .to_string()
                .contains("codex login status")
        );
    }
}
