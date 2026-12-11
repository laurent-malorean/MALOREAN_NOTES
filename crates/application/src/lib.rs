//! Cas d'usage de MALOREAN Notes. Ne parle au stockage que par les ports.

mod assistant;
mod claude;
mod codex;
mod connection_ports;
mod correlation;
pub mod error;
mod error_text;
mod favorites_store;
mod gestures;
mod health_ports;
mod history;
mod indexed_store;
mod keeping_store;
mod markdown_extensions;
mod meaning_index;
mod meaning_ports;
mod memory_gestures;
mod memory_history;
mod memory_index;
mod memory_meaning_index;
mod no_meaning_models;
mod note_edit;
mod note_guard;
mod note_locks;
pub mod ports;
mod preferences;
mod segmenting_index;
mod slow_operations;
mod store_cause;
#[cfg(any(test, feature = "testing"))]
pub mod testing;
pub mod use_cases;
mod versioned_store;
mod voice;
mod web_pages;
pub mod workspaces;
mod writing;

pub use assistant::AssistantError;
pub use claude::{ClaudeAccount, ClaudeCode, ClaudeStatus, ClaudeTurn};
pub use codex::{Codex, CodexAccount, CodexModelInfo, CodexStatus, CodexTurn};
pub use connection_ports::{ConnectionKeys, ConnectionSocket, SecretMaker};
pub use correlation::with_correlation;
pub use error::AppError;
pub use favorites_store::FavoritesStore;
pub use gestures::{Gesture, GestureId, GestureStep, PendingGestures, PendingGesturesOpener};
pub use health_ports::HealthProbes;
pub use history::{History, HistoryOpener, HistoryPlace};
pub use indexed_store::IndexedStore;
pub use keeping_store::KeepingStore;
pub use meaning_index::{
    FoundSegment, MeaningIndex, MeaningIndexError, MeaningSearch, MeaningStatus, MeaningStore,
    PendingSegment, RelatedNote, SegmentId, check_dimensions,
};
pub use meaning_ports::{
    DownloadProgress, Embedder, MeaningError, MeaningModels, ModelState, ProgressListener, Uptime,
};
pub use memory_gestures::{MemoryPendingGestures, MemoryPendingGesturesOpener};
pub use memory_history::{MemoryHistories, MemoryHistory};
pub use memory_index::{MemoryIndex, MemoryIndexes};
pub use memory_meaning_index::MemoryMeaningIndex;
#[cfg(any(test, feature = "testing"))]
pub use memory_meaning_index::MemoryMeaningIndexes;
pub use no_meaning_models::NoMeaningModels;
pub use note_edit::{NoteEdit, OpenNote};
pub use note_guard::NoteGuard;
pub use note_locks::{NoteLocks, lock_key};
pub use ports::{
    AttachmentLocation, ChangeListener, Clipboard, Clock, EmptyLocation, ExportStore,
    ExportedAttachment, IndexOpener, IndexedNote, NoteIndex, NoteStamp, NoteStore, OpenedIndex,
    Preferences, StoreError, StoredNote, TrashContents, Watching, WorkspaceChange,
    WorkspaceLocation, WorkspaceOpener, WorkspaceWatcher,
};
pub use segmenting_index::{SegmentingIndex, note_segments};
pub use slow_operations::{
    OPEN_WORKSPACE_LIMIT, OperationTimer, REBUILD_INDEX_LIMIT, SAVE_NOTE_LIMIT, SEARCH_NOTES_LIMIT,
    SlowOperation, slow_enough,
};
pub use versioned_store::VersionedStore;
pub use voice::{
    Listening, Transcriber, VoiceAccess, VoiceCatalog, VoiceEvents, VoiceLanguage, VoiceSink,
};
pub use web_pages::{NoWebPages, WebImage, WebPages};
pub use workspaces::{Workspace, WorkspaceName, Workspaces};
pub use writing::{AssistError, Unavailability, WritingAssistant};
