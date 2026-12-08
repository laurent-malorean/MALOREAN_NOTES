//! Les annotations d'une note vues depuis l'interface : lire celles du texte montré, trouver la
//! cible d'une sélection, annoter, changer le texte d'une annotation, la supprimer.
//!
//! Le texte vit dans l'éditeur, pas dans Rust (`doc/changes/annotations/technical-plan.md`, § 0) :
//! l'écran envoie le texte montré en entier, avec des positions en unités UTF-16, et Rust répond
//! par des positions UTF-16 et des changements que l'éditeur applique. Ces méthodes ne lisent ni
//! n'écrivent rien (ni disque, ni index) : le texte est écrit par l'enregistrement de la note, qui
//! passe déjà par `NoteEdit`. Chaque règle est celle du domaine ; ici, seulement des conversions.

use domain::annotations::{
    AnnotationId, AnnotationText, RefusedAnnotation, TextUnits, annotate, annotation_target,
    change_text, read_annotations, remove,
};
use domain::{ContentType, random};

use super::Session;
use crate::dto::{
    annotating_outcome, annotations_item, bytes_of, change_outcome, not_annotable_item,
    refused_outcome, target_item,
};
use crate::{AnnotationOutcomeItem, AnnotationTargetItem, AnnotationsItem};

impl Session {
    /// Les annotations du texte `text`, dans l'ordre de leurs passages, avec leurs positions en
    /// unités UTF-16. Un contenu qui ne s'annote pas (tout sauf une note ordinaire) n'en a aucune
    /// et le dit : `annotable` est faux.
    #[must_use]
    pub fn read_annotations(&self, text: &str) -> AnnotationsItem {
        if !ContentType::of(text).is_annotable() {
            return not_annotable_item();
        }
        annotations_item(&read_annotations(text), &TextUnits::new(text))
    }

    /// Ce que donnerait « Annoter » sur la sélection de `from` à `to` (unités UTF-16) du texte
    /// `text` : un passage neuf, une annotation existante, ou le code du refus.
    #[must_use]
    pub fn annotation_target(&self, text: &str, from: usize, to: usize) -> AnnotationTargetItem {
        let units = TextUnits::new(text);
        let target = bytes_of(&units, from, to)
            .and_then(|selection| annotation_target(text, ContentType::of(text), selection));
        target_item(target, &units)
    }

    /// Annoter la sélection de `from` à `to` (unités UTF-16) du texte `text` avec `remark` : les
    /// changements que l'éditeur applique en une transaction, l'annotation existante si la
    /// sélection est exactement son passage, ou le code du refus. L'identifiant est tiré ici.
    #[must_use]
    pub fn annotate_selection(
        &self,
        text: &str,
        from: usize,
        to: usize,
        remark: &str,
    ) -> AnnotationOutcomeItem {
        annotate_with(text, from, to, remark, random)
    }

    /// Changer le texte de l'annotation `id` en `remark` : un seul changement, qui réécrit sa
    /// définition ; ou le code du refus (contenu non annotable, texte vide, annotation inconnue).
    #[must_use]
    pub fn change_annotation(&self, text: &str, id: &str, remark: &str) -> AnnotationOutcomeItem {
        let units = TextUnits::new(text);
        let change = annotable(text)
            .and_then(|()| known(id))
            .and_then(|id| Ok((id, AnnotationText::new(remark)?)))
            .and_then(|(id, remark)| change_text(text, &id, &remark));
        change_outcome(change, &units)
    }

    /// Supprimer l'annotation `id` : les changements qui retirent ses marques et sa définition, le
    /// texte du passage reste ; ou le code du refus (contenu non annotable, annotation inconnue).
    #[must_use]
    pub fn remove_annotation(&self, text: &str, id: &str) -> AnnotationOutcomeItem {
        let units = TextUnits::new(text);
        let change = annotable(text)
            .and_then(|()| known(id))
            .and_then(|id| remove(text, &id));
        change_outcome(change, &units)
    }
}

/// « Annoter » avec le tirage `draw` (le domaine ne lit aucun hasard : il le reçoit).
fn annotate_with(
    text: &str,
    from: usize,
    to: usize,
    remark: &str,
    draw: impl FnMut() -> u64,
) -> AnnotationOutcomeItem {
    let units = TextUnits::new(text);
    let remark = match AnnotationText::new(remark) {
        Ok(remark) => remark,
        Err(refused) => return refused_outcome(refused),
    };
    let annotating = bytes_of(&units, from, to)
        .and_then(|selection| annotate(text, ContentType::of(text), selection, &remark, draw));
    annotating_outcome(annotating, &units)
}

/// Refuse un contenu qui ne s'annote pas : ni changer ni supprimer n'y touchent.
fn annotable(text: &str) -> Result<(), RefusedAnnotation> {
    if ContentType::of(text).is_annotable() {
        Ok(())
    } else {
        Err(RefusedAnnotation::NotAnnotable)
    }
}

/// L'identifiant écrit `id` ; un texte qui n'en est pas un n'est celui d'aucune annotation.
fn known(id: &str) -> Result<AnnotationId, RefusedAnnotation> {
    AnnotationId::parse(id).map_err(|_| RefusedAnnotation::UnknownAnnotation)
}

#[cfg(test)]
#[path = "annotations_tests.rs"]
mod tests;
