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
use super::text::with_line_end;
use super::writing::{AnnotationChange, TextChange};

/// Changer le texte de l'annotation `id` : un seul changement, qui réécrit la définition sur une
/// seule ligne `[^a-xxxx]: texte` (ses lignes de suite écrites à la main disparaissent avec lui) ;
/// la fin de ligne de la définition, le passage, son renvoi et le reste de la note sont intacts.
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
            insert: format!("[^{id}]: {}", text.as_str()),
        }],
    })
}

/// Supprimer l'annotation `id` : le `==` d'ouverture, le `==` de fermeture avec son renvoi et la
/// définition (lignes de suite comprises) disparaissent ; le texte du passage reste à sa place.
/// Voir [`definition_zone`] pour ce qui part avec la définition.
///
/// # Errors
///
/// [`RefusedAnnotation::UnknownAnnotation`] si aucune annotation de `content` n'a cet identifiant.
pub fn remove(content: &str, id: &AnnotationId) -> Result<AnnotationChange, RefusedAnnotation> {
    let annotation = read_annotations(content)
        .annotations
        .into_iter()
        .find(|annotation| annotation.id == *id)
        .ok_or(RefusedAnnotation::UnknownAnnotation)?;
    let mut zones = [
        annotation.passage.opening,
        annotation.passage.closing,
        definition_zone(content, &annotation.definition),
    ];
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
    let orphan = read_annotations(content)
        .orphans
        .into_iter()
        .find(|orphan| orphan.id == *id)
        .ok_or(RefusedAnnotation::UnknownAnnotation)?;
    Ok(deletions(
        id,
        [definition_zone(content, &orphan.definition)],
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

/// Ce qui part avec la définition `definition` (ses lignes, sans la fin de la dernière).
///
/// Une définition suivie d'une ligne qui n'est pas vide part avec sa fin de ligne. Une définition
/// suivie d'une ligne vide ou de la fin de la note est la dernière de son groupe : elle part avec
/// le retour à la ligne qui la précède et, si la ligne qui la précède est vide (la séparation que
/// « Annoter » écrit), avec cette ligne vide ; sa propre fin de ligne reste, c'est celle de la
/// ligne d'avant. Ainsi annoter puis supprimer rend la note telle qu'elle était, et supprimer l'une
/// de trois définitions collées laisse les deux autres collées.
fn definition_zone(content: &str, definition: &Range<usize>) -> Range<usize> {
    let whole = with_line_end(content, definition.clone());
    let next = content[whole.end..].split('\n').next().unwrap_or_default();
    if !next.trim().is_empty() {
        return whole;
    }
    let Some(previous_end) = line_end_before(content, definition.start) else {
        return whole;
    };
    let previous_start = content[..previous_end].rfind('\n').map_or(0, |at| at + 1);
    let start = if content[previous_start..previous_end].trim().is_empty() {
        line_end_before(content, previous_start).unwrap_or(previous_start)
    } else {
        previous_end
    };
    start..definition.end
}

/// La fin (sans sa fin de ligne) de la ligne qui précède la position `at`, début d'une ligne ;
/// rien au début du texte.
fn line_end_before(content: &str, at: usize) -> Option<usize> {
    let before = content[..at].strip_suffix('\n')?;
    Some(before.strip_suffix('\r').unwrap_or(before).len())
}

#[cfg(test)]
#[path = "editing_tests.rs"]
mod tests;
