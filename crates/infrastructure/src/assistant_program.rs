//! Ce que partagent les programmes des assistants que l'application lance, `claude` et `codex`
//! (fiches 0176 et 0190) : l'environnement réduit, le programme trouvé parmi les possibles, les
//! programmes en cours (un par tour, ou une connexion seule) lancés, attendus et arrêtés de la même
//! façon, la raison d'un échec lue sur la sortie d'erreur, la connexion et la déconnexion, et l'adresse de
//! connexion dans ce qu'ils écrivent.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStderr, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Mutex, MutexGuard, PoisonError, mpsc};
use std::thread::{self, JoinHandle};

use application::AssistantError;
use domain::app_tools::AppToolsKey;
use domain::assistant::{Assistant, TurnId};
use serde_json::Value;

use crate::mcp_relay::RELAY_OPTION;

/// Le relais des outils de l'application (fiche 0040) : le programme que l'assistant lance pour
/// les joindre, et la prise locale de l'application qu'il relie.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppToolsRelay {
    /// Le programme du relais : celui de l'application, lancé avec [`RELAY_OPTION`].
    pub program: PathBuf,
    /// La prise locale de l'application.
    pub socket: PathBuf,
}

impl AppToolsRelay {
    /// La description du serveur MCP de l'application, joint par le relais avec la clé du tour :
    /// pour `--mcp-config` de Claude Code, et le début de celle donnée à Codex.
    pub(crate) fn description(&self, key: &AppToolsKey) -> Value {
        serde_json::json!({
            "command": self.program,
            "args": [RELAY_OPTION, self.socket, key.as_str()],
        })
    }
}

/// Les seules variables d'environnement transmises au programme d'un assistant, en plus de celle
/// du dossier de sa configuration : son dossier personnel, ses programmes, la langue, les
/// fichiers temporaires et le proxy du réseau. Toute autre est retirée : ni clé d'API (c'est
/// toujours l'abonnement de l'utilisateur qui sert), ni réglage qui élargirait ses droits, ni
/// accès hérité du Terminal (fiches 0032 et 0176).
const KEPT_VARIABLES: [&str; 17] = [
    "HOME",
    "USER",
    "LOGNAME",
    "PATH",
    "SHELL",
    "TMPDIR",
    "LANG",
    "LC_ALL",
    "LC_CTYPE",
    "LC_MESSAGES",
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "NO_PROXY",
    "http_proxy",
    "https_proxy",
    "no_proxy",
    "NODE_EXTRA_CA_CERTS",
];

/// Le programme `program`, lancé avec les seules variables d'environnement gardées de
/// l'application, plus `own` (le dossier de sa configuration).
pub(crate) fn assistant_command(program: &Path, own: &str) -> Command {
    let mut command = Command::new(program);
    command.env_clear().envs(
        std::env::vars_os()
            .filter(|(name, _)| name == own || KEPT_VARIABLES.iter().any(|kept| name == kept)),
    );
    command
}

/// Le premier des programmes possibles qui est un fichier exécutable.
pub(crate) fn executable(candidates: &[PathBuf]) -> Option<&Path> {
    candidates.iter().map(PathBuf::as_path).find(|candidate| {
        candidate
            .metadata()
            .is_ok_and(|file| file.is_file() && file.permissions().mode() & 0o111 != 0)
    })
}

/// L'adresse de la page de connexion dans une ligne écrite par le programme, s'il y en a une.
pub(crate) fn sign_in_address(line: &str) -> Option<&str> {
    let start = line.find("https://")?;
    line[start..].split_whitespace().next()
}

/// Le nombre de dernières lignes de la sortie d'erreur gardées pour dire pourquoi un tour a échoué.
const REASON_LINES: usize = 3;

/// Lit `output` sur un fil à part ; rend ses dernières lignes, sur une seule ligne.
pub(crate) fn read_reason(output: impl Read + Send + 'static) -> JoinHandle<String> {
    thread::spawn(move || {
        let lines: Vec<String> = BufReader::new(output)
            .lines()
            .map_while(Result::ok)
            .map(|line| line.trim().to_owned())
            .filter(|line| !line.is_empty())
            .collect();
        lines[lines.len().saturating_sub(REASON_LINES)..].join(" ")
    })
}

