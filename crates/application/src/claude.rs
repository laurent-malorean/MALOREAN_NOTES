//! Port de Claude Code : le programme qui répond aux messages de la colonne Claude Code en
//! travaillant sur les notes de l'espace de travail (fiche 0032).

use std::fmt::Debug;

use domain::app_tools::AppToolsKey;
use domain::assistant::TurnId;
use domain::claude::{ClaudeEvent, ConversationId, TurnSettings};
use domain::external_servers::{ExternalServer, ServerName};

use crate::{AssistantError, WorkspaceLocation};

/// Le compte Claude avec lequel Claude Code est connecté : adresse et organisation, si Claude Code
/// les donne. Montré dans la colonne, jamais écrit dans le journal : sa forme de débogage les tait.
#[derive(Clone, Default, PartialEq, Eq)]
pub struct ClaudeAccount {
    /// L'adresse e-mail du compte.
    pub email: Option<String>,
    /// Le nom de l'organisation du compte.
    pub organization: Option<String>,
}

impl Debug for ClaudeAccount {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("ClaudeAccount { .. }")
    }
}

/// Si Claude Code peut répondre, et avec quel compte, sinon pourquoi ; chaque message dit quoi
/// faire.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum ClaudeStatus {
    /// Claude Code est installé et connecté à ce compte Claude.
    #[error("Claude Code est prêt, connecté à votre abonnement Claude")]
    Ready(ClaudeAccount),
    /// Claude Code n'est pas installé sur ce Mac.
    #[error(
        "Claude Code n'est pas installé sur ce Mac : installez-le, tapez « claude auth login » dans le Terminal, puis rouvrez la colonne Claude Code"
    )]
    Missing,
    /// Claude Code est installé, mais personne n'y est connecté.
    #[error(
        "Claude Code n'est pas connecté à votre abonnement Claude : cliquez sur « Se connecter », ou tapez « claude auth login » dans le Terminal puis rouvrez la colonne Claude Code"
    )]
    LoggedOut,
    /// Claude Code est installé et connecté, mais ne connaît pas une option dont l'application a
    /// besoin : il est trop ancien (ou trop différent).
    #[error(
        "Claude Code ne connaît pas {0} : mettez-le à jour (tapez « claude update » dans le Terminal), puis rouvrez la colonne Claude Code"
    )]
    Incompatible(String),
    /// Claude Code n'a pas pu dire s'il est connecté.
    #[error(
        "Claude Code n'a pas pu dire s'il est connecté : tapez « claude auth status » dans le Terminal pour voir ce qui ne va pas"
    )]
    Failed,
}

/// Un tour à jouer : où, dans quelle conversation, avec quels réglages, et avec quelle clé des
/// outils de l'application.
#[derive(Debug, Clone, Copy)]
pub struct ClaudeTurn<'a> {
    /// Le numéro du tour, pour l'arrêter sans toucher aux autres.
    pub id: TurnId,
    /// L'espace de travail, dossier courant de Claude Code.
    pub workspace: &'a WorkspaceLocation,
    /// La conversation à continuer ; aucune en commence une neuve.
    pub conversation: Option<&'a ConversationId>,
    /// Le modèle, le niveau d'effort, et les modifications après le web.
    pub settings: TurnSettings,
    /// La clé du tour, si les outils de l'application sont offerts (fiche 0040).
    pub tools: Option<&'a AppToolsKey>,
    /// Les serveurs MCP extérieurs permis à Claude pour ce tour (fiche 0105) ; aucun autre serveur
    /// extérieur n'est ouvert.
    pub servers: &'a [ServerName],
}

/// Claude Code, lancé pour chaque tour dans le dossier de l'espace de travail.
pub trait ClaudeCode: Send + Sync + Debug {
    /// Si Claude Code peut répondre, et avec quel compte, sinon pourquoi ; le modèle n'est pas
    /// appelé.
    fn status(&self) -> ClaudeStatus;

    /// Les serveurs MCP extérieurs que Claude Code connaît (fiche 0105), avec leur état. La lecture
    /// peut durer plus de dix secondes : à ne jamais faire sur le fil principal. Elle ne connecte
    /// rien et ne garde rien.
    ///
    /// # Errors
    ///
    /// [`AssistantError::Missing`] si Claude Code ne peut pas être lancé, [`AssistantError::Failed`] s'il
    /// ne donne pas sa liste.
    fn external_servers(&self) -> Result<Vec<ExternalServer>, AssistantError>;

    /// Déconnecte Claude Code de son compte, pour tout le Mac (Terminal et VS Code compris).
    ///
    /// # Errors
    ///
    /// [`AssistantError::Missing`] si Claude Code ne peut pas être lancé, [`AssistantError::Busy`] si un
    /// tour ou une connexion est en cours, [`AssistantError::LogoutFailed`] s'il n'a pas pu.
    fn log_out(&self) -> Result<(), AssistantError>;

    /// Connecte Claude Code à un compte Claude, pour tout le Mac : Claude Code ouvre le navigateur
    /// sur la page de connexion et attend qu'on y termine. `on_address` reçoit l'adresse de cette
    /// page dès que Claude Code la donne. Rend la main une fois la connexion terminée ; [`stop`]
    /// l'annule.
    ///
    /// [`stop`]: ClaudeCode::stop
    ///
    /// # Errors
    ///
    /// [`AssistantError::Missing`] si Claude Code ne peut pas être lancé, [`AssistantError::Busy`] si un
    /// tour ou une connexion est en cours, [`AssistantError::Stopped`] si elle a été annulée,
    /// [`AssistantError::LoginFailed`] si elle n'a pas abouti.
    fn log_in(&self, on_address: &mut dyn FnMut(&str)) -> Result<(), AssistantError>;

    /// Joue le tour `turn` : envoie `message` à Claude dans son espace de travail, en continuant
    /// sa conversation s'il y en a une, avec ses réglages, et donne à `on_event` chaque événement
    /// de Claude dès qu'il arrive. Avec la clé du tour, Claude reçoit aussi les outils de
    /// l'application, si Claude Code sait les joindre (fiche 0040), et ceux des seuls serveurs MCP
    /// extérieurs du tour (fiche 0105). Rend la main à la fin du tour ; plusieurs
    /// tours peuvent courir en même temps, dans des conversations différentes.
    ///
    /// # Errors
    ///
    /// [`AssistantError::Missing`] si Claude Code ne peut pas être lancé, [`AssistantError::Busy`] si ce
    /// tour ou une connexion est déjà en cours, [`AssistantError::Stopped`] si le tour a été arrêté,
    /// [`AssistantError::Failed`] si Claude Code s'est arrêté sans bilan.
    fn send(
        &self,
        turn: ClaudeTurn<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), AssistantError>;

    /// Arrête le tour `turn` s'il est en cours (ce que Claude a déjà écrit reste écrit) ; les autres
    /// tours continuent. Sans tour, annule la connexion en cours.
    fn stop(&self, turn: Option<TurnId>);
}
