//! Les adaptateurs sur le vrai système : disque, base d'index, prises locales, Claude Code lancé
//! avec un faux, préférences, Mac (un fichier par module de ce dossier). Un seul programme de test
//! pour tous : chaque fichier de `tests/` est un programme à part, que Cargo lie à toute la crate à
//! chaque erreur essayée par la mutation, et vingt-sept programmes à lier coûtaient presque tout le
//! temps d'une partie (fiche 0152). `meaning/` reste à part : il est déjà un seul programme, et ses
//! modules s'appellent entre eux par `crate::`. Un nouveau test se range ici, jamais dans un
//! nouveau fichier de `tests/`.
//!
//! Aucun de ces tests ne change l'état du processus (variables d'environnement, dossier courant) :
//! chacun travaille dans son dossier temporaire, ses prises sont dans ce dossier, et la lecture de
//! `HOME` est en lecture seule ; ils se jouent donc ensemble sans se gêner.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test ; déclaré une fois pour tout ce programme de test, `unwrap` reste refusé dans le code de production (doc/developpement/code.md, « Exceptions aux règles »)"
)]

mod apple_voice;
mod apple_writing;
mod claude_account;
mod claude_code_cli;
mod claude_endings;
mod claude_servers;
mod claude_status;
mod codex_account;
mod codex_app_server;
mod codex_protocol;
mod codex_servers;
mod connection_command;
mod connection_keys;
mod connection_socket;
mod daily_note;
mod executable_script;
mod fs_agenda_12;
mod fs_attachment_case;
mod fs_attachments;
mod fs_crm_fiches;
mod fs_edge_space_names;
mod fs_exports;
mod fs_folder_case;
mod fs_folder_collisions;
mod fs_gestures;
mod fs_history;
mod fs_markdown_extension;
mod fs_note_edits;
mod fs_note_integrity;
mod fs_note_store;
mod fs_partial_moves;
mod fs_trash;
mod fs_watcher;
mod json_preferences;
mod json_preferences_damaged;
mod json_preferences_discarded;
mod json_preferences_servers;
mod json_preferences_workspace_settings;
mod local_socket;
mod locales_catalogs;
mod logged;
mod sqlite_index;
mod sqlite_index_migration;
mod sqlite_index_segment_kind_migration;
mod sqlite_meaning_index;
mod swift_feed;
mod system_probes;
mod technical_log;
mod technical_log_bounds;
mod technical_log_correlation;
