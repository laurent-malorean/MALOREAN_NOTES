//! Claude Code piloté en arrière-plan : chaque tour lance le programme `claude` dans le dossier
//! de l'espace de travail, lui écrit le message sur son entrée et lit son flux JSON ligne à ligne
//! (fiche 0032).

use std::borrow::Cow;
use std::ffi::OsStr;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{ChildStdout, Command, Stdio};
use std::sync::{Mutex, PoisonError};

use application::{AssistantError, ClaudeAccount, ClaudeCode, ClaudeStatus, ClaudeTurn};
use domain::app_tools::APP_TOOLS_SERVER;
use domain::assistant::{Assistant, TurnId};
use domain::claude::ChangesAfterWeb;
use domain::claude::ClaudeEvent;
use domain::external_servers::{ExternalServer, ServerName};
use serde_json::Value;

use crate::assistant_program::{AppToolsRelay, AssistantProgram, Ended, assistant_command};
use crate::claude_launch::{ARTIFACT_SWITCH, FORWARD_SUBAGENT_TEXT, Launch, arguments};
use crate::claude_server_access::{ServerAccess, list_servers, mcp_config};
use crate::claude_stream::StreamReader;
use crate::web_guard::{WebGuard, hook_settings};

/// Les options de `claude` dont l'application a besoin : si l'une manque à `claude --help`, ce
/// Claude Code est trop ancien et l'application le dit au lieu de le lancer pour rien.
pub(crate) const REQUIRED_OPTIONS: [&str; 14] = [
    "--output-format",
    "--verbose",
    "--resume",
    "--model",
    "--effort",
    "--tools",
    "--allowed-tools",
    "--disallowed-tools",
    "--append-system-prompt",
    "--permission-mode",
    "--strict-mcp-config",
    "--mcp-config",
    "--setting-sources",
    "--settings",
];

/// Ce que dit `claude --help` ; rien si le programme ne répond pas ou ne liste aucune option (on
/// ne peut alors rien en conclure).
fn help_of(program: &Path) -> Option<String> {
    let output = claude_command(program)
        .arg("--help")
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    let help = String::from_utf8_lossy(&output.stdout).into_owned();
    help.contains("--").then_some(help)
}

/// Les options nécessaires que ce `claude --help` ne connaît pas, dans l'ordre de la liste.
pub(crate) fn missing_options(help: &str) -> Vec<&'static str> {
    REQUIRED_OPTIONS
        .into_iter()
        .filter(|option| !help.contains(option))
        .collect()
}

/// Ce que Claude Code reçoit pour `message` : le message tel quel, précédé d'une espace s'il commence
/// par `/`, sans quoi Claude Code le prendrait pour une de ses commandes (fiche 0194).
fn never_a_command(message: &str) -> Cow<'_, str> {
    if message.starts_with('/') {
        Cow::Owned(format!(" {message}"))
    } else {
        Cow::Borrowed(message)
    }
}

/// Le nom du programme de Claude Code.
const PROGRAM: &str = "claude";

/// Les dossiers où l'installation de Claude Code range `claude`, partagés par tout le Mac.
const SHARED_FOLDERS: [&str; 2] = ["/opt/homebrew/bin", "/usr/local/bin"];

/// Les dossiers où l'installation de Claude Code range `claude`, dans le dossier personnel.
const HOME_FOLDERS: [&str; 2] = [".local/bin", ".claude/local"];

/// Ce que dit `claude auth status --json` : connecté ou non, et le compte. Jamais écrit dans le
/// journal (pas de forme de débogage).
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct AuthStatus {
    logged_in: bool,
    email: Option<String>,
    org_name: Option<String>,
}

/// `claude`, lancé avec les seules variables d'environnement gardées de l'application (fiche
/// 0032), et le dossier de sa configuration.
pub(crate) fn claude_command(program: &Path) -> Command {
    assistant_command(program, CONFIG_DIR)
}

/// La variable du dossier de la configuration de Claude Code, transmise s'il y en a une.
const CONFIG_DIR: &str = "CLAUDE_CONFIG_DIR";

/// Les dossiers où chercher `claude`, dans l'ordre : ceux où son installation le range, puis
/// ceux du `PATH` (une application ouverte depuis le Finder n'a pas celui du Terminal).
#[must_use]
pub fn claude_folders(home: Option<&Path>, path: Option<&OsStr>) -> Vec<PathBuf> {
    let shared = SHARED_FOLDERS.map(PathBuf::from);
    let personal = home
        .into_iter()
        .flat_map(|home| HOME_FOLDERS.map(|folder| home.join(folder)));
    let searched = path.into_iter().flat_map(std::env::split_paths);
    shared.into_iter().chain(personal).chain(searched).collect()
}

