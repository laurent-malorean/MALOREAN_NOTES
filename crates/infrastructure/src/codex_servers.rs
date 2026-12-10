//! Les serveurs MCP extérieurs de Codex (fiche 0176), d'après ses réponses : les serveurs de sa
//! configuration qu'il utilise lui-même (`config/read`), avec leur état (`mcpServerStatus/list`),
//! puis les connecteurs du compte ChatGPT branchés (`app/installed`). Fonctions pures : le
//! dialogue avec `codex app-server` est dans l'adaptateur.

use domain::app_tools::APP_TOOLS_SERVER;
use domain::external_servers::{ExternalServer, ServerName, ServerState};
use serde_json::Value;

/// Le serveur que Codex se donne pour porter les connecteurs du compte ChatGPT : ils sont listés
/// un par un, jamais lui.
const APPS_SERVER: &str = "codex_apps";

/// L'état d'un serveur d'après son entrée de `mcpServerStatus/list` ; sans entrée, il n'a pas pu
/// être vérifié : en échec.
fn state(status: Option<&Value>) -> ServerState {
    let Some(status) = status else {
        return ServerState::Failed;
    };
    let runtime = status["runtimeStatus"].as_str();
    if status["authStatus"] == "notLoggedIn" || runtime == Some("authenticationRequired") {
        ServerState::ToConnect
    } else if !status["toolsError"].is_null() || runtime == Some("failed") {
        ServerState::Failed
    } else {
        ServerState::Connected
    }
}

/// Les serveurs MCP extérieurs de Codex, dans l'ordre de ses réponses : chaque serveur de sa
/// configuration `config` qu'il n'a pas désactivé (sauf celui au nom du serveur de l'application),
/// avec son état lu dans `statuses` (les entrées de `mcpServerStatus/list`) ; puis chaque
/// connecteur branché de `installed` (la réponse à `app/installed`), « à connecter » s'il ne peut
/// pas être appelé. Les serveurs des greffons ne sont pas dans la configuration : ils n'y sont pas.
pub(crate) fn external_servers(
    config: &Value,
    statuses: &[Value],
    installed: &Value,
) -> Vec<ExternalServer> {
    let configured = config["config"]["mcp_servers"]
        .as_object()
        .into_iter()
        .flatten()
        .filter(|(name, description)| {
            name.as_str() != APP_TOOLS_SERVER
                && name.as_str() != APPS_SERVER
                && description["enabled"] != Value::Bool(false)
        })
        .filter_map(|(name, _)| {
            let status = statuses.iter().find(|status| status["name"] == **name);
            Some(ExternalServer {
                name: ServerName::new(name)?,
                state: state(status),
            })
        });
    let connectors = installed["apps"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|app| app["enabled"] != Value::Bool(false))
        .filter_map(|app| {
            Some(ExternalServer {
                name: ServerName::chatgpt_connector(app["runtimeName"].as_str()?)?,
                state: if app["callable"] == Value::Bool(true) {
                    ServerState::Connected
                } else {
                    ServerState::ToConnect
                },
            })
        });
    configured.chain(connectors).collect()
}

/// Les identifiants des connecteurs du compte ChatGPT de `installed` (la réponse à
/// `app/installed`) que `allowed` permet, par leur nom.
pub(crate) fn allowed_apps(installed: &Value, allowed: &[ServerName]) -> Vec<String> {
    installed["apps"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|app| {
            app["runtimeName"].as_str().is_some_and(|app_name| {
                allowed
                    .iter()
                    .any(|name| name.chatgpt_app() == Some(app_name.trim()))
            })
        })
        .filter_map(|app| app["id"].as_str().map(str::to_owned))
        .collect()
}

#[cfg(test)]
#[path = "codex_servers_tests.rs"]
mod tests;
