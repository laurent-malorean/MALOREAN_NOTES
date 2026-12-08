//! Les annotations d'une note : un texte court attaché à un passage, écrit dans la note en Markdown
//! portable (`doc/format/note.md`, « Annotations » ; spécification `doc/specs/annotations.md`).
//!
//! Tout est pur : le domaine reçoit le texte et rend des positions et des changements ; l'écran et
//! le disque ne sont jamais touchés ici.

mod blocks;
mod definitions;
mod id;
mod reading;
mod text;
mod units;

pub use blocks::PassageBlocks;
pub use id::{AnnotationId, InvalidAnnotationId};
pub use reading::{
    AnnotatedPassage, Annotation, AnnotationsRead, OrphanAnnotation, read_annotations,
    read_passages,
};
pub use text::{annotation_texts, indexed_text, text_without_annotations};
pub use units::{RefusedPosition, TextUnits};

#[cfg(test)]
mod shared_cases_tests;
