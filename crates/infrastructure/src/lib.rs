//! Adaptateurs de sortie : espace de travail Markdown sur disque, son historique, sa surveillance,
//! son index SQLite, exports, préférences, horloge, presse-papiers du Mac, assistant d'écriture
//! (modèle d'IA du Mac), Claude Code piloté en arrière-plan.

mod apple_voice;
mod apple_writing;
mod artifact_guard;
mod assistant_program;
mod candle_embedder;
mod claude_code_cli;
mod claude_launch;
mod claude_server_access;
mod claude_servers;
mod claude_stream;
mod codex_app_server;
mod codex_channel;
mod codex_launch;
mod codex_servers;
mod codex_stream;
mod fs_confinement;
mod fs_connection_keys;
mod fs_export_store;
mod fs_gestures;
mod fs_history;
mod fs_note_store;
mod fs_temporary;
mod fs_watcher;
#[cfg(target_os = "macos")]
mod http_web_pages;
mod json_preferences;
mod kept_models;
mod local_socket;
mod mac_clipboard;
mod mcp_relay;
mod model_folder;
mod permanent_socket;
mod sqlite_index;
mod sqlite_meaning_index;
mod stream_values;
mod system_clock;
mod system_probes;
mod technical_log;
mod web_guard;

pub use apple_voice::{AppleTranscriber, VOICE_HELPER};
pub use apple_writing::{AppleWritingAssistant, WRITING_HELPER};
pub use assistant_program::AppToolsRelay;
pub use candle_embedder::CandleEmbedder;
pub use claude_code_cli::{ClaudeCodeCli, claude_folders};
pub use codex_app_server::{CodexAppServer, codex_folders};
pub use fs_connection_keys::{FsConnectionKeys, SystemSecretMaker};
pub use fs_export_store::FsExportStore;
pub use fs_gestures::{FsPendingGestures, FsPendingGesturesOpener};
pub use fs_history::{FsHistories, FsHistory};
pub use fs_note_store::{FsNoteStore, FsWorkspaceOpener};
pub use fs_temporary::{AtOnce, write_at_once};
pub use fs_watcher::FsWorkspaceWatcher;
#[cfg(target_os = "macos")]
pub use http_web_pages::{HttpWebPages, WEB_BOUNDS, WebBounds};
pub use json_preferences::JsonPreferences;
pub use kept_models::{KEEP_DURATION, KeptModels};
pub use local_socket::{LineAnswer, LocalSocket, SocketPlace};
pub use mac_clipboard::MacClipboard;
pub use mcp_relay::{CONNECT_OPTION, RELAY_OPTION, connect, relay};
pub use model_folder::ModelFolder;
pub use permanent_socket::{PermanentSocket, connection_folder, connection_socket};
pub use sqlite_index::{FORMAT_VERSION, SqliteIndex, SqliteIndexes};
pub use sqlite_meaning_index::{MeaningIndexes, SqliteMeaningIndex};
pub use system_clock::{SystemClock, SystemUptime};
pub use system_probes::SystemProbes;
pub use technical_log::{
    ALLOWED_FIELDS, ALLOWED_SPAN_FIELDS, DEFAULT_LEVEL, FILE_BYTES, FOLDER_BYTES, KEPT_DAYS,
    LogLimits, LogTime, TechnicalLog, TechnicalLogLayer, level_named, log_filter,
};
