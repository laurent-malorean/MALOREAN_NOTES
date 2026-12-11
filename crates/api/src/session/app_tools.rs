//! Les outils de l'application offerts à Claude pendant un tour de la colonne Claude Code
//! (fiche 0040) : chaque tour a sa clé, que le relais présente ; une demande sans la clé du tour
//! en cours est refusée. Les outils passent par les cas d'usage, comme l'interface, et
//! n'agissent que dans l'espace de travail du tour, désigné par son nom.

mod agenda_12;
mod canvas;
mod canvas_changing;
mod catalog;
mod catalog_mind_map;
mod changing;
mod connection;
mod crm;
mod crm_budget;
mod crm_changing;
mod favorites;
mod folders;
mod in_out;
mod inbox;
mod mcp;
mod meaning;
mod mind_map;
mod reading;
mod reporting;
mod screen;
mod typed_arguments;
mod workspaces;

pub(super) use connection::Connection;
pub use screen::AppScreen;
pub(super) use screen::View;

use std::collections::HashMap;
use std::hash::{BuildHasher, Hasher, RandomState};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{MutexGuard, PoisonError};

use application::{WorkspaceName, with_correlation};
use domain::app_tool_part::AppToolPart;
use domain::app_tools::{AppTool, AppToolsKey};
use domain::assistant::{Assistant, HELD_BACK, WebWatch};
use domain::claude::ClaudeEvent;
use serde_json::Value;

use workspaces::Aim;

use super::Session;

/// L'espace de travail que vise un outil appelé sans le paramètre `workspace`.
#[derive(Debug, Clone)]
pub(super) enum Fallback {
    /// Celui du tour de la colonne Claude Code, qui doit encore être ouvert.
    Turn(WorkspaceName),
    /// Celui qui est ouvert chez l'utilisateur à l'instant de l'appel, s'il est autorisé pour les
    /// IA (une IA branchée, fiche 0074).
    Opened,
}

/// Ce que les outils visent : l'espace de travail par défaut, désigné par son nom.
#[derive(Debug, Clone)]
pub(super) struct ToolsScope {
    fallback: Fallback,
}

/// Ce que les outils savent du tour en cours d'un assistant : sa clé, ce qu'il vise, et le
/// garde-fou du web que l'application tient elle-même pour lui (Codex : fiche 0176 ; Claude Code
/// a ses crochets, fiche 0032).
#[derive(Debug, Clone)]
pub(super) struct ToolsTurn {
    key: AppToolsKey,
    scope: ToolsScope,
    watch: Option<WebWatch>,
}

/// Les outils ouverts pour un tour d'un assistant ; lâchés à la fin du tour, ils se referment.
pub(super) struct OpenTools<'a> {
    session: &'a Session,
    assistant: Assistant,
    key: AppToolsKey,
}

impl OpenTools<'_> {
    /// La clé du tour, à donner à Claude Code.
    pub(super) const fn key(&self) -> &AppToolsKey {
        &self.key
    }
}

impl Drop for OpenTools<'_> {
    fn drop(&mut self) {
        self.session.tools_turns().remove(&self.assistant);
    }
}

/// Ce que l'application répond à une demande sans la clé du tour en cours.
const TURN_KEY_REFUSED: &str = "key refused: the tools of MALOREAN Notes only serve during a \
     turn of the Claude Code or Codex column";

/// Les clés déjà tirées : chacune hache un nombre différent.
static KEYS_DRAWN: AtomicU64 = AtomicU64::new(0);

/// Une clé neuve, que personne ne peut deviner : 128 bits tirés de clés de hachage choisies au
/// hasard par le système pour ce programme.
fn new_key() -> AppToolsKey {
    let part = || {
        let mut hasher = RandomState::new().build_hasher();
        hasher.write_u64(KEYS_DRAWN.fetch_add(1, Ordering::Relaxed));
        hasher.finish()
    };
    let key = format!("{:016x}{:016x}", part(), part());
    AppToolsKey::new(key).unwrap_or_else(|| unreachable!("une clé de 32 chiffres n'est pas vide"))
}

/// Le texte d'un argument que l'outil exige.
fn required<'a>(arguments: &'a Value, field: &str) -> Result<&'a str, String> {
    optional(arguments, field).ok_or_else(|| format!("`{field}` is missing"))
}

/// Le texte d'un argument que l'outil n'exige pas, s'il est donné et non vide.
fn optional<'a>(arguments: &'a Value, field: &str) -> Option<&'a str> {
    arguments[field]
        .as_str()
        .filter(|text| !text.trim().is_empty())
}

