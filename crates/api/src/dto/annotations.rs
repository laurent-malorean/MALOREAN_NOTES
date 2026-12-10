//! Les annotations d'une note, telles que l'interface les reçoit : ce que lit le domaine, la cible
//! d'une sélection et les changements d'un geste.
//!
//! Le domaine compte en octets UTF-8, l'éditeur en unités UTF-16 : toute position part d'ici en
//! UTF-16, convertie par [`TextUnits`], jamais par l'écran. Le domaine ne rédige aucune phrase : un
//! refus part comme un code, dont l'écran tire le texte du catalogue `locales/`.

use std::ops::Range;

use domain::annotations::{
    AnnotatedPassage, Annotating, Annotation, AnnotationChange, AnnotationTarget, AnnotationsRead,
    RefusedAnnotation, TextChange, TextUnits,
};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Une étendue du texte montré, en unités UTF-16 : de `from` (compris) à `to` (exclu).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TextSpanItem {
    /// Le début.
    #[ts(type = "number")]
    pub from: usize,
    /// La fin, exclue ; égale à `from` pour une étendue vide.
    #[ts(type = "number")]
    pub to: usize,
}

/// Un passage annoté : ses trois zones et le bloc où il tient.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AnnotatedPassageItem {
    /// Le `==` d'ouverture.
    pub opening: TextSpanItem,
    /// Le texte du passage, jamais vide.
    pub text: TextSpanItem,
    /// Le `==` de fermeture et le renvoi d'annotation qui le suit.
    pub closing: TextSpanItem,
    /// Le bloc (paragraphe, puce, titre…) où le passage tient.
    pub block: TextSpanItem,
}

/// Une annotation de la note.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AnnotationItem {
    /// Son identifiant (`a-7k2q`), à renvoyer pour la modifier ou la supprimer.
    pub id: String,
    /// Son texte, sur une seule ligne ; vide pour une définition écrite à la main sans texte.
    pub text: String,
    /// Son passage.
    pub passage: AnnotatedPassageItem,
    /// Sa définition `[^a-xxxx]: texte`, lignes de suite comprises, sans la fin de la dernière.
    pub definition: TextSpanItem,
    /// La zone de la définition : ses lignes et la fin de ligne qui les sépare de la ligne d'avant
    /// (au début du texte, leur propre fin de ligne). Elle part avec l'annotation, seule ou avec
    /// d'autres.
    pub definition_zone: TextSpanItem,
    /// La séparation du groupe de définitions collées où est la sienne : la ligne vide qui part
    /// quand toutes les annotations qui portent cette même séparation partent ensemble ; rien si
    /// elle ne part jamais ainsi.
    pub separation: Option<TextSpanItem>,
}

/// Les annotations d'une note, dans l'ordre de leurs passages.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AnnotationsItem {
    /// Faux si le contenu ne s'annote pas (seule une note ordinaire s'annote) : aucune annotation
    /// n'y est lue et l'écran cache le panneau.
    pub annotable: bool,
    /// Les annotations lues.
    pub annotations: Vec<AnnotationItem>,
}

/// Un changement du texte montré : `from..to` est remplacé par `insert`, en unités UTF-16.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AnnotationTextChangeItem {
    /// Le début de ce qui est remplacé.
    #[ts(type = "number")]
    pub from: usize,
    /// La fin de ce qui est remplacé ; égale à `from` pour une insertion.
    #[ts(type = "number")]
    pub to: usize,
    /// Le texte mis à la place.
    pub insert: String,
}

/// La raison pour laquelle « Annoter » est refusé, ou pour laquelle une annotation ne se change
/// pas : un code, dont le texte vu de l'utilisateur vient du catalogue de l'interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum AnnotationRefusalItem {
    /// Le contenu ne s'annote pas.
    NotAnnotable,
    /// Un bord de la sélection n'est pas une position du texte.
    Position,
    /// Aucune sélection.
    NoSelection,
    /// La sélection ne tient pas dans un seul bloc.
    NotInOneBlock,
    /// La sélection touche du code.
    Code,
    /// La sélection chevauche une annotation.
    Overlap,
    /// La sélection contient `==` ou finit par `\`.
    Marks,
    /// La sélection coupe un gras, du code en ligne, un lien ou une image.
    CutMarkup,
    /// La sélection touche l'en-tête.
    Header,
    /// La sélection touche le titre `#` de la note.
    NoteTitle,
    /// La sélection touche une ligne de tableau.
    Table,
    /// La sélection est dans un lien entre notes.
    NoteLink,
    /// La sélection touche une adresse web.
    WebAddress,
    /// La sélection touche un commentaire HTML.
    Comment,
    /// La note finit dans une zone non lue.
    UnreadEnd,
    /// Le texte de l'annotation est vide.
    EmptyText,
    /// Le texte de l'annotation ouvre un commentaire HTML.
    CommentOpening,
    /// Une ligne du texte, après la première, ouvre un bloc de code (`` ``` `` ou `~~~`).
    CodeFence,
    /// Aucune annotation de la note n'a cet identifiant.
    UnknownAnnotation,
}

