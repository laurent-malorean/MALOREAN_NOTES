//! Codex piloté en arrière-plan (fiche 0176) : chaque tour lance `codex app-server` dans le
//! dossier de l'espace de travail, lui parle son protocole (une demande JSON par ligne sur son
//! entrée, une réponse ou une annonce par ligne sur sa sortie), répond à ses demandes de
//! modification de fichiers, et le ferme au `turn/completed` de la conversation.

use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::process::Stdio;

use application::{AssistantError, Codex, CodexAccount, CodexModelInfo, CodexStatus, CodexTurn};
use domain::assistant::{Assistant, FileChangeDecision, TurnId, WebWatch, file_change_decision};
use domain::claude::ClaudeEvent;
use domain::codex::CodexModel;
use domain::external_servers::{ExternalServer, ServerName};
use serde_json::{Value, json};

use crate::assistant_program::{AppToolsRelay, AssistantProgram};
use crate::claude_code_cli::claude_folders;
use crate::claude_server_access::neutral_folder;
use crate::codex_channel::{AFTER_STATUS_PAGES, Channel, answer, server_statuses};
use crate::codex_launch::{
    LAUNCH, ThreadLaunch, approval, codex_effort, initialize, initialized, request, thread, turn,
    unknown, user_servers,
};
use crate::codex_servers::{allowed_apps, external_servers};
use crate::codex_stream::CodexReader;
use crate::fs_confinement::is_inside;

/// Le nom du programme de Codex.
const PROGRAM: &str = "codex";

/// Le dossier où l'application ChatGPT range `codex`, hors du `PATH`.
const CHATGPT_FOLDER: &str = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin";

/// La variable du dossier de la configuration de Codex, transmise s'il y en a une.
const CODEX_HOME: &str = "CODEX_HOME";

/// Pourquoi un tour n'est pas allé jusqu'à son bilan quand `codex` s'est arrêté avant : ce qu'il a
/// dit sur sa sortie d'erreur le remplace s'il a dit quelque chose.
const ENDED: &str = "Codex s'est arrêté avant la fin du tour";

/// Le numéro de la demande des connecteurs branchés, pendant un tour (après la configuration,
/// avant la conversation).
const APPS_REQUEST: u64 = 5;

/// La demande de modification de fichiers, la seule à laquelle l'application répond.
const FILE_CHANGE_APPROVAL: &str = "item/fileChange/requestApproval";

/// Les dossiers où chercher `codex`, dans l'ordre : ceux de Claude Code (installations et
/// `PATH`), puis celui de l'application ChatGPT.
#[must_use]
pub fn codex_folders(home: Option<&Path>, path: Option<&OsStr>) -> Vec<PathBuf> {
    let mut folders = claude_folders(home, path);
    folders.push(PathBuf::from(CHATGPT_FOLDER));
    folders
}

/// Codex, par le programme `codex` installé sur le Mac.
#[derive(Debug)]
pub struct CodexAppServer {
    /// Le programme `codex`, un par tour en cours.
    program: AssistantProgram,
    /// Le relais des outils de l'application, s'ils peuvent être offerts.
    relay: Option<AppToolsRelay>,
}

impl CodexAppServer {
    /// Codex lancé par le programme rangé à `program`.
    #[must_use]
    pub fn new(program: impl Into<PathBuf>) -> Self {
        Self::from_candidates(vec![program.into()])
    }

    /// Codex lancé par le premier programme `codex` trouvé dans `folders`, cherché à chaque
    /// usage : installé après le lancement de l'application, il est trouvé.
    #[must_use]
    pub fn searching(folders: impl IntoIterator<Item = PathBuf>) -> Self {
        Self::from_candidates(
            folders
                .into_iter()
                .map(|folder| folder.join(PROGRAM))
                .collect(),
        )
    }

    fn from_candidates(candidates: Vec<PathBuf>) -> Self {
        Self {
            program: AssistantProgram::new(Assistant::Codex, CODEX_HOME, candidates),
            relay: None,
        }
    }

    /// Le même Codex, qui offre les outils de l'application aux tours qui portent une clé, par
    /// le relais `relay`.
    #[must_use]
    pub fn with_app_tools(mut self, relay: AppToolsRelay) -> Self {
        self.relay = Some(relay);
        self
    }

    /// Ferme le programme du tour, attend sa fin, et dit comment le tour s'est terminé :
    /// `failure` si le tour n'est pas allé jusqu'à son bilan.
    fn finish(
        &self,
        turn: TurnId,
        channel: Channel,
        failure: Option<String>,
    ) -> Result<(), AssistantError> {
        drop(channel);
        let reason = self.program.wait(Some(turn))?.reason;
        match failure {
            None => Ok(()),
            Some(failure) => {
                // Ce que `codex` a dit peut citer la conversation : le journal n'en garde rien.
                tracing::warn!(
                    operation = "run-codex",
                    result = "failed",
                    "le tour de Codex s'est terminé sans bilan"
                );
                let said = if failure == ENDED { reason } else { None };
                Err(AssistantError::Failed(
                    Assistant::Codex,
                    said.unwrap_or(failure),
                ))
            }
        }
    }

