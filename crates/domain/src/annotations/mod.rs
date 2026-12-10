//! Les annotations d'une note : un texte court attaché à un passage, écrit dans la note en Markdown
//! portable (`doc/format/note.md`, « Annotations » ; spécification `doc/specs/annotations.md`).
//!
//! Tout est pur : le domaine reçoit le texte et rend des positions et des changements ; l'écran et
//! le disque ne sont jamais touchés ici.

mod annotation_text;
mod blocks;
mod definitions;
mod editing;
mod id;
mod inline;
mod panel;
mod reading;
mod refusal;
mod removal;
mod target;
mod text;
mod units;
mod writing;

pub use annotation_text::AnnotationText;
pub use blocks::{PassageBlocks, UnreadKind, UnreadZone};
pub use editing::{change_text, remove, remove_orphan};
pub use id::{AnnotationId, InvalidAnnotationId};
pub use panel::AnnotationsPanel;
pub use reading::{
    AnnotatedPassage, Annotation, AnnotationsRead, OrphanAnnotation, read_annotations,
    read_passages,
};
pub use refusal::RefusedAnnotation;
pub use target::{AnnotationTarget, annotation_target};
pub use text::{
    annotation_texts, indexed_text, text_and_annotation_texts, text_without_annotations,
};
pub use units::{RefusedPosition, TextUnits};
pub use writing::{Annotating, AnnotationChange, TextChange, annotate};

#[cfg(test)]
mod shared_cases_tests;

#[cfg(test)]
mod title_tests;
