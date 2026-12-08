//! Règles pures de MALOREAN Notes : titre, nom de fichier, en-tête, pièces jointes, adresses web, historique,
//! aide à l'écriture, événements de Claude Code, outils de l'application.
//! Aucun accès au disque, à l'horloge ni au réseau.

pub mod agenda_12;
pub mod annotations;
pub mod app_tool_part;
pub mod app_tools;
pub mod attachment_name;
pub mod attachments;
pub mod canvas;
pub mod canvas_color;
pub mod canvas_edit;
mod canvas_edit_input;
mod canvas_kept;
mod canvas_merge;
pub mod canvas_reading;
mod canvas_write;
pub mod claude;
pub mod conflict;
pub mod connection_key;
pub mod content_type;
pub mod crm;
pub mod default_names;
pub mod diagnostic;
pub mod diff;
pub mod error_text;
pub mod export;
pub mod external_servers;
pub mod favorites;
pub mod favorites_note;
pub mod file_name;
pub mod folder;
mod folder_comparison;
pub mod front_matter;
pub mod health;
pub mod history;
pub mod journal;
pub mod json;
pub mod links;
mod markdown_name;
pub mod meaning;
pub mod meaning_vector;
pub mod mind_map;
pub mod mind_map_editing;
pub mod mind_map_reading;
pub mod note;
pub mod plain_text;
mod random;
pub mod ranking;
pub mod reading;
pub mod replacing;
pub mod reporting;
pub mod research_notebook;
pub mod saving;
pub mod search;
pub mod segments;
pub mod tag;
pub mod template;
pub mod title;
pub mod unique_title;
pub mod voice_input;
pub mod voice_shortcut;
pub mod web_address;
pub mod writing;

pub use attachment_name::{
    AttachmentKind, AttachmentName, InvalidMoment, Moment, RefusedAttachment,
};
pub use conflict::{Fingerprint, InvalidFingerprint};
pub use content_type::ContentType;
pub use error_text::{ErrorText, HasErrorText};
pub use file_name::{FileName, InvalidFileName};
pub use folder::{Folder, FolderName, InvalidFolderName, NotePath};
pub use meaning::{Architecture, MeaningModel, ModelFile, ModelFileInfo};
pub use meaning_vector::{InvalidMeaningVector, MeaningVector, dot_product};
pub use note::{Modified, NoteOrder, NoteSummary};
pub use title::Title;
pub use web_address::WebAddress;
