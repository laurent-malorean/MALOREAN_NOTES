//! Ce que l'application demande à `codex app-server` pour un tour (fiche 0176) : les options du
//! lancement, la conversation commencée ou continuée avec ses réglages propres (serveurs MCP de
//! l'utilisateur fermés, fonctions qui agissent hors des notes fermées, serveur de l'application
//! permis outil par outil), et le message du tour. Rien n'est écrit dans la configuration de
//! l'utilisateur : tout passe par ces demandes.

use domain::app_tools::{APP_TOOLS_SERVER, AppTool, AppToolsKey};
use domain::claude::ConversationId;
use domain::claude::Effort;
use domain::codex::{CodexEffort, CodexTurnSettings};
use domain::external_servers::ServerName;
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

/// Le nom que Codex donne au niveau d'effort « Ultra ».
const ULTRA: &str = "ultra";

/// Le nom que Codex donne au niveau d'effort `effort` (`low`… `max`, `ultra`).
pub(crate) const fn codex_effort_name(effort: CodexEffort) -> &'static str {
    match effort {
        CodexEffort::Common(common) => effort_level(common),
        CodexEffort::Ultra => ULTRA,
    }
}

/// Le niveau d'effort que Codex nomme `name` ; rien pour un nom que l'application ne connaît pas.
pub(crate) fn codex_effort(name: &str) -> Option<CodexEffort> {
    [
        Effort::Low,
        Effort::Medium,
        Effort::High,
        Effort::ExtraHigh,
        Effort::Max,
    ]
    .into_iter()
    .map(CodexEffort::Common)
    .chain([CodexEffort::Ultra])
    .find(|effort| codex_effort_name(*effort) == name)
}

/// L'accord donné d'office à un outil : Codex l'appelle sans rien demander.
const APPROVE: &str = "approve";

/// La fonction de Codex qui porte les connecteurs du compte ChatGPT.
const APPS: &str = "apps";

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

/// Les serveurs MCP de l'utilisateur, chacun avec sa description, d'après la réponse à
/// `config/read`.
pub(crate) fn user_servers(config: &Value) -> Map<String, Value> {
    config["config"]["mcp_servers"]
        .as_object()
        .cloned()
        .unwrap_or_default()
}

/// Ce que Codex reçoit d'un serveur de l'utilisateur : fermé, ou, s'il est permis, sa description
/// telle que Codex la donne, ouverte, chacun de ses outils permis d'office.
fn user_server(description: &Value, allowed: bool) -> Value {
    if !allowed {
        return json!({"enabled": false});
    }
    let mut opened = description.as_object().cloned().unwrap_or_default();
    opened.insert("enabled".to_owned(), Value::Bool(true));
    opened.insert("default_tools_approval_mode".to_owned(), json!(APPROVE));
    Value::Object(opened)
}

/// Le serveur de l'application joint par le relais avec la clé du tour, chacun de ses outils
/// permis par son nom (sans cela, Codex refuse de l'appeler).
fn app_server(relay: &AppToolsRelay, key: &AppToolsKey) -> Value {
    let tools: Map<String, Value> = AppTool::ALL
        .iter()
        .map(|tool| (tool.name().to_owned(), json!({"approval_mode": APPROVE})))
        .collect();
    json!({
        "enabled": true,
        "command": relay.program,
        "args": [RELAY_OPTION, relay.socket, key.as_str()],
        "tools": tools,
    })
}

/// Les réglages propres à la conversation : chaque serveur de l'utilisateur fermé sauf ceux
/// permis, le serveur de l'application ouvert si `app` le décrit, les fonctions de
/// [`CLOSED_FEATURES`] fermées (sauf les connecteurs du compte ChatGPT s'il y en a de permis : alors
/// seuls ceux-là sont ouverts), le web en direct.
fn thread_config(launch: &ThreadLaunch<'_>, app: Option<Value>) -> Value {
    let mut described: Map<String, Value> = launch
        .servers
        .iter()
        .map(|(name, description)| {
            // Un serveur de l'utilisateur au nom de celui de l'application n'est jamais ouvert.
            let allowed = name != APP_TOOLS_SERVER
                && ServerName::new(name).is_some_and(|name| launch.allowed.contains(&name));
            (name.clone(), user_server(description, allowed))
        })
        .collect();
    if let Some(app) = app {
        described.insert(APP_TOOLS_SERVER.to_owned(), app);
    }
    let opens_apps = !launch.apps.is_empty();
    let features: Map<String, Value> = CLOSED_FEATURES
        .iter()
        .map(|feature| {
            let open = opens_apps && *feature == APPS;
            ((*feature).to_owned(), Value::Bool(open))
        })
        .collect();
    let mut config = json!({"mcp_servers": described, "features": features, "web_search": "live"});
    if opens_apps {
        let mut apps: Map<String, Value> = launch
            .apps
            .iter()
            .map(|id| {
                (
                    id.clone(),
                    json!({"enabled": true, "default_tools_approval_mode": APPROVE}),
                )
            })
            .collect();
        apps.insert("_default".to_owned(), json!({"enabled": false}));
        config[APPS] = Value::Object(apps);
    }
    config
}

/// Ce qu'il faut pour commencer ou continuer la conversation d'un tour.
pub(crate) struct ThreadLaunch<'a> {
    pub(crate) workspace: &'a str,
    pub(crate) conversation: Option<&'a ConversationId>,
    pub(crate) settings: &'a CodexTurnSettings,
    /// Les serveurs MCP de l'utilisateur, avec leur description : fermés, sauf ceux permis.
    pub(crate) servers: &'a Map<String, Value>,
    /// Les serveurs MCP extérieurs que l'utilisateur a permis à Codex.
    pub(crate) allowed: &'a [ServerName],
    /// Les identifiants des connecteurs du compte ChatGPT permis : les seuls ouverts.
    pub(crate) apps: &'a [String],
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
            launch,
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
        params["effort"] = json!(codex_effort_name(effort));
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