/// Envoie chaque ligne lue sur `output` à `lines`, sur un fil à part.
pub(crate) fn forward_lines(output: impl Read + Send + 'static, lines: mpsc::Sender<String>) {
    thread::spawn(move || {
        for line in BufReader::new(output).lines().map_while(Result::ok) {
            if lines.send(line).is_err() {
                break;
            }
        }
    });
}

/// Tue `child` au mieux : un programme déjà terminé ne peut plus être tué, et il n'y a alors plus
/// rien à faire.
pub(crate) fn kill_at_best(child: &mut Child) {
    #[expect(
        clippy::unused_result_ok,
        reason = "un programme déjà terminé ne peut plus être tué : il n'y a plus rien à arrêter"
    )]
    child.kill().ok();
}

/// Lit `output` jusqu'au bout sans rien en garder : seule la fin du programme compte.
pub(crate) fn drain(output: impl Read) {
    #[expect(
        clippy::unused_result_ok,
        reason = "ce que le programme écrit n'est pas lu : seule sa fin compte, rendue par son code"
    )]
    std::io::copy(&mut BufReader::new(output), &mut std::io::sink()).ok();
}

/// Un programme en cours, et s'il a été arrêté.
#[derive(Debug)]
struct Running {
    /// Le programme, jusqu'à ce qu'on attende sa fin.
    child: Option<Child>,
    stopped: bool,
    /// Ce que le programme dit sur sa sortie d'erreur, lu à part jusqu'à sa fin.
    reason: Option<JoinHandle<String>>,
}

/// Comment s'est terminé un programme que personne n'a arrêté.
#[derive(Debug)]
pub(crate) struct Ended {
    /// Vrai s'il a réussi.
    pub(crate) succeeded: bool,
    /// Ce qu'il a dit sur sa sortie d'erreur, lue par [`AssistantProgram::read_reason`].
    pub(crate) reason: Option<String>,
}

/// Le programme d'un assistant : trouvé parmi les possibles, lancé avec l'environnement réduit,
/// attendu et arrêté. Plusieurs tours courent en même temps, chacun dans son programme (fiche
/// 0195) ; une connexion ou une déconnexion est seule.
#[derive(Debug)]
pub(crate) struct AssistantProgram {
    assistant: Assistant,
    /// La variable du dossier de sa configuration, transmise s'il y en a une.
    own: &'static str,
    /// Les programmes possibles, dans l'ordre : le premier qui peut être lancé sert.
    candidates: Vec<PathBuf>,
    /// Les programmes en cours, par tour ; sans tour, une connexion ou une déconnexion.
    running: Mutex<HashMap<Option<TurnId>, Running>>,
}

impl AssistantProgram {
    /// Le programme de `assistant`, le premier exécutable de `candidates`, dont `own` est la
    /// variable du dossier de la configuration.
    pub(crate) fn new(assistant: Assistant, own: &'static str, candidates: Vec<PathBuf>) -> Self {
        Self {
            assistant,
            own,
            candidates,
            running: Mutex::default(),
        }
    }

    /// Le programme : le premier des possibles qui est un fichier exécutable.
    pub(crate) fn program(&self) -> Option<&Path> {
        executable(&self.candidates)
    }

    /// Le programme, lancé avec les seules variables gardées et celle de sa configuration.
    pub(crate) fn command(&self, program: &Path) -> Command {
        assistant_command(program, self.own)
    }

    /// Le programme, réglé par `configure`, l'entrée et la sortie en tuyaux.
    pub(crate) fn piped(
        &self,
        configure: impl FnOnce(&mut Command),
    ) -> Result<Command, AssistantError> {
        let program = self
            .program()
            .ok_or(AssistantError::Missing(self.assistant))?;
        let mut command = self.command(program);
        command.stdin(Stdio::piped()).stdout(Stdio::piped());
        configure(&mut command);
        Ok(command)
    }

