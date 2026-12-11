//! Les serveurs MCP extérieurs des colonnes Claude Code et Codex (fiches 0105 et 0176) : lire la
//! liste que l'assistant connaît, avec les serveurs cochés, permettre ou ne plus permettre un
//! serveur. Une seule règle pour les deux assistants ; chacun a son choix, gardé dans les
//! préférences de l'application (les noms seulement), jamais dans l'espace de travail ; il vaut
//! pour tous les espaces. L'application ne connecte rien elle-même.

use domain::assistant::Assistant;
use domain::external_servers::{ExternalServer, ListedServer, ServerName, listed_servers};

use crate::{AppError, AssistantError, ClaudeCode, ClaudeStatus, Codex, CodexStatus, Preferences};

/// Ce que la rubrique « Serveurs MCP » montre.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ServersListing {
    /// Les serveurs que Claude Code connaît, triés, chacun coché ou non.
    Listed(Vec<ListedServer>),
    /// La liste n'a pas pu être lue : une phrase, prête à afficher, qui dit quoi faire.
    Unavailable(ServersUnavailable),
}

/// L'assistant dont on lit la liste, s'il est branché.
#[derive(Debug, Clone, Copy)]
enum Source<'a> {
    Claude(Option<&'a dyn ClaudeCode>),
    Codex(Option<&'a dyn Codex>),
}

/// Lit, permet et ne permet plus les serveurs MCP extérieurs d'un assistant.
#[derive(Debug)]
pub struct McpServers<'a> {
    source: Source<'a>,
    preferences: &'a dyn Preferences,
}

/// Pourquoi la liste des serveurs ne se lit pas ; chaque phrase dit quoi faire.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum ServersUnavailable {
    /// Claude Code n'est pas installé : la colonne Claude Code dit comment.
    #[error(
        "Claude Code n'est pas installé sur ce Mac : voyez la colonne Claude Code, puis cliquez sur « Actualiser »."
    )]
    NotInstalled,
    /// Claude Code n'est connecté à aucun compte Claude.
    #[error(
        "Claude Code n'est pas connecté à votre abonnement Claude : connectez-le dans la colonne Claude Code, puis cliquez sur « Actualiser »."
    )]
    LoggedOut,
    /// Claude Code ne répond pas comme prévu (trop ancien, muet).
    #[error(
        "Claude Code ne répond pas comme prévu : voyez la colonne Claude Code, puis cliquez sur « Actualiser »."
    )]
    NotAnswering,
    /// Claude Code n'a pas donné sa liste ; la cause est lisible.
    #[error(
        "Claude Code n'a pas donné la liste de ses serveurs MCP : {0}. Cliquez sur « Actualiser »."
    )]
    ListFailed(String),
    /// Codex n'est pas installé : la colonne Codex dit comment.
    #[error(
        "Codex n'est pas installé sur ce Mac : voyez la colonne Codex, puis cliquez sur « Actualiser »."
    )]
    CodexNotInstalled,
    /// Codex n'est connecté à aucun compte ChatGPT.
    #[error(
        "Codex n'est pas connecté à votre compte ChatGPT : connectez-le dans la colonne Codex, puis cliquez sur « Actualiser »."
    )]
    CodexLoggedOut,
    /// Codex ne répond pas comme prévu (trop ancien, muet).
    #[error(
        "Codex ne répond pas comme prévu : voyez la colonne Codex, puis cliquez sur « Actualiser »."
    )]
    CodexNotAnswering,
    /// Codex n'a pas donné sa liste ; la cause est lisible.
    #[error("Codex n'a pas donné la liste de ses serveurs MCP : {0}. Cliquez sur « Actualiser ».")]
    CodexListFailed(String),
}

/// La raison quand Claude Code n'est pas là ou pas connecté : elle renvoie à la colonne Claude Code.
fn unavailable(status: &ClaudeStatus) -> ServersUnavailable {
    match status {
        ClaudeStatus::Missing => ServersUnavailable::NotInstalled,
        ClaudeStatus::LoggedOut => ServersUnavailable::LoggedOut,
        ClaudeStatus::Ready(_) | ClaudeStatus::Incompatible(_) | ClaudeStatus::Failed => {
            ServersUnavailable::NotAnswering
        }
    }
}

/// La raison quand Codex n'est pas là ou pas connecté : elle renvoie à la colonne Codex.
const fn codex_unavailable(status: &CodexStatus) -> ServersUnavailable {
    match status {
        CodexStatus::Missing => ServersUnavailable::CodexNotInstalled,
        CodexStatus::LoggedOut => ServersUnavailable::CodexLoggedOut,
        CodexStatus::Ready(_) | CodexStatus::Failed => ServersUnavailable::CodexNotAnswering,
    }
}

/// Les serveurs que Claude Code connaît, ou pourquoi on ne les a pas.
fn claude_servers(
    claude: Option<&dyn ClaudeCode>,
) -> Result<Vec<ExternalServer>, ServersUnavailable> {
    let claude = claude.ok_or_else(|| unavailable(&ClaudeStatus::Missing))?;
    let status = claude.status();
    if !matches!(status, ClaudeStatus::Ready(_)) {
        return Err(unavailable(&status));
    }
    claude.external_servers().map_err(|error| match error {
        AssistantError::Missing(Assistant::ClaudeCode) => unavailable(&ClaudeStatus::Missing),
        error => ServersUnavailable::ListFailed(error.to_string()),
    })
}

