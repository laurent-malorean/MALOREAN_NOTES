//! Le protocole parlé avec un `codex app-server` lancé (fiche 0176) : une demande JSON par ligne
//! sur son entrée, une réponse ou une annonce par ligne sur sa sortie ; et la lecture, page après
//! page, de l'état de ses serveurs MCP.

use std::io::{BufRead, BufReader, Lines, Write};
use std::process::{ChildStdin, ChildStdout};

use serde_json::{Value, json};

use crate::codex_launch::request;

/// Le protocole parlé avec un `codex app-server` lancé : son entrée et ses lignes de sortie.
pub(crate) struct Channel {
    input: ChildStdin,
    output: Lines<BufReader<ChildStdout>>,
}

impl Channel {
    pub(crate) fn new(input: ChildStdin, output: ChildStdout) -> Self {
        Self {
            input,
            output: BufReader::new(output).lines(),
        }
    }

    /// Écrit `value` sur une ligne ; un programme déjà fini ne lit plus rien, et sa fin le dira.
    pub(crate) fn send(&mut self, value: &Value) {
        #[expect(
            clippy::unused_result_ok,
            reason = "un programme déjà fini ne lit plus rien ; sa fin, lue sur sa sortie, le dit"
        )]
        writeln!(self.input, "{value}").ok();
        #[expect(
            clippy::unused_result_ok,
            reason = "un programme déjà fini ne lit plus rien ; sa fin, lue sur sa sortie, le dit"
        )]
        self.input.flush().ok();
    }

    /// La ligne suivante lue comme du JSON (celles qui n'en sont pas sont sautées) ; rien à la fin.
    pub(crate) fn next(&mut self) -> Option<Value> {
        self.output
            .by_ref()
            .map_while(Result::ok)
            .find_map(|line| serde_json::from_str(&line).ok())
    }

    /// Envoie la demande `id` et rend sa réponse, ou le texte de son erreur ; rien si le
    /// programme finit avant. Les annonces lues entre-temps sont ignorées.
    pub(crate) fn call(&mut self, id: u64, sent: &Value) -> Option<Result<Value, String>> {
        self.send(sent);
        loop {
            let value = self.next()?;
            if value["id"] == json!(id) && value.get("method").is_none() {
                return Some(answer(&value));
            }
        }
    }
}

/// La réponse d'une ligne, ou le texte de son erreur.
pub(crate) fn answer(value: &Value) -> Result<Value, String> {
    value.get("error").map_or_else(
        || Ok(value["result"].clone()),
        |error| {
            Err(error["message"]
                .as_str()
                .unwrap_or("erreur de Codex")
                .to_owned())
        },
    )
}

/// Le nombre de pages au plus de `mcpServerStatus/list` lues pour la liste des serveurs.
pub(crate) const STATUS_PAGES: u64 = 20;

/// Le numéro de la première demande libre après les pages de `mcpServerStatus/list` (numéros 3
/// à `STATUS_PAGES + 2`) : un numéro calculé dans une constante, pas à chaque appel, parce que
/// tout autre numéro libre ferait aussi bien (une erreur introduite dans le calcul ne changerait
/// rien d'observable).
pub(crate) const AFTER_STATUS_PAGES: u64 = STATUS_PAGES + 3;

/// Les entrées de `mcpServerStatus/list`, page après page (demandes 3 et suivantes, au plus
/// [`STATUS_PAGES`]) ; sans lancer de conversation, sans lister les outils en détail. Rien si
/// Codex ne répond pas.
pub(crate) fn server_statuses(channel: &mut Channel) -> Option<Vec<Value>> {
    let mut statuses = Vec::new();
    let mut cursor = Value::Null;
    for page in 0..STATUS_PAGES {
        let id = page + 3;
        let params = json!({"detail": "toolsAndAuthOnly", "cursor": cursor});
        let listed = channel
            .call(id, &request(id, "mcpServerStatus/list", params))?
            .ok()?;
        statuses.extend(listed["data"].as_array().into_iter().flatten().cloned());
        cursor = listed["nextCursor"].clone();
        if !cursor.is_string() {
            break;
        }
    }
    Some(statuses)
}