    fn running(&self) -> MutexGuard<'_, HashMap<Option<TurnId>, Running>> {
        self.running.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Lance le programme du tour `turn`, réglé par `configure`, l'entrée et la sortie en tuyaux ;
    /// rend son entrée et sa sortie. Sans tour, c'est une connexion ou une déconnexion : elle
    /// refuse de commencer pendant un tour, et aucun tour ne commence pendant elle.
    pub(crate) fn launch(
        &self,
        turn: Option<TurnId>,
        configure: impl FnOnce(&mut Command),
    ) -> Result<(ChildStdin, ChildStdout), AssistantError> {
        let mut running = self.running();
        let busy = if turn.is_some() {
            running.contains_key(&turn) || running.contains_key(&None)
        } else {
            !running.is_empty()
        };
        if busy {
            return Err(AssistantError::Busy(self.assistant));
        }
        let mut child = self.piped(configure)?.spawn().map_err(|error| {
            match self.assistant {
                Assistant::ClaudeCode => tracing::warn!(
                    operation = "launch-claude",
                    result = "failed",
                    cause = %error,
                    "le programme claude n'a pas pu être lancé"
                ),
                Assistant::Codex => tracing::warn!(
                    operation = "launch-codex",
                    result = "failed",
                    cause = %error,
                    "le programme codex n'a pas pu être lancé"
                ),
            }
            AssistantError::Missing(self.assistant)
        })?;
        let (Some(stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else {
            unreachable!("l'entrée et la sortie sont demandées en tuyaux")
        };
        running.insert(
            turn,
            Running {
                child: Some(child),
                stopped: false,
                reason: None,
            },
        );
        Ok((stdin, stdout))
    }

    /// La sortie d'erreur du programme de `turn`, si elle a été demandée en tuyau.
    fn stderr(&self, turn: Option<TurnId>) -> Option<ChildStderr> {
        self.running()
            .get_mut(&turn)
            .and_then(|running| running.child.as_mut())
            .and_then(|child| child.stderr.take())
    }

    /// Lit à part, jusqu'à sa fin, ce que le programme du tour dit sur sa sortie d'erreur :
    /// [`Self::wait`] le rend.
    pub(crate) fn read_reason(&self, turn: TurnId) {
        let reading = self.stderr(Some(turn)).map(read_reason);
        if let Some(running) = self.running().get_mut(&Some(turn)) {
            running.reason = reading;
        }
    }

    /// Attend la fin du programme de `turn` : rend s'il a été arrêté, sinon s'il a réussi et ce
    /// qu'il a dit. Les autres tours continuent, se lancent et s'arrêtent pendant l'attente.
    pub(crate) fn wait(&self, turn: Option<TurnId>) -> Result<Ended, AssistantError> {
        let child = self
            .running()
            .get_mut(&turn)
            .and_then(|running| running.child.take());
        let succeeded =
            child.is_some_and(|mut child| child.wait().is_ok_and(|status| status.success()));
        let ended = self.running().remove(&turn);
        if ended.as_ref().is_some_and(|running| running.stopped) {
            return Err(AssistantError::Stopped(self.assistant));
        }
        let reason = ended
            .and_then(|running| running.reason)
            .and_then(|reading| reading.join().ok())
            .filter(|reason| !reason.is_empty());
        Ok(Ended { succeeded, reason })
    }

    /// Arrête le programme de `turn` (sans tour, la connexion), s'il est en cours ; les autres
    /// continuent.
    pub(crate) fn stop(&self, turn: Option<TurnId>) {
        if let Some(running) = self.running().get_mut(&turn)
            && let Some(child) = running.child.as_mut()
        {
            running.stopped = true;
            // Déjà terminé, le tour s'achève de lui-même.
            kill_at_best(child);
        }
    }

    /// Déconnecte l'assistant par le programme lancé avec `arguments`.
    pub(crate) fn log_out(&self, arguments: &[&str]) -> Result<(), AssistantError> {
        let (stdin, stdout) = self.launch(None, |command| {
            command.args(arguments).stderr(Stdio::null());
        })?;
        drop(stdin);
        drain(stdout);
        if self.wait(None)?.succeeded {
            Ok(())
        } else {
            Err(AssistantError::LogoutFailed(self.assistant))
        }
    }

    /// Connecte l'assistant par le programme lancé avec `arguments` : `on_address` reçoit chaque
    /// adresse de connexion qu'il écrit, sur l'une ou l'autre de ses sorties.
    pub(crate) fn log_in(
        &self,
        arguments: &[&str],
        on_address: &mut dyn FnMut(&str),
    ) -> Result<(), AssistantError> {
        let (stdin, stdout) = self.launch(None, |command| {
            command.args(arguments).stderr(Stdio::piped());
        })?;
        let (lines, received) = mpsc::channel();
        if let Some(stderr) = self.stderr(None) {
            forward_lines(stderr, lines.clone());
        }
        forward_lines(stdout, lines);
        for line in received {
            if let Some(address) = sign_in_address(&line) {
                on_address(address);
            }
        }
        // L'entrée reste ouverte jusqu'à la fin : fermée, `claude` cesserait d'attendre le
        // navigateur (« Input ended before a code was pasted »).
        drop(stdin);
        if self.wait(None)?.succeeded {
            Ok(())
        } else {
            Err(AssistantError::LoginFailed(self.assistant))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_sign_in_address_is_read_from_the_line_that_holds_it() {
        assert_eq!(
            sign_in_address("If the browser didn't open, visit: https://claude.ai/oauth?a=1 "),
            Some("https://claude.ai/oauth?a=1")
        );
        assert_eq!(
            sign_in_address("Sign in at: https://claude.ai/x"),
            Some("https://claude.ai/x")
        );
        assert_eq!(sign_in_address("Opening browser to sign in…"), None);
    }

    #[test]
    fn only_the_kept_variables_and_its_own_reach_the_program() {
        let command = assistant_command(Path::new("/bin/true"), "CODEX_HOME");
        let names: Vec<_> = command
            .get_envs()
            .map(|(name, _)| name.to_owned())
            .collect();
        assert!(
            names
                .iter()
                .all(|name| name == "CODEX_HOME" || KEPT_VARIABLES.iter().any(|kept| name == kept))
        );
    }

    #[test]
    fn the_reason_keeps_the_last_three_lines_that_say_something() {
        let reason = read_reason(&b"un\n\ndeux\n trois \nquatre\n"[..])
            .join()
            .unwrap();
        assert_eq!(reason, "deux trois quatre");
    }

    /// Un « assistant » qui attend la fin de son entrée, puis réussit.
    fn waiting_program() -> AssistantProgram {
        AssistantProgram::new(Assistant::Codex, "CODEX_HOME", vec!["/bin/cat".into()])
    }

    const FIRST: Option<TurnId> = Some(TurnId::new(1));
    const SECOND: Option<TurnId> = Some(TurnId::new(2));

    /// Pourquoi le programme de `turn` n'est pas lancé.
    fn refused(program: &AssistantProgram, turn: Option<TurnId>) -> AssistantError {
        program.launch(turn, |_| {}).map(|_| ()).unwrap_err()
    }

    #[test]
    fn turns_run_at_once_and_a_sign_in_is_alone() {
        let program = waiting_program();
        let busy = AssistantError::Busy(Assistant::Codex);
        let first = program.launch(FIRST, |_| {}).unwrap();
        assert_eq!(refused(&program, FIRST), busy);
        assert_eq!(refused(&program, None), busy);
        let second = program.launch(SECOND, |_| {}).unwrap();
        program.stop(FIRST);
        assert_eq!(
            program.wait(FIRST).unwrap_err(),
            AssistantError::Stopped(Assistant::Codex)
        );
        assert_eq!(refused(&program, None), busy);
        drop(second);
        assert!(program.wait(SECOND).unwrap().succeeded);
        drop(first);
        let sign_in = program.launch(None, |_| {}).unwrap();
        assert_eq!(refused(&program, FIRST), busy);
        drop(sign_in);
        assert!(program.wait(None).unwrap().succeeded);
    }

    #[test]
    fn awaiting_the_end_of_a_turn_holds_back_no_other() {
        let program = waiting_program();
        let first = program.launch(FIRST, |_| {}).unwrap();
        thread::scope(|scope| {
            let program = &program;
            let (sender, received) = mpsc::channel();
            let awaiting = scope.spawn(|| program.wait(FIRST).map(|ended| ended.succeeded));
            scope.spawn(move || {
                let second = program.launch(SECOND, |_| {}).map(drop);
                let ended = program.wait(SECOND).map(|ended| ended.succeeded);
                sender.send((second, ended)).unwrap();
            });
            let other = received.recv_timeout(application::testing::waiting::WAITING_LIMIT);
            let still_running = !awaiting.is_finished();
            // Son entrée se ferme : le premier finit, même si l'autre a été retenu.
            drop(first);
            assert_eq!(other, Ok((Ok(()), Ok(true))));
            assert!(still_running);
            assert_eq!(awaiting.join().unwrap(), Ok(true));
        });
    }
}
