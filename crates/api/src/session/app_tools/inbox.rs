//! L'outil de l'Inbox (spécification `doc/specs/inbox.md`, § 10) : ajouter un élément, par les mêmes
//! méthodes que l'écran, donc les mêmes règles (Inbox non activée refusée, fichiers refusés de même).
//! Les IA ne lisent, ne coupent ni ne suppriment les éléments : c'est le seul outil.

use serde_json::{Value, json};

use super::{optional, written};
use crate::session::Session;

impl Session {
    /// Ajoute un texte (une adresse web s'il n'est qu'une adresse) ou un fichier de l'espace de
    /// travail à l'Inbox.
    pub(super) fn tool_add_to_inbox(&self, arguments: &Value) -> Result<String, String> {
        let added = match (optional(arguments, "text"), optional(arguments, "file")) {
            (Some(_), Some(_)) => return Err("give `text` or `file`, not both".to_owned()),
            (Some(text), None) => self.add_text_to_inbox(text, true),
            (None, Some(file)) => self.add_workspace_file_to_inbox(file),
            (None, None) => return Err("give `text` or `file`".to_owned()),
        }
        .map_err(|error| error.message)?;
        written(&json!({ "path": added.path }))
    }
}
