//! Faux en mémoire et tests de contrat, pour les tests des couches.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test ; déclaré une fois pour tout le module des faux et des tests de contrat, `unwrap` reste refusé dans le code de production (doc/developpement/code.md, « Exceptions aux règles »)"
)]

mod assistant_contract;
pub mod attachment_contract;
pub mod claude_contract;
pub mod clipboard_contract;
pub mod codex_contract;
pub mod connection_contract;
pub mod contract;
pub mod edit_contract;
mod events;
pub mod export_contract;
mod fake_assistant;
mod fake_claude;
mod fake_clipboard;
mod fake_codex;
mod fake_connection;
mod fake_exports;
mod fake_health;
mod fake_meaning;
mod fake_opener;
mod fake_preferences;
mod fake_tree;
mod fake_voice;
mod fake_watcher;
mod fake_web_pages;
mod fake_writing;
mod fakes;
mod flaky_index;
pub mod gestures_contract;
pub mod history_contract;
pub mod index_annotations_contract;
pub mod index_contract;
pub mod index_links_contract;
pub mod meaning_contract;
pub mod meaning_index_annotations_contract;
pub mod meaning_index_contract;
pub mod name_contract;
mod preferences_annotations_contract;
pub mod preferences_contract;
mod slow_writing_store;
mod trash_contract;
pub mod waiting;
pub mod writing_contract;

pub use events::{RecordedEvent, recorded_events, with_subscriber};
pub use fake_claude::{ClaudeRequest, FakeClaudeCode};
pub use fake_clipboard::InMemoryClipboard;
pub use fake_codex::{CodexRequest, FakeCodex};
pub use fake_connection::{CountingSecretMaker, FakeConnectionSocket, InMemoryConnectionKeys};
pub use fake_exports::InMemoryExportStore;
pub use fake_health::FakeHealthProbes;
pub use fake_meaning::{FakeEmbedder, FakeMeaningModels, FakeUptime, SteppingUptime};
pub use fake_voice::{FakeTranscriber, RecordingVoiceEvents};
pub use fake_watcher::FakeWatcher;
pub use fake_web_pages::FakeWebPages;
pub use fake_writing::FakeWritingAssistant;
pub use flaky_index::FlakyIndex;
pub use slow_writing_store::SlowFirstWrite;

use crate::{MemoryIndex, NoteStore};

/// Un index en mémoire, à jour sur les notes de `store`.
///
/// # Panics
///
/// Si l'espace de travail ne peut pas être lu.
#[must_use]
pub fn indexed(store: &dyn NoteStore) -> MemoryIndex {
    let index = MemoryIndex::default();
    crate::indexed_store::refresh(store, &index).unwrap_or_else(|e| unreachable!("{e:?}"));
    index
}
pub use fake_opener::FakeOpener;
pub use fake_preferences::FakePreferences;
pub use fakes::{FixedClock, InMemoryNoteStore};
