//! Les annonces de `codex app-server` traduites en événements de la colonne, les mêmes que ceux
//! de Claude Code (fiche 0176) : une annonce donne zéro, un ou plusieurs événements. Une annonce
//! inconnue, ou sans ce qu'il faut, est ignorée : Codex évolue vite. Le lecteur retient la
//! conversation du tour, les sous-agents par leur conversation, et les fichiers de chaque
//! modification, que l'application accepte ou refuse.

use std::collections::HashMap;
use std::path::PathBuf;
use std::time::Duration;

use domain::app_tools::{APP_TOOLS_SERVER, AppTool};
use domain::assistant::{FileChangeDecision, HELD_BACK};
use domain::claude::{
    ActionId, ActionKind, ActionOutcome, AgentState, ClaudeAction, ClaudeEvent, ContextFill,
    ConversationId, LimitPeriod, TurnOutcome, TurnSummary, UsageLimits, UsageWindow,
};
use serde_json::Value;

/// Les périodes de la limite d'utilisation, par leur durée en minutes.
const PERIODS: [(u64, LimitPeriod); 2] = [(300, LimitPeriod::Session), (10_080, LimitPeriod::Week)];

/// Un sous-agent : l'action qui l'a lancé, ses jetons et ses actions.
#[derive(Debug)]
struct SubAgent {
    action: ActionId,
    tokens: u64,
    actions: u32,
}

/// Le lecteur des annonces d'un tour.
#[derive(Debug, Default)]
pub(crate) struct CodexReader {
    /// La conversation du tour.
    conversation: Option<String>,
    /// Les sous-agents, par leur conversation.
    sub_agents: HashMap<String, SubAgent>,
    /// Chaque modification de fichiers en cours : un fichier par action, avec sa cible de
    /// renommage s'il y en a une.
    changes: HashMap<String, Vec<(ActionId, Vec<PathBuf>)>>,
    /// Les jetons de la conversation depuis son début, à la dernière requête.
    tokens: u64,
    /// Les jetons de la conversation au début du tour : ceux des tours d'avant.
    before: u64,
    /// Le tour de la conversation est fini.
    finished: bool,
}

fn text(value: &Value) -> Option<&str> {
    value.as_str()
}

fn action_id(value: &Value) -> Option<ActionId> {
    text(value).and_then(|id| ActionId::new(id).ok())
}

fn started(
    agent: Option<ActionId>,
    id: ActionId,
    kind: ActionKind,
    target: Option<String>,
) -> ClaudeEvent {
    ClaudeEvent::ActionStarted {
        agent,
        action: ClaudeAction { id, kind, target },
    }
}

fn finished(id: ActionId, succeeded: bool) -> ClaudeEvent {
    ClaudeEvent::ActionFinished {
        id,
        outcome: if succeeded {
            ActionOutcome::Succeeded
        } else {
            ActionOutcome::Failed
        },
    }
}

impl CodexReader {
    /// Le tour commence dans la conversation `thread` (réponse de `thread/start` ou
    /// `thread/resume`) : la conversation, et le modèle qui répond.
    pub(crate) fn started(&mut self, thread: &Value) -> Vec<ClaudeEvent> {
        let Some(conversation) = text(&thread["id"]).and_then(|id| ConversationId::new(id).ok())
        else {
            return Vec::new();
        };
        self.conversation = Some(conversation.as_str().to_owned());
        let model = text(&thread["model"]).map(|model| ClaudeEvent::ModelUsed(model.to_owned()));
        [ClaudeEvent::ConversationStarted(conversation)]
            .into_iter()
            .chain(model)
            .collect()
    }

    /// Le tour de la conversation est fini.
    pub(crate) const fn finished(&self) -> bool {
        self.finished
    }

    /// Les fichiers de la modification `item`, cibles de renommage comprises.
    pub(crate) fn change_paths(&self, item: &str) -> Vec<PathBuf> {
        self.changes
            .get(item)
            .into_iter()
            .flatten()
            .flat_map(|(_, paths)| paths.iter().cloned())
            .collect()
    }

    /// Ce qu'annonce le refus de la modification `item` : chacune de ses actions refusée (hors de
    /// l'espace de travail) ou retenue (garde-fou du web) ; rien si elle est acceptée.
    pub(crate) fn refused(&self, item: &str, decision: FileChangeDecision) -> Vec<ClaudeEvent> {
        let ids = self
            .changes
            .get(item)
            .into_iter()
            .flatten()
            .map(|(id, _)| id.clone());
        match decision {
            FileChangeDecision::Accept => Vec::new(),
            FileChangeDecision::Outside => {
                ids.map(|id| ClaudeEvent::ActionRefused { id }).collect()
            }
            FileChangeDecision::HeldBack => {
                ids.map(|id| ClaudeEvent::ChangeHeldBack { id }).collect()
            }
        }
    }

