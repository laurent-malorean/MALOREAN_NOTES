//! Garde-fou du web (fiche 0032) : une fois que Claude a lu le web pendant un tour, ses créations
//! et modifications de fichiers sont retenues jusqu'à l'accord de l'utilisateur, car une page web
//! lue pourrait cacher des instructions. Deux crochets de Claude Code, passés pour ce seul tour par
//! `--settings`, le font : avant toute recherche ou lecture web (ou tout outil d'un serveur MCP
//! extérieur permis, fiche 0105), le premier pose une marque dans un dossier jetable du tour ; avant
//! toute création ou modification, le second la cherche et, s'il la trouve, refuse l'action. Les
//! sous-agents passent par les mêmes crochets, et les outils de l'application qui changent une note
//! aussi.

use std::io;
use std::path::{Path, PathBuf};

use domain::app_tools::AppTool;
use serde_json::{Value, json};
use tempfile::TempDir;

use crate::artifact_guard;

/// Ce que Claude lit quand le garde-fou retient une création ou une modification : le texte du
/// domaine, le même pour chaque assistant (fiche 0176).
pub(crate) use domain::assistant::HELD_BACK;

/// Les outils qui lisent le web.
const WEB_TOOLS: &str = "WebSearch|WebFetch";

/// Les outils qui lisent le web, et tous ceux des serveurs MCP extérieurs permis (fiche 0105),
/// dont la réponse vient de l'extérieur comme une page web : `prefixes` donne le début du nom des
/// outils de chaque serveur (`mcp__claude_ai_Noota`). Avec un serveur, c'est une expression
/// régulière (`WebSearch|WebFetch|mcp__claude_ai_Noota__.*`).
fn web_tools(prefixes: &[String]) -> String {
    prefixes.iter().fold(WEB_TOOLS.to_owned(), |tools, prefix| {
        format!("{tools}|{prefix}__.*")
    })
}

/// Les outils de Claude Code qui créent ou modifient un fichier.
const FILE_CHANGE_TOOLS: &str = "Write|Edit";

/// Les outils qui créent ou modifient une note : ceux de Claude Code pour les fichiers, et ceux
/// de l'application qui créent, changent, déplacent ou jettent une note (fiche 0040).
fn change_tools() -> String {
    AppTool::ALL
        .iter()
        .filter(|tool| tool.changes_notes())
        .fold(FILE_CHANGE_TOOLS.to_owned(), |tools, tool| {
            format!("{tools}|{}", tool.full_name())
        })
}

/// Le garde-fou d'un tour : son dossier jetable, effacé avec lui à la fin du tour.
#[derive(Debug)]
pub(crate) struct WebGuard {
    folder: TempDir,
    /// Les outils dont l'usage pose la marque.
    web_tools: String,
}

/// `text` entre apostrophes pour le shell, qui le prend tel quel.
pub(crate) fn quoted(text: &str) -> String {
    format!("'{}'", text.replace('\'', r"'\''"))
}

/// Ce qu'écrit un crochet qui refuse une action, pour la raison `reason`, lue par Claude.
pub(crate) fn refusal(reason: &str) -> String {
    json!({
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": reason,
        }
    })
    .to_string()
}

/// Les réglages de Claude Code qui posent les crochets d'un tour, pour `--settings` : celui des
/// artifacts et celui des compétences à chaque tour (fiches 0193 et 0194), ceux du garde-fou du web s'il y en a un.
pub(crate) fn hook_settings(guard: Option<&WebGuard>) -> String {
    let mark = guard.map(WebGuard::quoted_mark);
    let mut hooks = guard.map(WebGuard::hooks).unwrap_or_default();
    hooks.push(artifact_guard::hook(mark.as_deref()));
    hooks.push(artifact_guard::skill_hook());
    json!({ "hooks": { "PreToolUse": hooks } }).to_string()
}

impl WebGuard {
    /// Un garde-fou neuf, dont le dossier est rangé dans les fichiers temporaires.
    #[cfg(test)]
    pub(crate) fn new() -> io::Result<Self> {
        Self::with_servers(&[])
    }

    /// Un garde-fou neuf, dont le dossier est rangé dans les fichiers temporaires, et qui compte
    /// aussi comme lecture du web l'usage des outils des serveurs MCP extérieurs de début de nom
    /// `prefixes`.
    pub(crate) fn with_servers(prefixes: &[String]) -> io::Result<Self> {
        Self::within(&std::env::temp_dir(), prefixes)
    }

    /// Un garde-fou neuf, dont le dossier est rangé dans `parent`.
    pub(crate) fn within(parent: &Path, prefixes: &[String]) -> io::Result<Self> {
        let folder = tempfile::Builder::new()
            .prefix("malorean-web-guard-")
            .tempdir_in(parent)?;
        Ok(Self {
            folder,
            web_tools: web_tools(prefixes),
        })
    }

    /// La marque posée à la première lecture du web.
    fn mark(&self) -> PathBuf {
        self.folder.path().join("web-read")
    }

    /// La marque, entre apostrophes pour le shell.
    fn quoted_mark(&self) -> String {
        quoted(&self.mark().display().to_string())
    }

    /// Les deux crochets du garde-fou : la marque posée avant une lecture du web, la retenue avant
    /// une création ou une modification.
    fn hooks(&self) -> Vec<Value> {
        let mark = self.quoted_mark();
        let refuse = quoted(&refusal(HELD_BACK));
        vec![
            json!({
                "matcher": self.web_tools,
                "hooks": [{ "type": "command", "command": format!("touch {mark}") }],
            }),
            json!({
                "matcher": change_tools(),
                "hooks": [{
                    "type": "command",
                    "command": format!("if [ -e {mark} ]; then printf '%s' {refuse}; fi"),
                }],
            }),
        ]
    }
}

#[cfg(test)]
#[path = "web_guard_tests.rs"]
mod tests;