/// Ce que donnerait « Annoter » sur une sélection.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum AnnotationTargetItem {
    /// Un passage neuf : la sélection sans ses espaces ni ses fins de ligne de bord, en unités
    /// UTF-16.
    New {
        /// Le début du passage.
        #[ts(type = "number")]
        from: usize,
        /// La fin du passage, exclue.
        #[ts(type = "number")]
        to: usize,
    },
    /// La sélection est exactement le passage de cette annotation : l'écran ouvre sa carte.
    Annotated {
        /// L'identifiant de l'annotation.
        id: String,
    },
    /// La sélection ne s'annote pas.
    Refused {
        /// Pourquoi.
        reason: AnnotationRefusalItem,
    },
}

/// Ce que donne un geste d'annotation (annoter, modifier, supprimer).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum AnnotationOutcomeItem {
    /// Les changements que l'éditeur applique ensemble, en une seule transaction.
    Changed {
        /// L'annotation concernée.
        id: String,
        /// Les changements, dans l'ordre du texte, sans recouvrement ; deux insertions à la même
        /// position s'appliquent dans l'ordre de la liste.
        changes: Vec<AnnotationTextChangeItem>,
    },
    /// La sélection est exactement le passage de cette annotation : rien n'est à écrire, l'écran
    /// ouvre sa carte.
    Existing {
        /// L'identifiant de l'annotation.
        id: String,
    },
    /// Le geste est refusé.
    Refused {
        /// Pourquoi.
        reason: AnnotationRefusalItem,
    },
}

/// La sélection de `from` à `to` (en unités UTF-16) en octets UTF-8 du texte que décrit `units`.
///
/// # Errors
///
/// [`RefusedAnnotation::Position`] pour un bord après la fin du texte ou au milieu d'une paire de
/// substitution (un emoji compte deux unités). Une sélection renversée (`from` après `to`) est
/// rendue telle quelle : le domaine la refuse comme « aucune sélection ».
pub(crate) fn bytes_of(
    units: &TextUnits,
    from: usize,
    to: usize,
) -> Result<Range<usize>, RefusedAnnotation> {
    let byte = |unit| units.to_utf8(unit).map_err(RefusedAnnotation::Position);
    Ok(byte(from)?..byte(to)?)
}

/// Les annotations lues dans le texte `units` décrit, positions en UTF-16.
pub(crate) fn annotations_item(read: &AnnotationsRead, units: &TextUnits) -> AnnotationsItem {
    AnnotationsItem {
        annotable: true,
        annotations: read
            .annotations
            .iter()
            .map(|annotation| annotation_item(annotation, units))
            .collect(),
    }
}

/// Ce que l'écran reçoit d'un contenu qui ne s'annote pas : aucune annotation.
pub(crate) fn not_annotable_item() -> AnnotationsItem {
    AnnotationsItem {
        annotable: false,
        annotations: Vec::new(),
    }
}

fn annotation_item(annotation: &Annotation, units: &TextUnits) -> AnnotationItem {
    AnnotationItem {
        id: annotation.id.as_str().to_owned(),
        text: annotation.text.clone(),
        passage: passage_item(&annotation.passage, units),
        definition: span(&annotation.definition, units),
        definition_zone: span(&annotation.definition_zone, units),
        separation: annotation
            .separation
            .as_ref()
            .map(|separation| span(separation, units)),
    }
}

fn passage_item(passage: &AnnotatedPassage, units: &TextUnits) -> AnnotatedPassageItem {
    AnnotatedPassageItem {
        opening: span(&passage.opening, units),
        text: span(&passage.text, units),
        closing: span(&passage.closing, units),
        block: span(&passage.block, units),
    }
}

