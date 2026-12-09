//! Le texte d'une note annotée tel que le lisent la recherche et l'aperçu : sans les marques ni les
//! définitions des annotations, avec le texte des annotations à part (`doc/specs/annotations.md`,
//! §§ 2.4 et 2.8).
//!
//! Les marques des passages lus (avec ou sans définition), **tous** les renvois d'annotation bien
//! formés `[^a-xxxx]` hors des zones non lues et **toutes** les définitions d'annotation sont
//! retirés (décision du 08/12/2026, `doc/specs/annotations.md`, § 2.11) : celles des annotations,
//! celles des orphelines et les secondes définitions d'un identifiant, pour qu'aucune recherche sur
//! un identifiant ne trouve la note. Une vraie note de bas de page, un `==` sans renvoi et le `==`
//! du second passage d'un identifiant gardent leur syntaxe. Le texte rendu reste du Markdown,
//! en-tête compris : `plain_text` en tire le texte propre au sens de l'extrait et de l'aperçu,
//! comme pour toute autre note.

use std::ops::Range;

use super::id::{AnnotationId, WRITTEN_LENGTH};
use super::reading::{AnnotationsRead, Reading, reading_of};

/// Le début d'un renvoi d'annotation.
const MARK_OPEN: &str = "[^";
/// La fin d'un renvoi d'annotation.
const MARK_CLOSE: &str = "]";

/// `content` sans le `==` ni le renvoi de chaque passage lu, sans aucun autre renvoi d'annotation
/// bien formé hors des zones non lues et sans chaque définition d'annotation (lue, orpheline ou
/// seconde définition d'un identifiant ; ses lignes de suite et sa fin de ligne comprises) : le
/// passage y est du texte ordinaire. Une note sans renvoi ni définition d'annotation est rendue
/// telle quelle.
#[must_use]
pub fn text_without_annotations(content: &str) -> String {
    without(content, &reading_of(content))
}

/// Les textes des annotations de `content`, dans l'ordre des passages ; une annotation au texte vide
/// n'en donne aucun.
#[must_use]
pub fn annotation_texts(content: &str) -> Vec<String> {
    texts(&reading_of(content).read)
}

/// Le texte sans annotations de `content` et les textes de ses annotations, d'une seule lecture.
#[must_use]
pub fn text_and_annotation_texts(content: &str) -> (String, Vec<String>) {
    let reading = reading_of(content);
    (without(content, &reading), texts(&reading.read))
}

/// Le texte que lit l'index des mots : le texte sans annotations, puis le texte de chaque
/// annotation, un par ligne. Une note sans texte d'annotation est rendue telle quelle.
#[must_use]
pub fn indexed_text(content: &str) -> String {
    let (mut indexed, annotations) = text_and_annotation_texts(content);
    for text in annotations {
        indexed.push('\n');
        indexed.push_str(&text);
    }
    indexed
}

fn texts(read: &AnnotationsRead) -> Vec<String> {
    read.annotations
        .iter()
        .filter(|annotation| !annotation.text.is_empty())
        .map(|annotation| annotation.text.clone())
        .collect()
}

fn without(content: &str, reading: &Reading) -> String {
    let read = &reading.read;
    let mut removed: Vec<Range<usize>> = Vec::new();
    for annotation in &read.annotations {
        removed.push(annotation.passage.opening.clone());
        removed.push(annotation.passage.closing.clone());
        removed.push(with_line_end(content, annotation.definition.clone()));
    }
    for passage in &reading.loose {
        removed.push(passage.opening.clone());
        removed.push(passage.closing.clone());
    }
    let orphans = read.orphans.iter().map(|orphan| &orphan.definition);
    for lines in orphans.chain(&read.seconds) {
        removed.push(with_line_end(content, lines.clone()));
    }
    removed.extend(marks_in(content).filter(|mark| !reading.blocks.is_unread(mark.clone())));
    removed.sort_by_key(|span| span.start);
    let mut out = String::with_capacity(content.len());
    let mut kept = 0;
    for span in removed {
        if span.end <= kept {
            continue;
        }
        out.push_str(&content[kept..span.start.max(kept)]);
        kept = span.end;
    }
    out.push_str(&content[kept..]);
    out
}

/// Les renvois d'annotation bien formés de `content` (`[^a-xxxx]`), où qu'ils soient.
fn marks_in(content: &str) -> impl Iterator<Item = Range<usize>> + '_ {
    content.match_indices(MARK_OPEN).filter_map(|(at, _)| {
        let name = content.get(at + MARK_OPEN.len()..)?.get(..WRITTEN_LENGTH)?;
        AnnotationId::parse(name).ok()?;
        let end = at + MARK_OPEN.len() + WRITTEN_LENGTH;
        content[end..]
            .starts_with(MARK_CLOSE)
            .then(|| at..end + MARK_CLOSE.len())
    })
}

/// `lines` suivie de la fin de sa dernière ligne (`LF` ou `CRLF`), s'il y en a une.
pub(super) fn with_line_end(content: &str, lines: Range<usize>) -> Range<usize> {
    let after = &content[lines.end..];
    let returns = after.len() - after.trim_start_matches('\r').len();
    let feed = usize::from(after[returns..].starts_with('\n'));
    lines.start..lines.end + returns + feed
}

/// Ce qui part avec la définition `definition` (ses lignes, sans la fin de la dernière) quand son
/// annotation est supprimée ou retirée.
///
/// Une définition suivie d'une ligne qui n'est pas vide part avec sa fin de ligne. Une définition
/// suivie d'une ligne vide ou de la fin de la note est la dernière de son groupe : elle part avec
/// le retour à la ligne qui la précède et, si la ligne qui la précède est vide (la séparation que
/// « Annoter » écrit), avec cette ligne vide ; sa propre fin de ligne reste, c'est celle de la
/// ligne d'avant. Ainsi annoter puis supprimer rend la note telle qu'elle était, et supprimer l'une
/// de trois définitions collées laisse les deux autres collées.
pub(super) fn definition_zone(content: &str, definition: &Range<usize>) -> Range<usize> {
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
#[path = "text_tests.rs"]
mod tests;