/// Le garde-fou du web d'un tour ; aucun si l'utilisateur a autorisé les modifications pour ce tour.
fn web_guard(
    changes: ChangesAfterWeb,
    access: &ServerAccess,
) -> Result<Option<WebGuard>, AssistantError> {
    match changes {
        ChangesAfterWeb::HeldBack => {
            WebGuard::with_servers(&access.prefixes)
                .map(Some)
                .map_err(|_| {
                    AssistantError::Failed(
                        Assistant::ClaudeCode,
                        "le garde-fou du web n'a pas pu être posé".to_owned(),
                    )
                })
        }
        ChangesAfterWeb::Allowed => Ok(None),
    }
}

/// Claude Code, par le programme `claude` installé sur le Mac.
#[derive(Debug)]
pub struct ClaudeCodeCli {
    /// Le programme `claude`, un par tour en cours.
    program: AssistantProgram,
    /// Le relais des outils de l'application, s'ils peuvent être offerts.
    relay: Option<AppToolsRelay>,
    /// Les noms des serveurs MCP que Claude Code connaissait à la dernière lecture de la liste :
    /// ce que Claude ne doit pas voir en est déduit à chaque tour (fiche 0105).
    known: Mutex<Option<Vec<ServerName>>>,
}

impl ClaudeCodeCli {
    /// Claude Code lancé par le programme rangé à `program`.
    #[must_use]
    pub fn new(program: impl Into<PathBuf>) -> Self {
        Self::from_candidates(vec![program.into()])
    }

    /// Le même Claude Code, qui offre les outils de l'application aux tours qui portent une clé,
    /// par le relais `relay`.
    #[must_use]
    pub fn with_app_tools(mut self, relay: AppToolsRelay) -> Self {
        self.relay = Some(relay);
        self
    }

    /// Claude Code lancé par le premier programme `claude` trouvé dans `folders`, cherché à
    /// chaque usage : installé après le lancement de l'application, il est trouvé.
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
            program: AssistantProgram::new(Assistant::ClaudeCode, CONFIG_DIR, candidates),
            relay: None,
            known: Mutex::default(),
        }
    }

    /// Le programme de Claude Code : le premier des possibles qui est un fichier exécutable.
    fn program(&self) -> Option<&Path> {
        self.program.program()
    }

    /// Les serveurs que dit `claude mcp list`, dont les noms sont gardés pour les tours.
    fn list_servers(&self, program: &Path) -> Result<Vec<ExternalServer>, AssistantError> {
        let servers = list_servers(program)?;
        *self.known.lock().unwrap_or_else(PoisonError::into_inner) =
            Some(servers.iter().map(|server| server.name.clone()).collect());
        Ok(servers)
    }

    /// Les noms que Claude Code connaissait à la dernière lecture de la liste ; la liste est lue
    /// d'abord si elle ne l'a jamais été.
    fn known_servers(&self, program: &Path) -> Vec<ServerName> {
        let kept = self
            .known
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone();
        kept.unwrap_or_else(|| {
            self.list_servers(program)
                .map(|servers| servers.into_iter().map(|server| server.name).collect())
                .unwrap_or_default()
        })
    }

    /// Lance le programme pour un tour et lui donne `message` ; rend sa sortie, et le garde-fou
    /// du web du tour, à garder jusqu'à sa fin (aucun si l'utilisateur a autorisé les
    /// modifications pour ce tour).
    fn start(
        &self,
        ClaudeTurn {
            id,
            workspace,
            conversation,
            settings,
            tools,
            servers,
        }: ClaudeTurn<'_>,
        message: &str,
    ) -> Result<(ChildStdout, Option<WebGuard>), AssistantError> {
        if !Path::new(workspace.as_str()).is_dir() {
            return Err(AssistantError::Failed(
                Assistant::ClaudeCode,
                format!("l'espace de travail {} est introuvable", workspace.as_str()),
            ));
        }
        // Ce que ce Claude Code connaît : trop ancien, il le dit ; sinon les textes des sous-agents
        // ne sont suivis que s'il sait le faire.
        let help = self.program().and_then(help_of);
        if let Some(help) = &help
            && let missing @ [_, ..] = missing_options(help).as_slice()
        {
            return Err(AssistantError::Failed(
                Assistant::ClaudeCode,
                format!(
                    "Claude Code ne connaît pas {} : mettez-le à jour (« claude update » dans le Terminal)",
                    missing.join(", ")
                ),
            ));
        }
        let forward_subagent_text = help.is_some_and(|help| help.contains(FORWARD_SUBAGENT_TEXT));
        let access = self
            .program()
            .map_or_else(ServerAccess::default, |program| {
                ServerAccess::open(program, servers, || self.known_servers(program))
            });
        let guard = web_guard(settings.changes_after_web, &access)?;
        let app = self.relay.as_ref().zip(tools);
        let mut described: Vec<(String, Value)> = app
            .map(|(relay, key)| (APP_TOOLS_SERVER.to_owned(), relay.description(key)))
            .into_iter()
            .collect();
        described.extend(access.described.iter().cloned());
        let launch = Launch {
            conversation,
            settings,
            mcp: (!described.is_empty()).then(|| mcp_config(described)),
            app_tools: app.is_some(),
            hooks: hook_settings(guard.as_ref()),
            forward_subagent_text,
            access: &access,
        };
        let (mut stdin, stdout) = self.program.launch(Some(id), |command| {
            command
                .args(arguments(&launch))
                .env(ARTIFACT_SWITCH.0, ARTIFACT_SWITCH.1)
                .current_dir(workspace.as_str())
                .stderr(Stdio::piped());
        })?;
        self.program.read_reason(id);
        // Un programme qui s'arrête sans tout lire ne garde pas le message : sa fin, lue sur sa
        // sortie, dit ce qu'il en est.
        #[expect(clippy::unused_result_ok, reason = "sa fin, lue sur sa sortie, le dit")]
        stdin.write_all(never_a_command(message).as_bytes()).ok();
        Ok((stdout, guard))
    }

    /// Attend la fin du programme du tour et dit comment le tour s'est terminé.
    fn finish(&self, turn: TurnId, summarized: bool) -> Result<(), AssistantError> {
        let Ended { succeeded, reason } = self.program.wait(Some(turn))?;
        if succeeded || summarized {
            Ok(())
        } else {
            // Ce que `claude` a dit peut citer la conversation : le journal n'en garde rien.
            tracing::warn!(
                operation = "run-claude",
                result = "failed",
                "le tour de Claude s'est terminé sans bilan ni succès"
            );
            Err(AssistantError::Failed(
                Assistant::ClaudeCode,
                reason.unwrap_or_else(|| "aucun bilan".to_owned()),
            ))
        }
    }
}