/// Le texte d'un argument que l'outil exige, vide permis : la racine d'un espace de travail est
/// le chemin vide, et un nom vide reçoit le message de l'interface.
fn given<'a>(arguments: &'a Value, field: &str) -> Result<&'a str, String> {
    arguments[field]
        .as_str()
        .ok_or_else(|| format!("`{field}` is missing"))
}

/// Ce que rend un outil, écrit pour Claude.
fn written(value: &impl serde::Serialize) -> Result<String, String> {
    serde_json::to_string(value).map_err(|error| error.to_string())
}

impl Session {
    fn tools_turns(&self) -> MutexGuard<'_, HashMap<Assistant, ToolsTurn>> {
        self.tools_turns
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
    }

    /// Ouvre les outils de l'application pour un tour de Claude Code dans l'espace de travail
    /// `workspace` ; rien si un tour de Claude Code les tient déjà (le tour sera refusé). Pour les
    /// tests : un tour passe par [`Session::play_assistant_turn`].
    #[cfg(test)]
    pub(super) fn open_tools(&self, workspace: WorkspaceName) -> Option<OpenTools<'_>> {
        self.open_tools_for(Assistant::ClaudeCode, workspace, None)
    }

    /// Ouvre les outils de l'application pour un tour de `assistant` dans l'espace de travail
    /// `workspace`, gardés par `watch` si l'application tient le garde-fou du web de ce tour ; rien
    /// si un tour du même assistant les tient déjà. Chaque assistant a son tour et sa clé.
    pub(super) fn open_tools_for(
        &self,
        assistant: Assistant,
        workspace: WorkspaceName,
        watch: Option<WebWatch>,
    ) -> Option<OpenTools<'_>> {
        let mut turns = self.tools_turns();
        if turns.contains_key(&assistant) {
            return None;
        }
        let key = new_key();
        turns.insert(
            assistant,
            ToolsTurn {
                key: key.clone(),
                scope: ToolsScope {
                    fallback: Fallback::Turn(workspace),
                },
                watch,
            },
        );
        Some(OpenTools {
            session: self,
            assistant,
            key,
        })
    }

    /// Le garde-fou du web du tour de `assistant` suit un événement de ce tour.
    pub(super) fn follow_tools_turn(&self, assistant: Assistant, event: &ClaudeEvent) {
        if let Some(watch) = self
            .tools_turns()
            .get_mut(&assistant)
            .and_then(|turn| turn.watch.as_mut())
        {
            watch.follow(event);
        }
    }

    /// La réponse à une ligne du protocole MCP reçue avec la clé `key`, s'il en faut une : les
    /// outils ne répondent qu'à la clé du tour en cours.
    #[must_use]
    pub fn answer_app_tools(&self, key: &str, line: &str) -> Option<String> {
        // Chaque ligne du protocole est une action : ses événements portent un même numéro (fiche 0167).
        with_correlation(|| self.answer_in_action(key, line))
    }

    fn answer_in_action(&self, key: &str, line: &str) -> Option<String> {
        let turn = self
            .tools_turns()
            .values()
            .find(|turn| turn.key.as_str() == key)
            .cloned();
        match turn {
            Some(turn) => mcp::answer(line, None, |tool, arguments| {
                // Le garde-fou du web que l'application tient pour ce tour retient ce qui change
                // une note, avec le même texte que les crochets de Claude Code.
                let held =
                    tool.changes_notes() && turn.watch.as_ref().is_some_and(WebWatch::holds_back);
                let outcome = if held {
                    Err(HELD_BACK.to_owned())
                } else {
                    self.call_tool(&turn.scope, tool, arguments)
                };
                if outcome.is_err() {
                    // Le refus dit à l'IA ce qui a manqué ; le journal ne garde que l'outil.
                    tracing::info!(operation = tool.name(), result = "refused", "outil refusé");
                }
                outcome
            }),
            None => {
                tracing::warn!(
                    operation = "app-tools",
                    result = "refused-key",
                    "demande aux outils sans la clé du tour en cours"
                );
                mcp::answer(line, Some(TURN_KEY_REFUSED), |_, _| {
                    unreachable!("demande refusée")
                })
            }
        }
    }

    /// Joue un outil, dans l'espace de travail que vise l'appel (fiche 0074) : celui que nomme
    /// `workspace` s'il est autorisé pour les IA, sinon celui par défaut du tour ou de l'IA.
    fn call_tool(&self, scope: &ToolsScope, tool: AppTool, arguments: &Value) -> mcp::ToolOutcome {
        if !tool.aims_at_a_workspace() {
            return self.tool_list_workspaces();
        }
        match self.aim_of(scope, arguments)? {
            Aim::Opened => self.play_tool(tool, arguments),
            Aim::Elsewhere(name) => {
                if tool.uses_screen() {
                    return Err(format!(
                        "`{}` speaks of the user's screen: it only aims at the workspace open \
                         on their side",
                        tool.name()
                    ));
                }
                self.in_background_workspace(&name, || self.play_tool(tool, arguments))
            }
        }
    }

    /// Joue un outil dans l'espace de travail que `Session::opened` désigne en ce moment.
    fn play_tool(&self, tool: AppTool, arguments: &Value) -> mcp::ToolOutcome {
        if tool.changes_a_crm() {
            return self.call_crm_tool(tool, arguments);
        }
        if tool == AppTool::FindOrCreateReporting {
            return self.tool_find_or_create_reporting(arguments);
        }
        if tool == AppTool::AddReportingEntry {
            return self.tool_add_reporting_entry(arguments);
        }
        if tool.part() == AppToolPart::InOut {
            return self.call_in_out_tool(tool, arguments);
        }
        if tool == AppTool::AddToInbox {
            return self.tool_add_to_inbox(arguments);
        }
        if tool.changes_notes() {
            return self.call_changing_tool(tool, arguments);
        }
        match tool {
            AppTool::SearchNotes => self.tool_search_notes(arguments),
            AppTool::SearchByMeaning => self.tool_search_by_meaning(arguments),
            AppTool::ListTags => written(&self.list_tags().map_err(|e| e.message)?),
            AppTool::ListFolders => self.tool_list_folders(),
            AppTool::LinkingNotes => self.tool_linking_notes(arguments),
            AppTool::ReadNote => self.tool_read_note(arguments),
            AppTool::ReadMindMap => self.tool_read_mind_map(arguments),
            AppTool::ReadCanvas => self.tool_read_canvas(arguments),
            AppTool::ReadCrm => self.tool_read_crm(arguments),
            AppTool::ReadAgenda12 => self.tool_read_agenda_12(arguments),
            AppTool::ListTemplates => self.tool_list_templates(),
            AppTool::ListFavorites => self.tool_list_favorites(),
            AppTool::ViewedNote => self.tool_viewed_note(),
            AppTool::ShowNote => self.tool_show_note(arguments),
            AppTool::ListVersions => self.tool_list_versions(arguments),
            AppTool::ReadVersion => {
                let (path, version) = (
                    required(arguments, "path")?,
                    required(arguments, "version")?,
                );
                self.read_version(path, version).map_err(|e| e.message)
            }
            _ => unreachable!("un outil qui change une note est joué à part"),
        }
    }
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod correlation_tests;

