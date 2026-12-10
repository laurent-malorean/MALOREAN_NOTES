//! L'Inbox (spécification `doc/specs/inbox.md`, format `doc/format/inbox.md`) : jeter vite un texte,
//! une adresse web, une image ou un PDF, puis dépiler en collant chaque élément dans une note. Les
//! règles pures : lire et écrire la note d'un élément, ranger les éléments par semaine, dire ce qu'un
//! élément devient une fois collé. Aucun accès au disque ni à l'horloge : le moment est toujours
//! donné.

mod error;
mod folder;
mod item;
mod item_write;
mod settings;
mod week;

pub use error::InboxError;
pub use folder::{FOLDER, inbox_folder, is_inbox_place, without_inbox_folder};
pub use item::{
    InboxContent, InboxItem, InboxKind, InboxUnreadable, PREVIEW_LINES, TYPE, WebPage, clean_text,
    web_address_only,
};
pub use item_write::{Pasted, new_content, pasted, with_text};
pub use settings::InboxSettings;
pub use week::{InboxWeek, IsoWeek, Placing, arrival_number, by_week, item_name};