    /// Une courte session du protocole, hors des tours : présentation, puis la demande
    /// `method` ; rend sa réponse, rien si `codex` n'a pas répondu comme attendu.
    fn ask(&self, method: &str, params: Value) -> Result<Option<Value>, AssistantError> {
        Ok(self
            .ask_all(None, |channel| channel.call(2, &request(2, method, params)))?
            .and_then(Result::ok))
    }

    /// Une courte session du protocole, hors des tours, lancée dans `folder` s'il y en a un :
    /// présentation, puis les demandes de `asked` ; rend ce qu'il rend, rien si `codex` n'a pas
    /// répondu à la présentation.
    fn ask_all<T>(
        &self,
        folder: Option<&Path>,
        asked: impl FnOnce(&mut Channel) -> Option<T>,
    ) -> Result<Option<T>, AssistantError> {
        let mut child = self
            .program
            .piped(|command| {
                command.arg(LAUNCH[LAUNCH.len() - 1]).stderr(Stdio::null());
                if let Some(folder) = folder {
                    command.current_dir(folder);
                }
            })?
            .spawn()
            .map_err(|_| AssistantError::Missing(Assistant::Codex))?;
        let (Some(input), Some(output)) = (child.stdin.take(), child.stdout.take()) else {
            unreachable!("l'entrée et la sortie sont demandées en tuyaux")
        };
        let mut channel = Channel::new(input, output);
        let answered = channel
            .call(1, &initialize(1))
            .and_then(Result::ok)
            .and_then(|_| {
                channel.send(&initialized());
                asked(&mut channel)
            });
        drop(channel);
        #[expect(
            clippy::unused_result_ok,
            reason = "la réponse est déjà lue ; la fin du programme n'apporte rien de plus"
        )]
        child.wait().ok();
        Ok(answered)
    }

    /// La modification de fichiers `item` demandée par Codex : acceptée seulement si chacun de
    /// ses fichiers est dans l'espace de travail et si le garde-fou du web ne la retient pas.
    fn decide(
        reader: &CodexReader,
        workspace: &Path,
        item: &str,
        watch: &WebWatch,
    ) -> FileChangeDecision {
        let paths = reader.change_paths(item);
        let all_inside = !paths.is_empty()
            && paths
                .iter()
                .all(|path| is_inside(workspace, &workspace.join(path)).unwrap_or(false));
        file_change_decision(all_inside, watch)
    }
}

impl Codex for CodexAppServer {
    fn status(&self) -> CodexStatus {
        match self.ask("account/read", json!({"refreshToken": false})) {
            Err(_) => CodexStatus::Missing,
            Ok(None) => CodexStatus::Failed,
            Ok(Some(read)) => match read.get("account") {
                Some(Value::Null) => CodexStatus::LoggedOut,
                Some(account) => CodexStatus::Ready(CodexAccount {
                    email: account["email"].as_str().map(str::to_owned),
                    plan: account["planType"].as_str().map(str::to_owned),
                }),
                None => CodexStatus::Failed,
            },
        }
    }

    fn models(&self) -> Result<Vec<CodexModelInfo>, AssistantError> {
        let listed = self.ask("model/list", json!({}))?.ok_or_else(|| {
            AssistantError::Failed(
                Assistant::Codex,
                "Codex n'a pas donné ses modèles".to_owned(),
            )
        })?;
        Ok(listed["data"]
            .as_array()
            .into_iter()
            .flatten()
            .filter(|model| model["hidden"] != Value::Bool(true))
            .filter_map(|model| {
                let id = CodexModel::new(model["id"].as_str()?).ok()?;
                let label = model["displayName"]
                    .as_str()
                    .unwrap_or(id.as_str())
                    .to_owned();
                let efforts = model["supportedReasoningEfforts"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|effort| codex_effort(effort["reasoningEffort"].as_str()?))
                    .collect();
                Some(CodexModelInfo {
                    model: id,
                    label,
                    efforts,
                })
            })
            .collect())
    }

    fn external_servers(&self) -> Result<Vec<ExternalServer>, AssistantError> {
        let folder = neutral_folder();
        let workspace = folder.to_string_lossy().into_owned();
        let read = self.ask_all(Some(&folder), |channel| {
            let config = channel
                .call(2, &request(2, "config/read", json!({"cwd": workspace})))?
                .ok()?;
            let statuses = server_statuses(channel)?;
            let installed = channel
                .call(
                    AFTER_STATUS_PAGES,
                    &request(AFTER_STATUS_PAGES, "app/installed", json!({})),
                )
                .and_then(Result::ok)
                .unwrap_or_default();
            Some(external_servers(&config, &statuses, &installed))
        })?;
        read.ok_or_else(|| {
            AssistantError::Failed(
                Assistant::Codex,
                "Codex n'a pas donné la liste de ses serveurs MCP".to_owned(),
            )
        })
    }

    fn log_out(&self) -> Result<(), AssistantError> {
        self.program.log_out(&["logout"])
    }