    /// Les événements d'une annonce de Codex.
    pub(crate) fn events_of(&mut self, value: &Value) -> Vec<ClaudeEvent> {
        let params = &value["params"];
        let thread = text(&params["threadId"]).unwrap_or_default();
        match text(&value["method"]) {
            Some("item/started") => self.item_started(thread, &params["item"]),
            Some("item/completed") => self.item_completed(thread, &params["item"]),
            Some("thread/tokenUsage/updated") => self.tokens_used(thread, &params["tokenUsage"]),
            Some("account/rateLimits/updated") => {
                usage_limits(&params["rateLimits"]).into_iter().collect()
            }
            Some("turn/started") if self.conversation.as_deref() == Some(thread) => {
                self.before = self.tokens;
                Vec::new()
            }
            Some("turn/completed") => self.turn_completed(thread, &params["turn"]),
            _ => Vec::new(),
        }
    }

    /// Le sous-agent auteur d'une annonce de la conversation `thread`, par l'action qui l'a lancé.
    fn agent(&self, thread: &str) -> Option<ActionId> {
        self.sub_agents
            .get(thread)
            .map(|agent| agent.action.clone())
    }

    fn item_started(&mut self, thread: &str, item: &Value) -> Vec<ClaudeEvent> {
        let agent = self.agent(thread);
        let Some(id) = action_id(&item["id"]) else {
            return Vec::new();
        };
        let events = match text(&item["type"]) {
            Some("mcpToolCall") => vec![started(agent, id, tool_kind(item), tool_target(item))],
            Some("fileChange") => self.file_change_started(agent, &id, item),
            Some("collabAgentToolCall") if text(&item["tool"]) == Some("spawnAgent") => {
                vec![started(
                    agent,
                    id,
                    ActionKind::SubAgent,
                    text(&item["prompt"]).map(str::to_owned),
                )]
            }
            _ => Vec::new(),
        };
        if let Some(sub_agent) = self.sub_agents.get_mut(thread) {
            let count = u32::try_from(events.len()).unwrap_or(u32::MAX);
            sub_agent.actions = sub_agent.actions.saturating_add(count);
        }
        events
    }

    /// Une modification de fichiers : une action par fichier, retenue avec ses chemins.
    fn file_change_started(
        &mut self,
        agent: Option<ActionId>,
        id: &ActionId,
        item: &Value,
    ) -> Vec<ClaudeEvent> {
        let mut kept = Vec::new();
        let mut events = Vec::new();
        for (index, change) in item["changes"].as_array().into_iter().flatten().enumerate() {
            let Some(path) = text(&change["path"]) else {
                continue;
            };
            let Ok(change_id) = ActionId::new(format!("{}:{index}", id.as_str())) else {
                continue;
            };
            let kind = if text(&change["kind"]["type"]) == Some("add") {
                ActionKind::Write
            } else {
                ActionKind::Edit
            };
            let mut paths = vec![PathBuf::from(path)];
            paths.extend(text(&change["kind"]["move_path"]).map(PathBuf::from));
            events.push(started(
                agent.clone(),
                change_id.clone(),
                kind,
                Some(path.to_owned()),
            ));
            kept.push((change_id, paths));
        }
        self.changes.insert(id.as_str().to_owned(), kept);
        events
    }

    fn item_completed(&mut self, thread: &str, item: &Value) -> Vec<ClaudeEvent> {
        let agent = self.agent(thread);
        let Some(id) = action_id(&item["id"]) else {
            return Vec::new();
        };
        let completed = text(&item["status"]) == Some("completed");
        match text(&item["type"]) {
            Some("agentMessage") => text(&item["text"])
                .filter(|said| !said.is_empty())
                .map(|said| ClaudeEvent::Message {
                    agent,
                    text: said.to_owned(),
                })
                .into_iter()
                .collect(),
            Some("mcpToolCall") => {
                let held = said_by_tool(item).any(|said| said.contains(HELD_BACK));
                let mut events = Vec::new();
                if held {
                    events.push(ClaudeEvent::ChangeHeldBack { id: id.clone() });
                }
                events.push(finished(id, completed && !held));
                events
            }
            Some("fileChange") => self
                .changes
                .get(id.as_str())
                .into_iter()
                .flatten()
                .map(|(change, _)| finished(change.clone(), completed))
                .collect(),
            Some("webSearch") => {
                let (kind, target) = web_action(item);
                vec![started(agent, id.clone(), kind, target), finished(id, true)]
            }
            Some("collabAgentToolCall") if text(&item["tool"]) == Some("spawnAgent") => {
                for child in item["receiverThreadIds"].as_array().into_iter().flatten() {
                    if let Some(child) = text(child) {
                        self.sub_agents.insert(
                            child.to_owned(),
                            SubAgent {
                                action: id.clone(),
                                tokens: 0,
                                actions: 0,
                            },
                        );
                    }
                }
                vec![finished(id, completed)]
            }
            _ => Vec::new(),
        }
    }

