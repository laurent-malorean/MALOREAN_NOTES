//! La lecture des annotations écrites dans une note (`doc/specs/annotations.md`, §§ 2.7 à 2.10) :
//! les passages `==texte==[^a-xxxx]`, puis leur assemblage avec les définitions
//! (`definitions.rs`).

use std::collections::HashSet;
use std::ops::Range;

use super::blocks::PassageBlocks;
use super::definitions::{DefinitionsRead, read_definitions};
use super::id::AnnotationId;
use super::removal::{definition_zone, groups, separation};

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

/// Une annotation lue dans la note : un passage et la définition de même identifiant.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Annotation {
    /// Ce qui relie le passage à sa définition.
    pub id: AnnotationId,
    /// Le passage annoté.
    pub passage: AnnotatedPassage,
    /// Le texte de l'annotation, sur une seule ligne ; vide pour une définition écrite à la main
    /// sans texte.
    pub text: String,
    /// La première ligne de la définition et ses lignes de suite, sans la fin de la dernière ligne
    /// (en octets UTF-8).
    pub definition: Range<usize>,
    /// La zone de la définition (en octets UTF-8) : ses lignes et la fin de ligne qui les sépare
    /// de la ligne d'avant (au début du texte, leur propre fin de ligne). Elle part avec
    /// l'annotation, seule ou avec d'autres.
    pub definition_zone: Range<usize>,
    /// La séparation du groupe de définitions collées où est la sienne (en octets UTF-8) : la
    /// ligne vide qui part quand toutes les annotations de ce groupe partent ensemble. Rien si le
    /// groupe n'en a pas, ou s'il contient une définition qui n'est pas celle d'une annotation lue
    /// (orpheline, seconde définition) : elle reste, la séparation aussi.
    pub separation: Option<Range<usize>>,
}

/// Une définition qui n'a plus de passage : une annotation orpheline.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OrphanAnnotation {
    /// L'identifiant de la définition.
    pub id: AnnotationId,
    /// La première ligne de la définition et ses lignes de suite, sans la fin de la dernière ligne.
    pub definition: Range<usize>,
}

/// Les annotations d'une note et ses orphelines.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct AnnotationsRead {
    /// Dans l'ordre des passages.
    pub annotations: Vec<Annotation>,
    /// Dans l'ordre des définitions.
    pub orphans: Vec<OrphanAnnotation>,
    /// Les lignes (sans la fin de la dernière) des secondes définitions d'un identifiant, dans
    /// l'ordre du texte : elles ne sont pas lues et les gestes les laissent telles quelles.
    pub seconds: Vec<Range<usize>>,
}

impl AnnotationsRead {
    /// Les lignes de toutes les définitions d'annotation de la note (lues, orphelines, secondes),
    /// dans l'ordre du texte.
    #[must_use]
    pub fn definitions(&self) -> Vec<Range<usize>> {
        let mut all: Vec<Range<usize>> = self
            .annotations
            .iter()
            .map(|annotation| annotation.definition.clone())
            .chain(self.orphans.iter().map(|orphan| orphan.definition.clone()))
            .chain(self.seconds.iter().cloned())
            .collect();
        all.sort_by_key(|lines| lines.start);
        all
    }
}

/// Les annotations de `content` : chaque passage lu ([`read_passages`]) relié à la première
/// définition de même identifiant, dans l'ordre des passages ; les définitions lues sans passage
/// sont les orphelines. Un passage sans définition n'est rien : son texte reste ordinaire. Le texte
/// d'une définition n'est jamais lu comme un passage.
#[must_use]
pub fn read_annotations(content: &str) -> AnnotationsRead {
    reading_of(content).read
}

/// La lecture de `content` avec ce dont le texte sans annotations a besoin en plus : les passages
/// lus sans définition et les zones non lues (définitions lues comprises).
pub(super) struct Reading {
    pub read: AnnotationsRead,
    /// Les passages lus dont l'identifiant n'a aucune définition lue.
    pub loose: Vec<AnnotatedPassage>,
    pub blocks: PassageBlocks,
}

/// Comme [`read_annotations`], avec les passages sans définition et les zones non lues.
pub(super) fn reading_of(content: &str) -> Reading {
    let blocks = PassageBlocks::of(content);
    let DefinitionsRead {
        read: mut definitions,
        seconds,
    } = read_definitions(content, &blocks);
    let blocks = blocks.with_definitions(
        definitions
            .iter()
            .map(|definition| definition.lines.clone()),
    );
    let passages = passages_in(content, &blocks);
    let mut annotations = Vec::new();
    let mut loose = Vec::new();
    for (id, passage) in passages {
        if let Some(at) = definitions
            .iter()
            .position(|definition| definition.id == id)
        {
            let definition = definitions.remove(at);
            annotations.push(Annotation {
                id,
                passage,
                text: definition.text,
                definition_zone: definition_zone(content, &definition.lines),
                separation: None,
                definition: definition.lines,
            });
        } else {
            loose.push(passage);
        }
    }
    let orphans = definitions
        .into_iter()
        .map(|definition| OrphanAnnotation {
            id: definition.id,
            definition: definition.lines,
        })
        .collect();
    let mut read = AnnotationsRead {
        annotations,
        orphans,
        seconds,
    };
    with_separations(content, &mut read);
    Reading {
        read,
        loose,
        blocks,
    }
}

/// Donne à chaque annotation la séparation de son groupe, si toutes les définitions du groupe sont
/// celles d'annotations lues.
fn with_separations(content: &str, read: &mut AnnotationsRead) {
    for group in groups(content, &read.definitions()) {
        let only_read = group.iter().all(|lines| {
            read.annotations
                .iter()
                .any(|annotation| annotation.definition == *lines)
        });
        let Some(zone) = separation(content, &group).filter(|_| only_read) else {
            continue;
        };
        for annotation in &mut read.annotations {
            if group.contains(&annotation.definition) {
                annotation.separation = Some(zone.clone());
            }
        }
    }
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
    passages_in(content, &PassageBlocks::of(content))
}

fn passages_in(content: &str, blocks: &PassageBlocks) -> Vec<(AnnotationId, AnnotatedPassage)> {
    let marks = highlight_marks(content, blocks);
    let mut seen = HashSet::new();
    let mut passages = Vec::new();
    let mut k = 0;
    while k + 1 < marks.len() {
        match passage_at(content, blocks, marks[k], marks[k + 1]) {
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
