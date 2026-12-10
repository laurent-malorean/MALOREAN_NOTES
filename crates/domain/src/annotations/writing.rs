//! Annoter : les changements que le geste écrit dans la note (`doc/format/note.md`, « Ce que
//! l'application réécrit » ; `doc/specs/annotations.md`, § 2.7 « Écriture » et § 2.8
//! « Disposition »).
//!
//! Le domaine n'écrit jamais le texte entier : il rend des changements calculés contre le texte
//! reçu, que l'éditeur applique en une seule transaction.

use std::ops::Range;

use super::annotation_text::AnnotationText;
use super::id::AnnotationId;
use super::reading::read_annotations;
use super::refusal::RefusedAnnotation;
use super::target::{AnnotationTarget, annotation_target, definitions};
use crate::ContentType;

/// La marque qui ouvre et ferme un passage.
const HIGHLIGHT: &str = "==";
/// Ce qui sépare une définition d'annotation de la précédente : un simple retour à la ligne.
const GLUED: &str = "\n";
/// Ce qui sépare la première définition d'annotation du reste de la note : une ligne vide.
const APART: &str = "\n\n";
/// La fin de ligne écrite : toujours `LF`.
const LINE_END: &str = "\n";

/// Un changement du texte, en octets UTF-8 du texte reçu : `from..to` est remplacé par `insert`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextChange {
    /// Le début de ce qui est remplacé.
    pub from: usize,
    /// La fin de ce qui est remplacé (égale à `from` pour une insertion).
    pub to: usize,
    /// Le texte mis à la place.
    pub insert: String,
}

/// Ce qu'un geste d'annotation demande à l'éditeur d'appliquer au texte de la note.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AnnotationChange {
    /// L'annotation concernée.
    pub id: AnnotationId,
    /// Les changements, dans l'ordre du texte, sans recouvrement, à appliquer ensemble ; deux
    /// insertions à la même position s'appliquent dans l'ordre de la liste.
    pub changes: Vec<TextChange>,
}

/// Ce que donne « Annoter ».
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Annotating {
    /// Les changements qui écrivent l'annotation neuve.
    Change(AnnotationChange),
    /// La sélection est exactement le passage de cette annotation : rien n'est écrit, l'écran
    /// ouvre sa carte d'annotation.
    Existing(AnnotationId),
}

/// Annoter la sélection `selection` (en octets UTF-8) du contenu `content` de type `kind` avec le
/// texte `text` : le passage est entouré de `==` et suivi du renvoi `[^a-xxxx]`, la définition
/// `[^a-xxxx]: texte` est ajoutée après la dernière ligne non vide de la note (collée à une
/// définition d'annotation qui la finit, sinon après une ligne vide), et la note finit par une
/// fin de ligne. L'identifiant est le premier tirage de `draw` qui ne reprend aucun renvoi du
/// texte ([`AnnotationId::fresh_with`]).
///
/// # Errors
///
/// [`RefusedAnnotation`] : la raison pour laquelle la sélection ne s'annote pas
/// ([`annotation_target`]).
pub fn annotate(
    content: &str,
    kind: ContentType,
    selection: Range<usize>,
    text: &AnnotationText,
    draw: impl FnMut() -> u64,
) -> Result<Annotating, RefusedAnnotation> {
    Ok(match annotation_target(content, kind, selection)? {
        AnnotationTarget::Annotated(id) => Annotating::Existing(id),
        AnnotationTarget::New(passage) => {
            let id = AnnotationId::fresh_with(content, draw);
            Annotating::Change(AnnotationChange {
                changes: changes(content, &passage, &id, &text.written()),
                id,
            })
        }
    })
}

/// Les changements qui annotent `passage` sous l'identifiant `id` avec le texte `text`, déjà mis en
/// lignes de définition ([`AnnotationText::written`]).
pub(super) fn changes(
    content: &str,
    passage: &Range<usize>,
    id: &AnnotationId,
    text: &str,
) -> Vec<TextChange> {
    let end = last_line_end(content);
    let glued = definitions(&read_annotations(content))
        .iter()
        .any(|lines| lines.end == end);
    let separator = if glued { GLUED } else { APART };
    let line_end = if content[end..].contains(LINE_END) {
        ""
    } else {
        LINE_END
    };
    vec![
        insertion(passage.start, HIGHLIGHT.to_owned()),
        insertion(passage.end, format!("{HIGHLIGHT}[^{id}]")),
        insertion(end, format!("{separator}[^{id}]: {text}{line_end}")),
    ]
}

/// Le texte `content` après les changements `changes` (dans l'ordre du texte, sans recouvrement).
pub(super) fn applied(content: &str, changes: &[TextChange]) -> String {
    let mut out = String::with_capacity(content.len());
    let mut kept = 0;
    for change in changes {
        out.push_str(&content[kept..change.from]);
        out.push_str(&change.insert);
        kept = change.to;
    }
    out.push_str(&content[kept..]);
    out
}

fn insertion(at: usize, insert: String) -> TextChange {
    TextChange {
        from: at,
        to: at,
        insert,
    }
}

/// La fin de la dernière ligne non vide de `content`, sans sa fin de ligne ; le début du texte
/// s'il n'en a pas.
fn last_line_end(content: &str) -> usize {
    let mut end = 0;
    let mut start = 0;
    for piece in content.split_inclusive(LINE_END) {
        let line = piece.trim_end_matches(['\n', '\r']);
        if !line.trim().is_empty() {
            end = start + line.len();
        }
        start += piece.len();
    }
    end
}

#[cfg(test)]
#[path = "writing_tests.rs"]
mod tests;
