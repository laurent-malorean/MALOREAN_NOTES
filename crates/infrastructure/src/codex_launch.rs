//! Ce que l'application demande à `codex app-server` pour un tour (fiche 0176) : les options du
//! lancement, la conversation commencée ou continuée avec ses réglages propres (serveurs MCP de
//! l'utilisateur fermés, fonctions qui agissent hors des notes fermées, serveur de l'application
//! permis outil par outil), et le message du tour. Rien n'est écrit dans la configuration de
//! l'utilisateur : tout passe par ces demandes.

use domain::app_tools::{APP_TOOLS_SERVER, AppTool, AppToolsKey};
use domain::claude::ConversationId;
use domain::codex::CodexTurnSettings;
use serde_json::{Map, Value, json};

use crate::claude_code_cli::AppToolsRelay;
use crate::claude_launch::effort_level;
use crate::mcp_relay::RELAY_OPTION;

/// Les options du lancement : aucune commande lancée à la fin d'un tour, aucune consigne
/// `AGENTS.md` lue parmi les notes ; puis le protocole sur l'entrée et la sortie.
pub(crate) const LAUNCH: [&str; 5] = [
    "-c",
    "notify=[]",
    "-c",
    "project_doc_max_bytes=0",
    "app-server",
];

/// Les fonctions de Codex fermées : celles qui agissent hors des notes (commandes, connecteurs,
/// greffons, contrôle de l'ordinateur et du navigateur, images, mémoires, objectifs, crochets).
pub(crate) const CLOSED_FEATURES: [&str; 12] = [
    "apps",
    "plugins",
    "shell_tool",
    "unified_exec",
    "view_image",
    "computer_use",
    "browser_use",
    "in_app_browser",
    "image_generation",
    "memories",
    "goals",
    "hooks",
];

/// Le nom du client que l'application donne à Codex.
pub(crate) const CLIENT: &str = "malorean-notes";

/// Une demande du protocole, numérotée `id`.
pub(crate) fn request(id: u64, method: &str, params: Value) -> Value {
    json!({"id": id, "method": method, "params": params})
}

/// La présentation de l'application, première demande de chaque lancement.
pub(crate) fn initialize(id: u64) -> Value {
    request(
        id,
        "initialize",
        json!({"clientInfo": {"name": CLIENT, "version": env!("CARGO_PKG_VERSION")}}),
    )
}

/// L'annonce qui suit la réponse à la présentation.
pub(crate) fn initialized() -> Value {
    json!({"method": "initialized"})
}

/// Les noms des serveurs MCP de l'utilisateur, d'après la réponse à `config/read`.
pub(crate) fn user_servers(config: &Value) -> Vec<String> {
    config["config"]["mcp_servers"]
        .as_object()
        .map(|servers| servers.keys().cloned().collect())
        .unwrap_or_default()
}

/// Le serveur de l'application joint par le relais avec la clé du tour, chacun de ses outils
/// permis par son nom (sans cela, Codex refuse de l'appeler).
fn app_server(relay: &AppToolsRelay, key: &AppToolsKey) -> Value {
    let tools: Map<String, Value> = AppTool::ALL
        .iter()
        .map(|tool| (tool.name().to_owned(), json!({"approval_mode": "approve"})))
        .collect();
    json!({
        "enabled": true,
        "command": relay.program,
        "args": [RELAY_OPTION, relay.socket, key.as_str()],
        "tools": tools,
    })
}

/// Les réglages propres à la conversation : chaque serveur de l'utilisateur fermé, le serveur
/// de l'application ouvert si `app` le décrit, les fonctions de [`CLOSED_FEATURES`] fermées, le
/// web en direct.
fn thread_config(servers: &[String], app: Option<Value>) -> Value {
    let mut described: Map<String, Value> = servers
        .iter()
        .map(|name| (name.clone(), json!({"enabled": false})))
        .collect();
    if let Some(app) = app {
        described.insert(APP_TOOLS_SERVER.to_owned(), app);
    }
    let features: Map<String, Value> = CLOSED_FEATURES
        .iter()
        .map(|feature| ((*feature).to_owned(), Value::Bool(false)))
        .collect();
    json!({"mcp_servers": described, "features": features, "web_search": "live"})
}

/// Ce qu'il faut pour commencer ou continuer la conversation d'un tour.
pub(crate) struct ThreadLaunch<'a> {
    pub(crate) workspace: &'a str,
    pub(crate) conversation: Option<&'a ConversationId>,
    pub(crate) settings: &'a CodexTurnSettings,
    /// Les serveurs MCP de l'utilisateur, à fermer.
    pub(crate) servers: &'a [String],
    /// Le relais et la clé du tour, si les outils de l'application sont offerts.
    pub(crate) tools: Option<(&'a AppToolsRelay, &'a AppToolsKey)>,
}

/// La demande `thread/start`, ou `thread/resume` pour une conversation continuée : écrire
/// seulement avec l'accord de l'application (`read-only`, `on-request`), et les réglages propres
/// à la conversation.
pub(crate) fn thread(id: u64, launch: &ThreadLaunch<'_>) -> Value {
    let mut params = json!({
        "cwd": launch.workspace,
        "sandbox": "read-only",
        "approvalPolicy": "on-request",
        "config": thread_config(
            launch.servers,
            launch.tools.map(|(relay, key)| app_server(relay, key)),
        ),
    });
    if let Some(model) = &launch.settings.model {
        params["model"] = json!(model.as_str());
    }
    let method = launch.conversation.map_or("thread/start", |conversation| {
        params["threadId"] = json!(conversation.as_str());
        "thread/resume"
    });
    request(id, method, params)
}

/// La demande `turn/start` : le message, le modèle et le niveau d'effort choisis.
pub(crate) fn turn(id: u64, thread: &str, settings: &CodexTurnSettings, message: &str) -> Value {
    let mut params = json!({
        "threadId": thread,
        "input": [{"type": "text", "text": message}],
    });
    if let Some(model) = &settings.model {
        params["model"] = json!(model.as_str());
    }
    if let Some(effort) = settings.effort {
        params["effort"] = json!(effort_level(effort));
    }
    request(id, "turn/start", params)
}

/// La réponse à une demande de modification de fichiers.
pub(crate) fn approval(id: &Value, accepted: bool) -> Value {
    let decision = if accepted { "accept" } else { "decline" };
    json!({"id": id, "result": {"decision": decision}})
}

/// La réponse à une demande que l'application ne connaît pas : refusée.
pub(crate) fn unknown(id: &Value) -> Value {
    json!({"id": id, "error": {"code": -32601, "message": "demande inconnue de l'application"}})
}

#[cfg(test)]
#[path = "codex_launch_tests.rs"]
mod tests;