    fn log_in(&self, on_address: &mut dyn FnMut(&str)) -> Result<(), AssistantError> {
        self.program.log_in(&["login"], on_address)
    }

    fn send(
        &self,
        CodexTurn {
            id,
            workspace,
            conversation,
            settings,
            tools,
            servers,
        }: CodexTurn<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), AssistantError> {
        let folder = Path::new(workspace.as_str());
        if !folder.is_dir() {
            return Err(AssistantError::Failed(
                Assistant::Codex,
                format!("l'espace de travail {} est introuvable", workspace.as_str()),
            ));
        }
        let (input, output) = self.program.launch(Some(id), |command| {
            command
                .args(LAUNCH)
                .current_dir(folder)
                .stderr(Stdio::piped());
        })?;
        self.program.read_reason(id);
        let mut channel = Channel::new(input, output);
        let failure = self.converse(
            &mut channel,
            &ThreadContext {
                folder,
                conversation,
                settings,
                tools,
                servers,
            },
            message,
            on_event,
        );
        self.finish(id, channel, failure)
    }

    fn stop(&self, turn: Option<TurnId>) {
        self.program.stop(turn);
    }
}

/// Le tour à jouer, sans le message.
struct ThreadContext<'a> {
    folder: &'a Path,
    conversation: Option<&'a domain::claude::ConversationId>,
    settings: &'a domain::codex::CodexTurnSettings,
    tools: Option<&'a domain::app_tools::AppToolsKey>,
    /// Les serveurs MCP extérieurs permis.
    servers: &'a [ServerName],
}

impl CodexAppServer {
    /// Présente l'application, lit les serveurs MCP de l'utilisateur, puis commence ou continue
    /// la conversation du tour ; rend la conversation, ou pourquoi elle ne l'est pas.
    fn open(&self, channel: &mut Channel, context: &ThreadContext<'_>) -> Result<Value, String> {
        let workspace = context.folder.to_string_lossy();
        let prepared = channel.call(1, &initialize(1)).and_then(|introduced| {
            introduced.ok()?;
            channel.send(&initialized());
            channel.call(2, &request(2, "config/read", json!({"cwd": workspace})))
        });
        let servers = prepared
            .ok_or_else(|| ENDED.to_owned())?
            .map(|config| user_servers(&config))
            .unwrap_or_default();
        // Les connecteurs du compte ChatGPT permis se retrouvent par leur nom parmi ceux branchés.
        let apps = if context
            .servers
            .iter()
            .any(|name| name.chatgpt_app().is_some())
        {
            let installed = channel
                .call(
                    APPS_REQUEST,
                    &request(APPS_REQUEST, "app/installed", json!({})),
                )
                .ok_or_else(|| ENDED.to_owned())?
                .unwrap_or_default();
            allowed_apps(&installed, context.servers)
        } else {
            Vec::new()
        };
        let launch = ThreadLaunch {
            workspace: &workspace,
            conversation: context.conversation,
            settings: context.settings,
            servers: &servers,
            allowed: context.servers,
            apps: &apps,
            tools: self.relay.as_ref().zip(context.tools),
        };
        let started = channel
            .call(3, &thread(3, &launch))
            .ok_or_else(|| ENDED.to_owned())??;
        Ok(started["thread"].clone())
    }

    /// Joue le tour sur `channel` jusqu'au bilan de la conversation ; rend pourquoi il n'y est
    /// pas allé, s'il n'y est pas allé.
    fn converse(
        &self,
        channel: &mut Channel,
        context: &ThreadContext<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Option<String> {
        let started = match self.open(channel, context) {
            Ok(started) => started,
            Err(failure) => return Some(failure),
        };
        let mut reader = CodexReader::default();
        let mut watch = WebWatch::new(context.settings.changes_after_web);
        reader
            .started(&started)
            .into_iter()
            .for_each(&mut *on_event);
        let Some(conversation) = started["id"].as_str() else {
            return Some("Codex n'a pas commencé la conversation".to_owned());
        };
        channel.send(&turn(4, conversation, context.settings, message));
        while let Some(value) = channel.next() {
            if let (Some(method), Some(id)) = (value["method"].as_str(), value.get("id")) {
                let reply = if method == FILE_CHANGE_APPROVAL {
                    let item = value["params"]["itemId"].as_str().unwrap_or_default();
                    let decision = Self::decide(&reader, context.folder, item, &watch);
                    reader
                        .refused(item, decision)
                        .into_iter()
                        .for_each(&mut *on_event);
                    approval(id, decision == FileChangeDecision::Accept)
                } else {
                    unknown(id)
                };
                channel.send(&reply);
            } else if value["id"] == json!(4) {
                if let Err(error) = answer(&value) {
                    return Some(error);
                }
            } else {
                for event in reader.events_of(&value) {
                    watch.follow(&event);
                    on_event(event);
                }
                if reader.finished() {
                    return None;
                }
            }
        }
        Some(ENDED.to_owned())
    }
}

#[cfg(test)]
#[path = "codex_app_server_tests.rs"]
mod tests;