/// Les serveurs que Codex connaît, ou pourquoi on ne les a pas.
fn codex_servers(codex: Option<&dyn Codex>) -> Result<Vec<ExternalServer>, ServersUnavailable> {
    let codex = codex.ok_or(ServersUnavailable::CodexNotInstalled)?;
    let status = codex.status();
    if !matches!(status, CodexStatus::Ready(_)) {
        return Err(codex_unavailable(&status));
    }
    codex.external_servers().map_err(|error| match error {
        AssistantError::Missing(Assistant::Codex) => ServersUnavailable::CodexNotInstalled,
        error => ServersUnavailable::CodexListFailed(error.to_string()),
    })
}

impl<'a> McpServers<'a> {
    /// Le cas d'usage de la colonne Claude Code, branché sur Claude Code (sans lui, Claude Code
    /// est dit introuvable) et sur les préférences de l'application.
    #[must_use]
    pub fn new(claude: Option<&'a dyn ClaudeCode>, preferences: &'a dyn Preferences) -> Self {
        Self {
            source: Source::Claude(claude),
            preferences,
        }
    }

    /// Le cas d'usage de la colonne Codex, branché sur Codex (sans lui, Codex est dit
    /// introuvable) et sur les préférences de l'application.
    #[must_use]
    pub fn for_codex(codex: Option<&'a dyn Codex>, preferences: &'a dyn Preferences) -> Self {
        Self {
            source: Source::Codex(codex),
            preferences,
        }
    }

    /// L'assistant dont les serveurs sont réglés.
    const fn assistant(&self) -> Assistant {
        match self.source {
            Source::Claude(_) => Assistant::ClaudeCode,
            Source::Codex(_) => Assistant::Codex,
        }
    }

    /// La liste des serveurs MCP extérieurs que l'assistant connaît, avec ceux que l'utilisateur
    /// a cochés ; un serveur coché qu'il ne connaît plus y reste, « introuvable ». La lecture peut
    /// durer plus de dix secondes : à ne jamais faire sur le fil principal. Assistant absent, pas
    /// connecté ou muet : une phrase qui le dit, aucune liste.
    ///
    /// # Errors
    ///
    /// [`AppError::StorageUnavailable`] si les préférences ne se lisent pas.
    pub fn list(&self) -> Result<ServersListing, AppError> {
        let allowed = self.preferences.allowed_servers(self.assistant())?;
        let known = match self.source {
            Source::Claude(claude) => claude_servers(claude),
            Source::Codex(codex) => codex_servers(codex),
        };
        Ok(match known {
            Ok(known) => ServersListing::Listed(listed_servers(known, &allowed)),
            Err(reason) => ServersListing::Unavailable(reason),
        })
    }

    /// Les serveurs que l'utilisateur a permis ; aucun tant qu'il n'en a pas coché.
    ///
    /// # Errors
    ///
    /// [`AppError::StorageUnavailable`] si les préférences ne se lisent pas.
    pub fn allowed(&self) -> Result<Vec<ServerName>, AppError> {
        Ok(self.preferences.allowed_servers(self.assistant())?)
    }

    /// Permet le serveur nommé `name` : l'assistant peut se servir de tous ses outils dès le message
    /// suivant. Sans effet s'il l'est déjà.
    ///
    /// # Errors
    ///
    /// [`AppError::InvalidServerName`] si `name` n'est pas un nom de serveur,
    /// [`AppError::StorageUnavailable`] si les préférences ne se lisent ou ne s'écrivent pas.
    pub fn allow(&self, name: &str) -> Result<(), AppError> {
        let name = parsed(name)?;
        let mut allowed = self.preferences.allowed_servers(self.assistant())?;
        if allowed.contains(&name) {
            return Ok(());
        }
        allowed.push(name);
        Ok(self
            .preferences
            .save_allowed_servers(self.assistant(), &allowed)?)
    }

    /// Ne permet plus le serveur nommé `name` : l'assistant ne le voit plus dès le message suivant.
    /// Sans effet s'il n'était pas permis.
    ///
    /// # Errors
    ///
    /// [`AppError::InvalidServerName`] si `name` n'est pas un nom de serveur,
    /// [`AppError::StorageUnavailable`] si les préférences ne se lisent ou ne s'écrivent pas.
    pub fn disallow(&self, name: &str) -> Result<(), AppError> {
        let name = parsed(name)?;
        let allowed = self.preferences.allowed_servers(self.assistant())?;
        if !allowed.contains(&name) {
            return Ok(());
        }
        let remaining: Vec<ServerName> = allowed.into_iter().filter(|kept| *kept != name).collect();
        Ok(self
            .preferences
            .save_allowed_servers(self.assistant(), &remaining)?)
    }
}

fn parsed(name: &str) -> Result<ServerName, AppError> {
    ServerName::new(name).ok_or_else(|| AppError::InvalidServerName(name.trim().to_owned()))
}

#[cfg(test)]
#[path = "mcp_servers_tests.rs"]
mod tests;
