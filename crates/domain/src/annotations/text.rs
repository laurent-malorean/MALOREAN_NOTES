//! Le texte d'une note annotée tel que le lisent la recherche et l'aperçu : sans les marques ni les
//! définitions des annotations, avec le texte des annotations à part (`doc/specs/annotations.md`,
//! §§ 2.4 et 2.8).
//!
//! Les marques des passages lus et **toutes** les définitions d'annotation sont retirées (décision
//! du 08/12/2026, `doc/specs/annotations.md`, § 2.11) : celles des annotations, celles des
//! orphelines et les secondes définitions d'un identifiant, pour qu'aucune recherche sur un
//! identifiant ne trouve la note. Une vraie note de bas de page, un `==` sans renvoi, le second
//! passage d'un identifiant et un renvoi sans définition gardent leur syntaxe. Le texte rendu reste du Markdown, en-tête compris : `plain_text` en tire le
//! texte propre au sens de l'extrait et de l'aperçu, comme pour toute autre note.

use std::ops::Range;

use super::reading::{AnnotationsRead, read_annotations};

/// `content` sans le `==` ni le renvoi de chaque passage lu et sans chaque définition d'annotation
/// (lue, orpheline ou seconde définition d'un identifiant ; ses lignes de suite et sa fin de ligne
/// comprises) : le passage y est du texte ordinaire. Une note sans définition d'annotation est
/// rendue telle quelle.
#[must_use]
pub fn text_without_annotations(content: &str) -> String {
    without(content, &read_annotations(content))
}

/// Les textes des annotations de `content`, dans l'ordre des passages ; une annotation au texte vide
/// n'en donne aucun.
#[must_use]
pub fn annotation_texts(content: &str) -> Vec<String> {
    texts(&read_annotations(content))
}

/// Le texte que lit l'index des mots : le texte sans annotations, puis le texte de chaque
/// annotation, un par ligne. Une note sans texte d'annotation est rendue telle quelle.
#[must_use]
pub fn indexed_text(content: &str) -> String {
    let read = read_annotations(content);
    let mut indexed = without(content, &read);
    for text in texts(&read) {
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

fn without(content: &str, read: &AnnotationsRead) -> String {
    let mut removed: Vec<Range<usize>> = Vec::new();
    for annotation in &read.annotations {
        removed.push(annotation.passage.opening.clone());
        removed.push(annotation.passage.closing.clone());
        removed.push(with_line_end(content, annotation.definition.clone()));
    }
    let orphans = read.orphans.iter().map(|orphan| &orphan.definition);
    for lines in orphans.chain(&read.seconds) {
        removed.push(with_line_end(content, lines.clone()));
    }
    removed.sort_by_key(|span| span.start);
    let mut out = String::with_capacity(content.len());
    let mut kept = 0;
    for span in removed {
        out.push_str(&content[kept..span.start]);
        kept = span.end;
    }
    out.push_str(&content[kept..]);
    out
}

/// `lines` suivie de la fin de sa dernière ligne (`LF` ou `CRLF`), s'il y en a une.
pub(super) fn with_line_end(content: &str, lines: Range<usize>) -> Range<usize> {
    let after = &content[lines.end..];
    let returns = after.len() - after.trim_start_matches('\r').len();
    let feed = usize::from(after[returns..].starts_with('\n'));
    lines.start..lines.end + returns + feed
}

#[cfg(test)]
#[path = "text_tests.rs"]
mod tests;
