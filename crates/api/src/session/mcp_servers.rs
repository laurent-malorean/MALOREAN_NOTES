//! Les serveurs MCP extérieurs des colonnes Claude Code et Codex, vus depuis l'interface (fiches
//! 0105 et 0176) : la liste que l'assistant connaît avec les serveurs cochés, cocher et décocher.
//! Une seule règle ; chaque assistant a son choix.

use application::use_cases::McpServers;
use application::{ClaudeCode, Codex};
use domain::external_servers::ServerName;

use super::Session;
use crate::{ApiError, McpServersItem};

impl Session {
    pub(super) fn mcp_servers_use_case(&self) -> McpServers<'_> {
        McpServers::new(
            self.claude
                .as_deref()
                .map(|claude| claude as &dyn ClaudeCode),
            &*self.preferences,
        )
    }

    /// Les serveurs MCP extérieurs que Claude Code connaît, avec leur état et ceux que l'utilisateur
    /// a cochés. La lecture peut durer plus de dix secondes (Claude Code vérifie chaque serveur) :
    /// à ne jamais faire sur le fil principal. Claude Code absent ou pas connecté : une phrase qui
    /// le dit, aucune liste.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si les préférences ne se lisent pas.
    pub fn mcp_servers(&self) -> Result<McpServersItem, ApiError> {
        Ok(self.mcp_servers_use_case().list()?.into())
    }

    /// Permet le serveur nommé `name` : Claude s'en sert dans la colonne Claude Code dès le message
    /// suivant. Sans effet s'il l'est déjà.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : nom invalide, préférences illisibles ou
    /// impossibles à écrire.
    pub fn allow_mcp_server(&self, name: &str) -> Result<(), ApiError> {
        Ok(self.mcp_servers_use_case().allow(name)?)
    }

    /// Ne permet plus le serveur nommé `name` : Claude ne le voit plus dès le message suivant. Sans
    /// effet s'il n'était pas permis.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : nom invalide, préférences illisibles ou
    /// impossibles à écrire.
    pub fn disallow_mcp_server(&self, name: &str) -> Result<(), ApiError> {
        Ok(self.mcp_servers_use_case().disallow(name)?)
    }

    /// Les serveurs permis à Claude, pour un tour.
    pub(super) fn allowed_mcp_servers(&self) -> Result<Vec<ServerName>, ApiError> {
        Ok(self.mcp_servers_use_case().allowed()?)
    }

    fn codex_mcp_servers_use_case(&self) -> McpServers<'_> {
        McpServers::for_codex(
            self.codex.as_deref().map(|codex| codex as &dyn Codex),
            &*self.preferences,
        )
    }

    /// Les serveurs MCP extérieurs que Codex connaît (ceux de sa configuration et les connecteurs
    /// du compte ChatGPT), avec leur état et ceux que l'utilisateur a cochés pour Codex. À ne
    /// jamais lire sur le fil principal. Codex absent ou pas connecté : une phrase qui le dit,
    /// aucune liste.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si les préférences ne se lisent pas.
    pub fn codex_mcp_servers(&self) -> Result<McpServersItem, ApiError> {
        Ok(self.codex_mcp_servers_use_case().list()?.into())
    }

    /// Permet à Codex le serveur nommé `name`, dès le message suivant. Sans effet s'il l'est déjà.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : nom invalide, préférences illisibles ou
    /// impossibles à écrire.
    pub fn allow_codex_mcp_server(&self, name: &str) -> Result<(), ApiError> {
        Ok(self.codex_mcp_servers_use_case().allow(name)?)
    }

    /// Ne permet plus à Codex le serveur nommé `name`, dès le message suivant. Sans effet s'il
    /// n'était pas permis.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : nom invalide, préférences illisibles ou
    /// impossibles à écrire.
    pub fn disallow_codex_mcp_server(&self, name: &str) -> Result<(), ApiError> {
        Ok(self.codex_mcp_servers_use_case().disallow(name)?)
    }

    /// Les serveurs permis à Codex, pour un tour.
    pub(super) fn allowed_codex_mcp_servers(&self) -> Result<Vec<ServerName>, ApiError> {
        Ok(self.codex_mcp_servers_use_case().allowed()?)
    }
}
