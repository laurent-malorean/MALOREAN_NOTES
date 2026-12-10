//! Modifier, supprimer, retirer une orpheline : les changements que le geste écrit dans la note
//! (`doc/specs/annotations.md`, §§ 2.3, 2.7 « Écriture » et 2.8 ; `doc/format/note.md`, « Ce que
//! l'application réécrit »).
//!
//! Comme pour annoter ([`super::writing`]), le domaine rend des changements calculés contre le
//! texte reçu, dans l'ordre du texte et sans recouvrement. Seule la définition **lue** (la
//! première de son identifiant) est touchée : une seconde définition reste telle quelle.

use std::ops::Range;

use super::annotation_text::AnnotationText;
use super::id::AnnotationId;
use super::reading::read_annotations;
use super::refusal::RefusedAnnotation;
use super::removal::removed_zones;
use super::writing::{AnnotationChange, TextChange};

/// Changer le texte de l'annotation `id` : un seul changement, qui réécrit la définition
/// `[^a-xxxx]: texte`, ses lignes suivantes indentées de 4 espaces ([`AnnotationText::written`] ;
/// les anciennes lignes de suite disparaissent avec lui) ; la fin de ligne de la définition, le
/// passage, son renvoi et le reste de la note sont intacts.
///
/// # Errors
///
/// [`RefusedAnnotation::UnknownAnnotation`] si aucune annotation de `content` n'a cet identifiant
/// (une orpheline n'est pas une annotation).
pub fn change_text(
    content: &str,
    id: &AnnotationId,
    text: &AnnotationText,
) -> Result<AnnotationChange, RefusedAnnotation> {
    let annotation = read_annotations(content)
        .annotations
        .into_iter()
        .find(|annotation| annotation.id == *id)
        .ok_or(RefusedAnnotation::UnknownAnnotation)?;
    Ok(AnnotationChange {
        id: id.clone(),
        changes: vec![TextChange {
            from: annotation.definition.start,
            to: annotation.definition.end,
            insert: format!("[^{id}]: {}", text.written()),
        }],
    })
}

/// Supprimer l'annotation `id` : le `==` d'ouverture, le `==` de fermeture avec son renvoi et la
/// définition (lignes de suite comprises) disparaissent ; le texte du passage reste à sa place.
/// Ce qui part avec la définition suit la règle des retraits (`removal.rs`) : sa zone et, si elle
/// est la seule de son groupe, la ligne vide qui la sépare du texte.
///
/// # Errors
///
/// [`RefusedAnnotation::UnknownAnnotation`] si aucune annotation de `content` n'a cet identifiant.
pub fn remove(content: &str, id: &AnnotationId) -> Result<AnnotationChange, RefusedAnnotation> {
    let read = read_annotations(content);
    let annotation = read
        .annotations
        .iter()
        .find(|annotation| annotation.id == *id)
        .ok_or(RefusedAnnotation::UnknownAnnotation)?;
    let mut zones = removed_zones(
        content,
        &read.definitions(),
        std::slice::from_ref(&annotation.definition),
    );
    zones.extend([
        annotation.passage.opening.clone(),
        annotation.passage.closing.clone(),
    ]);
    zones.sort_by_key(|zone| zone.start);
    Ok(deletions(id, zones))
}

/// Retirer l'annotation orpheline `id` : sa définition (lignes de suite comprises) disparaît, de
/// la même façon que pour [`remove`] ; un renvoi `[^a-xxxx]` resté dans le texte n'est pas touché.
///
/// # Errors
///
/// [`RefusedAnnotation::UnknownAnnotation`] si `content` n'a pas d'orpheline de cet identifiant.
pub fn remove_orphan(
    content: &str,
    id: &AnnotationId,
) -> Result<AnnotationChange, RefusedAnnotation> {
    let read = read_annotations(content);
    let orphan = read
        .orphans
        .iter()
        .find(|orphan| orphan.id == *id)
        .ok_or(RefusedAnnotation::UnknownAnnotation)?;
    Ok(deletions(
        id,
        removed_zones(
            content,
            &read.definitions(),
            std::slice::from_ref(&orphan.definition),
        ),
    ))
}

fn deletions(id: &AnnotationId, zones: impl IntoIterator<Item = Range<usize>>) -> AnnotationChange {
    AnnotationChange {
        id: id.clone(),
        changes: zones
            .into_iter()
            .map(|zone| TextChange {
                from: zone.start,
                to: zone.end,
                insert: String::new(),
            })
            .collect(),
    }
}

#[cfg(test)]
#[path = "editing_tests.rs"]
mod tests;
