//! Ce que partagent les programmes des assistants que l'application lance, `claude` et `codex`
//! (fiche 0176) : l'environnement réduit, le programme trouvé parmi les possibles, la raison d'un
//! échec lue sur la sortie d'erreur, et l'adresse de connexion dans ce qu'ils écrivent.

use std::io::{BufRead, BufReader, Read};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::mpsc;
use std::thread::{self, JoinHandle};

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
}