impl ClaudeCode for ClaudeCodeCli {
    fn status(&self) -> ClaudeStatus {
        let Some(program) = self.program() else {
            return ClaudeStatus::Missing;
        };
        let Ok(output) = claude_command(program)
            .args(["auth", "status", "--json"])
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .output()
        else {
            return ClaudeStatus::Missing;
        };
        // Pas connecté, `claude` sort en erreur mais le dit quand même : seule sa réponse compte.
        match serde_json::from_slice::<AuthStatus>(&output.stdout) {
            Ok(AuthStatus {
                logged_in: true,
                email,
                org_name,
            }) => match help_of(program).map(|help| missing_options(&help)) {
                Some(missing) if !missing.is_empty() => {
                    ClaudeStatus::Incompatible(missing.join(", "))
                }
                _ => ClaudeStatus::Ready(ClaudeAccount {
                    email,
                    organization: org_name,
                }),
            },
            Ok(_) => ClaudeStatus::LoggedOut,
            Err(_) => ClaudeStatus::Failed,
        }
    }

    fn external_servers(&self) -> Result<Vec<ExternalServer>, AssistantError> {
        let program = self
            .program()
            .ok_or(AssistantError::Missing(Assistant::ClaudeCode))?;
        self.list_servers(program)
    }

    fn log_out(&self) -> Result<(), AssistantError> {
        self.program.log_out(&["auth", "logout"])
    }

    fn log_in(&self, on_address: &mut dyn FnMut(&str)) -> Result<(), AssistantError> {
        // Toujours l'abonnement Claude, jamais une facturation à l'usage (`--console`).
        self.program
            .log_in(&["auth", "login", "--claudeai"], on_address)
    }

    fn send(
        &self,
        turn: ClaudeTurn<'_>,
        message: &str,
        on_event: &mut dyn FnMut(ClaudeEvent),
    ) -> Result<(), AssistantError> {
        // Le garde-fou vit jusqu'à la fin du tour : son dossier est effacé avec lui.
        let id = turn.id;
        let (stdout, _guard) = self.start(turn, message)?;
        let mut summarized = false;
        let mut reader = StreamReader::default();
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            for event in reader.events_of(&line) {
                summarized |= matches!(event, ClaudeEvent::Summary(_));
                on_event(event);
            }
        }
        self.finish(id, summarized)
    }

    fn stop(&self, turn: Option<TurnId>) {
        self.program.stop(turn);
    }
}
