//! La cible d'une sélection : ce que donnerait « Annoter » sur elle (`doc/specs/annotations.md`,
//! §§ 2.1, 2.7 « Sélection refusée » et 2.8 « Ce qui se refuse »).

use std::ops::Range;

use super::blocks::{PassageBlocks, UnreadKind, UnreadZone};
use super::id::AnnotationId;
use super::reading::{AnnotatedPassage, AnnotationsRead, read_annotations};
use super::refusal::RefusedAnnotation;
use super::units::RefusedPosition;
use crate::ContentType;

/// Les caractères de bord d'une sélection exclus du passage : espaces et fins de ligne.
const EDGES: [char; 4] = [' ', '\t', '\r', '\n'];

/// Ce que donnerait « Annoter » sur une sélection permise.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AnnotationTarget {
    /// Un passage neuf, en octets UTF-8 : la sélection sans ses espaces ni ses fins de ligne de
    /// bord.
    New(Range<usize>),
    /// La sélection est exactement le passage de cette annotation : « Annoter » ouvre sa carte
    /// d'annotation et n'écrit rien.
    Annotated(AnnotationId),
}

/// La cible de la sélection `selection` (en octets UTF-8) dans le contenu `content` de type
/// `kind`.
///
/// La sélection, sans ses espaces ni ses fins de ligne de bord, est exactement un passage annoté
/// (ses `==` et son renvoi pris ou non) : c'est cette annotation. Sinon elle est un passage neuf
/// si elle tient dans un seul bloc d'un passage, hors du code et sans chevaucher aucune
/// annotation (ni passage ni définition).
///
/// # Errors
///
/// [`RefusedAnnotation`] : la raison du refus, dans cet ordre : contenu non annotable, bord hors
/// du texte ou au milieu d'un caractère, aucune sélection, code, plusieurs blocs, chevauchement.
pub fn annotation_target(
    content: &str,
    kind: ContentType,
    selection: Range<usize>,
) -> Result<AnnotationTarget, RefusedAnnotation> {
    if !kind.is_annotable() {
        return Err(RefusedAnnotation::NotAnnotable);
    }
    position(content, selection.start)?;
    position(content, selection.end)?;
    let passage = without_edges(content, selection).ok_or(RefusedAnnotation::NoSelection)?;
    let read = read_annotations(content);
    if let Some(annotation) = read
        .annotations
        .iter()
        .find(|annotation| is_exactly(&annotation.passage, &passage))
    {
        return Ok(AnnotationTarget::Annotated(annotation.id.clone()));
    }
    let blocks = PassageBlocks::of(content).with_definitions(definitions(&read));
    let zones: Vec<&UnreadZone> = blocks.zones_meeting(passage.clone()).collect();
    if zones.iter().any(|zone| is_code(zone, &passage)) {
        return Err(RefusedAnnotation::Code);
    }
    let block = blocks.block_of(passage.start);
    if block.is_none() || blocks.block_of(passage.end - 1) != block {
        return Err(RefusedAnnotation::NotInOneBlock);
    }
    let in_definition = zones.iter().any(|zone| zone.kind == UnreadKind::Definition);
    if in_definition || overlaps_a_passage(&read, &passage) {
        return Err(RefusedAnnotation::Overlap);
    }
    Ok(AnnotationTarget::New(passage))
}

/// Refuse une position après la fin du texte ou au milieu d'un caractère.
fn position(content: &str, at: usize) -> Result<(), RefusedAnnotation> {
    if at > content.len() {
        Err(RefusedAnnotation::Position(RefusedPosition::OutOfText))
    } else if content.is_char_boundary(at) {
        Ok(())
    } else {
        Err(RefusedAnnotation::Position(
            RefusedPosition::InsideCharacter,
        ))
    }
}

/// La sélection sans ses caractères de bord ; rien si elle est vide, renversée ou faite seulement
/// de ces caractères.
fn without_edges(content: &str, selection: Range<usize>) -> Option<Range<usize>> {
    if selection.is_empty() {
        return None;
    }
    let text = &content[selection.clone()];
    let kept = text.trim_matches(EDGES);
    let start = selection.start + text.len() - text.trim_start_matches(EDGES).len();
    (!kept.is_empty()).then_some(start..start + kept.len())
}

/// Vrai si `range` est exactement le passage, ses marques prises ou non de chaque côté (elles
/// sont masquées à l'écran).
fn is_exactly(passage: &AnnotatedPassage, range: &Range<usize>) -> bool {
    [passage.opening.start, passage.text.start].contains(&range.start)
        && [passage.text.end, passage.closing.end].contains(&range.end)
}

/// Les lignes des définitions lues : celles des annotations et celles des orphelines.
fn definitions(read: &AnnotationsRead) -> Vec<Range<usize>> {
    let annotations = read.annotations.iter().map(|a| a.definition.clone());
    let orphans = read.orphans.iter().map(|orphan| orphan.definition.clone());
    annotations.chain(orphans).collect()
}

/// Vrai si la zone `zone`, touchée par `passage`, le met dans du code : un bloc de code touché, ou
/// du code en ligne qui contient le passage sans en être tout entier le texte.
fn is_code(zone: &UnreadZone, passage: &Range<usize>) -> bool {
    match zone.kind {
        UnreadKind::CodeBlock => true,
        UnreadKind::InlineCode => contains(&zone.span, passage) && !contains(passage, &zone.span),
        _ => false,
    }
}

/// Vrai si `outer` contient `inner` en entier.
fn contains(outer: &Range<usize>, inner: &Range<usize>) -> bool {
    outer.start <= inner.start && inner.end <= outer.end
}

/// Vrai si `range` recouvre une partie d'un passage annoté, marques comprises.
fn overlaps_a_passage(read: &AnnotationsRead, range: &Range<usize>) -> bool {
    read.annotations.iter().any(|annotation| {
        let passage = &annotation.passage;
        passage.opening.start < range.end && range.start < passage.closing.end
    })
}

#[cfg(test)]
#[path = "target_tests.rs"]
mod tests;
