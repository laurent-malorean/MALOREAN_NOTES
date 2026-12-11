//! Les commandes, appelées comme le fait l'interface (une par fonction : un fichier par module de ce
//! dossier). Un seul programme de test pour tous : chaque fichier de `tests/` est un programme à part,
//! que Cargo lie à toute la crate (Tauri compris) ; vingt programmes à lier à chaque erreur de
//! la mutation coûtaient presque tout le temps d'une partie (fiche 0149). `ipc.rs`, `ipc_export.rs` et
//! `ipc_menu.rs` (sans le lanceur de tests habituel) restent à part.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test ; déclaré une fois pour tout ce programme de test, `unwrap` reste refusé dans le code de production (doc/developpement/code.md, « Exceptions aux règles »)"
)]

#[path = "../common/mod.rs"]
mod common;

mod agenda_12;
mod annotations;
mod app_status;
mod attachments;
mod bridge_subjects;
mod canvas;
mod claude;
mod claude_account;
mod codex;
mod codex_mcp_servers;
mod connection;
mod crm;
mod crm_trash;
mod favorites;
mod folders;
mod history;
mod in_out;
mod inbox;
mod language;
mod mcp_servers;
mod meaning;
mod mind_map;
mod note_list_types;
mod note_lookup;
mod rename;
mod reporting;
mod research_notebook;
mod tags;
mod templates;
mod trash;
mod voice;
mod web_address;
mod workspace_window;
mod writing;