    /// Les jetons d'une requête : ceux de la conversation remplissent son contexte ; ceux d'un
    /// sous-agent sont gardés pour sa fin.
    fn tokens_used(&mut self, thread: &str, usage: &Value) -> Vec<ClaudeEvent> {
        let total = usage["total"]["totalTokens"].as_u64().unwrap_or(0);
        if let Some(sub_agent) = self.sub_agents.get_mut(thread) {
            sub_agent.tokens = total;
            return Vec::new();
        }
        if self.conversation.as_deref() != Some(thread) {
            return Vec::new();
        }
        self.tokens = total;
        let used = usage["last"]["totalTokens"].as_u64();
        let size = usage["modelContextWindow"]
            .as_u64()
            .filter(|size| *size > 0);
        used.zip(size)
            .map(|(used, size)| ClaudeEvent::ContextFilled(ContextFill { used, size }))
            .into_iter()
            .collect()
    }

    /// La fin d'un tour : celui de la conversation donne le bilan, celui d'un sous-agent sa fin.
    fn turn_completed(&mut self, thread: &str, turn: &Value) -> Vec<ClaudeEvent> {
        let status = text(&turn["status"]).unwrap_or_default();
        let duration = Duration::from_millis(turn["durationMs"].as_u64().unwrap_or(0));
        if let Some(sub_agent) = self.sub_agents.get(thread) {
            let state = match status {
                "completed" => AgentState::Done,
                "interrupted" => AgentState::Stopped,
                _ => AgentState::Failed,
            };
            return vec![ClaudeEvent::SubAgentFinished {
                id: sub_agent.action.clone(),
                state,
                duration,
                tokens: sub_agent.tokens,
                actions: sub_agent.actions,
            }];
        }
        if self.conversation.as_deref() != Some(thread) {
            return Vec::new();
        }
        self.finished = true;
        let outcome = if status == "completed" {
            TurnOutcome::Succeeded
        } else {
            TurnOutcome::Failed(text(&turn["error"]["message"]).unwrap_or(status).to_owned())
        };
        vec![ClaudeEvent::Summary(TurnSummary {
            outcome,
            duration,
            tokens: self.tokens.saturating_sub(self.before),
        })]
    }
}

/// Un outil d'un serveur MCP : celui de l'application par son nom, un autre « serveur · outil »,
/// et celui d'un connecteur du compte ChatGPT « application · action » (« Google Drive ·
/// search »).
fn tool_kind(item: &Value) -> ActionKind {
    let tool = text(&item["tool"]).unwrap_or_default();
    if text(&item["server"]) == Some(APP_TOOLS_SERVER) {
        AppTool::named(tool).map_or_else(|| ActionKind::Other(tool.to_owned()), ActionKind::AppTool)
    } else if let Some(app) = text(&item["appContext"]["appName"]) {
        let action = text(&item["appContext"]["actionName"]).unwrap_or(tool);
        ActionKind::Other(format!("{app} · {action}"))
    } else {
        let server = text(&item["server"]).unwrap_or_default();
        ActionKind::Other(format!("{server} · {tool}"))
    }
}

/// Ce que dit un outil à la fin de son appel : son erreur, et les textes de son résultat.
fn said_by_tool(item: &Value) -> impl Iterator<Item = &str> {
    let error = text(&item["error"]["message"]);
    let results = item["result"]["content"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|part| text(&part["text"]));
    error.into_iter().chain(results)
}

/// Ce que vise un outil de l'application, comme pour Claude.
fn tool_target(item: &Value) -> Option<String> {
    let ActionKind::AppTool(tool) = tool_kind(item) else {
        return None;
    };
    text(&item["arguments"][tool.target_field()?]).map(str::to_owned)
}

/// Une recherche sur le web, ou la lecture d'une page, avec ce qu'elle vise.
fn web_action(item: &Value) -> (ActionKind, Option<String>) {
    let action = &item["action"];
    if text(&action["type"]) == Some("openPage") {
        return (ActionKind::WebPage, text(&action["url"]).map(str::to_owned));
    }
    let query = text(&item["query"]).filter(|query| !query.is_empty());
    (ActionKind::WebSearch, query.map(str::to_owned))
}

/// La limite d'utilisation : chaque période connue annoncée, et si elle est atteinte.
fn usage_limits(limits: &Value) -> Option<ClaudeEvent> {
    let windows: Vec<UsageWindow> = ["primary", "secondary"]
        .iter()
        .filter_map(|name| {
            let window = &limits[name];
            let minutes = window["windowDurationMins"].as_u64()?;
            let (_, period) = PERIODS.iter().find(|(length, _)| *length == minutes)?;
            Some(UsageWindow {
                period: *period,
                percent: percent(window["usedPercent"].as_f64()?),
                resets_at: window["resetsAt"].as_u64()?,
            })
        })
        .collect();
    let reached = !limits["rateLimitReachedType"].is_null();
    (reached || !windows.is_empty())
        .then_some(ClaudeEvent::UsageLimits(UsageLimits { reached, windows }))
}

/// Un pourcentage arrondi.
///
/// Un flottant converti en entier sature : un pourcentage négatif donne 0.
#[expect(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "un pourcentage arrondi tient dans un u32 ; la conversion sature"
)]
fn percent(share: f64) -> u32 {
    share.round() as u32
}

#[cfg(test)]
#[path = "codex_stream_tests.rs"]
mod tests;