#[cfg(test)]
mod agenda_12_tests;

#[cfg(test)]
mod edge_space_tests;

#[cfg(test)]
mod canvas_catalog_tests;

#[cfg(test)]
mod favorites_tests;

#[cfg(test)]
mod canvas_changing_tests;

#[cfg(test)]
mod canvas_creating_tests;

#[cfg(test)]
mod canvas_reading_tests;

#[cfg(test)]
mod canvas_tags_tests;

#[cfg(test)]
mod canvas_unknown_tests;

#[cfg(test)]
mod attachment_case_tests;
#[cfg(test)]
mod changing_tests;

#[cfg(test)]
mod crm_actions_tests;

#[cfg(test)]
mod documentation_tests;

#[cfg(test)]
mod crm_catalog_tests;

#[cfg(test)]
mod crm_limits_tests;

#[cfg(test)]
mod crm_moving_tests;

#[cfg(test)]
mod crm_reading_tests;

#[cfg(test)]
mod crm_records_tests;

#[cfg(test)]
mod crm_tags_tests;

#[cfg(test)]
mod crm_trash_tests;

#[cfg(test)]
mod crm_tests;

#[cfg(test)]
mod folders_case_tests;
#[cfg(test)]
mod folders_reserved_tests;
#[cfg(test)]
mod folders_tests;

#[cfg(test)]
mod reading_tests;

#[cfg(test)]
mod reporting_entry_tests;

#[cfg(test)]
mod reporting_tests;

#[cfg(test)]
mod in_out_tests;

#[cfg(test)]
mod inbox_tests;

#[cfg(test)]
mod renaming_tests;

#[cfg(test)]
mod replacing_tests;

#[cfg(test)]
mod schema_tests;

#[cfg(test)]
mod screen_tests;

#[cfg(test)]
mod search_matches_tests;

#[cfg(test)]
mod templates_tests;

#[cfg(test)]
mod meaning_tests;

#[cfg(test)]
mod notebook_creating_tests;

#[cfg(test)]
mod mind_map_editing_tests;

#[cfg(test)]
mod mind_map_moving_tests;

#[cfg(test)]
mod mind_map_tests;

#[cfg(test)]
mod mind_map_text_tests;

#[cfg(test)]
mod typed_arguments_tests;

#[cfg(test)]
mod workspaces_tests;