fn span(range: &Range<usize>, units: &TextUnits) -> TextSpanItem {
    TextSpanItem {
        from: units.utf16_at_or_before(range.start),
        to: units.utf16_at_or_before(range.end),
    }
}

/// La cible d'une sélection, positions en UTF-16 ; un refus part comme un code.
pub(crate) fn target_item(
    target: Result<AnnotationTarget, RefusedAnnotation>,
    units: &TextUnits,
) -> AnnotationTargetItem {
    match target {
        Ok(AnnotationTarget::New(passage)) => {
            let passage = span(&passage, units);
            AnnotationTargetItem::New {
                from: passage.from,
                to: passage.to,
            }
        }
        Ok(AnnotationTarget::Annotated(id)) => AnnotationTargetItem::Annotated {
            id: id.as_str().to_owned(),
        },
        Err(refused) => AnnotationTargetItem::Refused {
            reason: refused.into(),
        },
    }
}

/// Ce que donne « Annoter », positions en UTF-16.
pub(crate) fn annotating_outcome(
    annotating: Result<Annotating, RefusedAnnotation>,
    units: &TextUnits,
) -> AnnotationOutcomeItem {
    match annotating {
        Ok(Annotating::Change(change)) => changed_outcome(&change, units),
        Ok(Annotating::Existing(id)) => AnnotationOutcomeItem::Existing {
            id: id.as_str().to_owned(),
        },
        Err(refused) => refused_outcome(refused),
    }
}

/// Ce que donnent « Modifier » et « Supprimer », positions en UTF-16.
pub(crate) fn change_outcome(
    change: Result<AnnotationChange, RefusedAnnotation>,
    units: &TextUnits,
) -> AnnotationOutcomeItem {
    match change {
        Ok(change) => changed_outcome(&change, units),
        Err(refused) => refused_outcome(refused),
    }
}

/// Le refus d'un geste, sans avoir lu le texte.
pub(crate) fn refused_outcome(refused: RefusedAnnotation) -> AnnotationOutcomeItem {
    AnnotationOutcomeItem::Refused {
        reason: refused.into(),
    }
}

fn changed_outcome(change: &AnnotationChange, units: &TextUnits) -> AnnotationOutcomeItem {
    AnnotationOutcomeItem::Changed {
        id: change.id.as_str().to_owned(),
        changes: change
            .changes
            .iter()
            .map(|change| text_change_item(change, units))
            .collect(),
    }
}

fn text_change_item(change: &TextChange, units: &TextUnits) -> AnnotationTextChangeItem {
    AnnotationTextChangeItem {
        from: units.utf16_at_or_before(change.from),
        to: units.utf16_at_or_before(change.to),
        insert: change.insert.clone(),
    }
}

impl From<RefusedAnnotation> for AnnotationRefusalItem {
    fn from(refused: RefusedAnnotation) -> Self {
        match refused {
            RefusedAnnotation::NotAnnotable => Self::NotAnnotable,
            RefusedAnnotation::Position(_) => Self::Position,
            RefusedAnnotation::NoSelection => Self::NoSelection,
            RefusedAnnotation::NotInOneBlock => Self::NotInOneBlock,
            RefusedAnnotation::Code => Self::Code,
            RefusedAnnotation::Overlap => Self::Overlap,
            RefusedAnnotation::Marks => Self::Marks,
            RefusedAnnotation::CutMarkup => Self::CutMarkup,
            RefusedAnnotation::Header => Self::Header,
            RefusedAnnotation::NoteTitle => Self::NoteTitle,
            RefusedAnnotation::Table => Self::Table,
            RefusedAnnotation::NoteLink => Self::NoteLink,
            RefusedAnnotation::WebAddress => Self::WebAddress,
            RefusedAnnotation::Comment => Self::Comment,
            RefusedAnnotation::UnreadEnd => Self::UnreadEnd,
            RefusedAnnotation::EmptyText => Self::EmptyText,
            RefusedAnnotation::CommentOpening => Self::CommentOpening,
            RefusedAnnotation::CodeFence => Self::CodeFence,
            RefusedAnnotation::UnknownAnnotation => Self::UnknownAnnotation,
        }
    }
}

#[cfg(test)]
#[path = "annotations_tests.rs"]
mod tests;
