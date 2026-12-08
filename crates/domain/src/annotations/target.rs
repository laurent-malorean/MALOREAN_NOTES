//! La cible d'une sélection : ce que donnerait « Annoter » sur elle (`doc/specs/annotations.md`,
//! §§ 2.1, 2.7 « Sélection refusée » et 2.8 « Ce qui se refuse »).

use std::ops::Range;

use super::blocks::{PassageBlocks, UnreadKind, UnreadZone};
use super::id::AnnotationId;
use super::inline::{constructions, contains};
use super::reading::{AnnotatedPassage, AnnotationsRead, read_annotations, read_passages};
use super::refusal::RefusedAnnotation;
use super::units::RefusedPosition;
use super::writing::{applied, changes};
use crate::ContentType;

/// Les caractères de bord d'une sélection exclus du passage : espaces et fins de ligne.
const EDGES: [char; 4] = [' ', '\t', '\r', '\n'];
/// La marque qui ouvre et ferme un passage : une sélection ne la contient pas.
const HIGHLIGHT: &str = "==";
/// Le caractère par lequel une sélection ne finit pas : il échapperait le `==` de fermeture.
const ESCAPE: char = '\\';
/// Le texte de l'annotation de l'écriture d'essai : il ne change rien à ce qui se relit.
const TRIAL_TEXT: &str = "x";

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
/// si elle ne touche aucune zone refusée (en-tête, titre `#` de la note, ligne de tableau, code,
/// définition) et ne coupe ni ne tient dans du code en ligne, un lien entre notes, une adresse
/// web ou un commentaire, si elle tient dans un seul bloc d'un passage, ne chevauche aucun passage
/// annoté, ne contient pas `==`, ne finit pas par `\` et ne coupe ni gras, ni lien, ni image ;
/// enfin, une écriture d'essai doit relire le passage tel quel et sa définition.
///
/// # Errors
///
/// [`RefusedAnnotation`] : la raison du refus, dans cet ordre : contenu non annotable, bord hors
/// du texte ou au milieu d'un caractère, aucune sélection, zone refusée (celle qui vient la
/// première parmi les zones touchées), plusieurs blocs, chevauchement, marques, balisage coupé,
/// passage qui ne se relirait pas tel quel (une marque `=` collée à la sélection), définition qui
/// ne se relirait pas (fin de note dans une zone non lue).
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
    if let Some(refused) = blocks
        .zones_meeting(passage.clone())
        .find_map(|zone| zone_refusal(zone, &passage))
    {
        return Err(refused);
    }
    let block = blocks.block_of(passage.start);
    let Some(block) =
        block.filter(|block| blocks.block_of(passage.end - 1).as_ref() == Some(block))
    else {
        return Err(RefusedAnnotation::NotInOneBlock);
    };
    if overlaps_a_passage(&read, &passage) {
        return Err(RefusedAnnotation::Overlap);
    }
    let text = &content[passage.clone()];
    if text.contains(HIGHLIGHT) || text.ends_with(ESCAPE) {
        return Err(RefusedAnnotation::Marks);
    }
    if constructions(content, block)
        .iter()
        .any(|construction| construction.is_cut_by(&passage))
    {
        return Err(RefusedAnnotation::CutMarkup);
    }
    read_back(content, passage)
}

/// Le passage neuf si l'écriture d'essai de `passage` relit le passage tel quel et sa
/// définition.
fn read_back(content: &str, passage: Range<usize>) -> Result<AnnotationTarget, RefusedAnnotation> {
    let id = AnnotationId::fresh(content);
    let written = applied(content, &changes(content, &passage, &id, TRIAL_TEXT));
    let text = passage.start + HIGHLIGHT.len()..passage.end + HIGHLIGHT.len();
    if !read_passages(&written)
        .iter()
        .any(|(found, read)| *found == id && read.text == text)
    {
        return Err(RefusedAnnotation::Marks);
    }
    if !read_annotations(&written)
        .annotations
        .iter()
        .any(|annotation| annotation.id == id)
    {
        return Err(RefusedAnnotation::UnreadEnd);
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
pub(super) fn definitions(read: &AnnotationsRead) -> Vec<Range<usize>> {
    let annotations = read.annotations.iter().map(|a| a.definition.clone());
    let orphans = read.orphans.iter().map(|orphan| orphan.definition.clone());
    annotations.chain(orphans).collect()
}

/// Le refus que donne la zone non lue `zone`, touchée par `passage` ; rien si le passage la
/// contient en entière et qu'elle peut tenir dans un passage (code en ligne, lien entre notes,
/// adresse web, commentaire).
fn zone_refusal(zone: &UnreadZone, passage: &Range<usize>) -> Option<RefusedAnnotation> {
    let inside = contains(&zone.span, passage);
    let held = contains(passage, &zone.span);
    match zone.kind {
        UnreadKind::Header => Some(RefusedAnnotation::Header),
        UnreadKind::Title => Some(RefusedAnnotation::NoteTitle),
        UnreadKind::Table => Some(RefusedAnnotation::Table),
        UnreadKind::CodeBlock => Some(RefusedAnnotation::Code),
        UnreadKind::Definition => Some(RefusedAnnotation::Overlap),
        _ if held => None,
        UnreadKind::InlineCode if inside => Some(RefusedAnnotation::Code),
        UnreadKind::NoteLink if inside => Some(RefusedAnnotation::NoteLink),
        UnreadKind::InlineCode | UnreadKind::NoteLink => Some(RefusedAnnotation::CutMarkup),
        UnreadKind::WebAddress => Some(RefusedAnnotation::WebAddress),
        UnreadKind::Comment => Some(RefusedAnnotation::Comment),
    }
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

#[cfg(test)]
#[path = "target_refusal_tests.rs"]
mod refusal_tests;
