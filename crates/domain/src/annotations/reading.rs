//! La lecture des annotations écrites dans une note (`doc/specs/annotations.md`, §§ 2.7 à 2.10).
//! Première moitié : les passages `==texte==[^a-xxxx]`.

use std::collections::HashSet;
use std::ops::Range;

use super::blocks::PassageBlocks;
use super::id::AnnotationId;

/// La marque qui ouvre et ferme un passage.
const HIGHLIGHT: &str = "==";
/// Le début d'un renvoi d'annotation, collé au `==` de fermeture.
const MARK_OPEN: &str = "[^";
/// La fin d'un renvoi d'annotation.
const MARK_CLOSE: char = ']';

/// Un passage annoté lu dans la note, en octets UTF-8.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AnnotatedPassage {
    /// Le `==` d'ouverture.
    pub opening: Range<usize>,
    /// Le texte du passage, jamais vide.
    pub text: Range<usize>,
    /// Le `==` de fermeture et le renvoi d'annotation qui le suit.
    pub closing: Range<usize>,
    /// Le bloc d'un passage où il tient.
    pub block: Range<usize>,
}

/// Les passages de `content`, dans l'ordre du texte, chacun avec son identifiant.
///
/// Lecture de gauche à droite, hors des zones non lues : un `==` ouvre, le `==` suivant ferme ; le
/// passage n'est valide que s'il n'est pas vide, si un renvoi bien formé est collé à sa fermeture
/// et s'il tient dans un seul bloc ; sinon l'ouverture avance au `==` suivant. Après un passage
/// valide, la lecture reprend après son renvoi. Le premier passage d'un identifiant est gardé ;
/// les suivants restent du texte ordinaire.
#[must_use]
pub fn read_passages(content: &str) -> Vec<(AnnotationId, AnnotatedPassage)> {
    let blocks = PassageBlocks::of(content);
    let marks = highlight_marks(content, &blocks);
    let mut seen = HashSet::new();
    let mut passages = Vec::new();
    let mut k = 0;
    while k + 1 < marks.len() {
        match passage_at(content, &blocks, marks[k], marks[k + 1]) {
            Some((id, passage)) => {
                k = marks.partition_point(|mark| *mark < passage.closing.end);
                if seen.insert(id.clone()) {
                    passages.push((id, passage));
                }
            }
            None => k += 1,
        }
    }
    passages
}

/// Les `==` de `content` hors des zones non lues, de gauche à droite, sans recouvrement.
fn highlight_marks(content: &str, blocks: &PassageBlocks) -> Vec<usize> {
    let mut marks = Vec::new();
    let mut from = 0;
    while let Some(at) = content[from..].find(HIGHLIGHT).map(|found| from + found) {
        let end = at + HIGHLIGHT.len();
        if !blocks.is_unread(at..end) {
            marks.push(at);
        }
        from = end;
    }
    marks
}

/// Le passage ouvert par le `==` placé à `open` et fermé par celui placé à `close`, s'il est
/// valide.
fn passage_at(
    content: &str,
    blocks: &PassageBlocks,
    open: usize,
    close: usize,
) -> Option<(AnnotationId, AnnotatedPassage)> {
    let text = open + HIGHLIGHT.len()..close;
    if text.is_empty() {
        return None;
    }
    let mark = close + HIGHLIGHT.len();
    let inside = content[mark..].strip_prefix(MARK_OPEN)?;
    let length = inside.find(MARK_CLOSE)?;
    let id = AnnotationId::parse(&inside[..length]).ok()?;
    let block = blocks.block_of(open)?;
    if blocks.block_of(close) != Some(block.clone()) {
        return None;
    }
    let end = mark + MARK_OPEN.len() + length + MARK_CLOSE.len_utf8();
    Some((
        id,
        AnnotatedPassage {
            opening: open..open + HIGHLIGHT.len(),
            text,
            closing: close..end,
            block,
        },
    ))
}

#[cfg(test)]
#[path = "reading_tests.rs"]
mod tests;
