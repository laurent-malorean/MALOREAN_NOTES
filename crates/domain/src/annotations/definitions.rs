//! La lecture des définitions d'annotation `[^a-xxxx]: texte` (`doc/specs/annotations.md`, § 2.8).

use std::ops::Range;

use std::collections::HashSet;

use super::annotation_text::FOLLOW_INDENT;
use super::blocks::PassageBlocks;
use super::id::AnnotationId;
use crate::plain_text::is_code_fence;

/// Le début d'une définition, en colonne 1.
const MARK_OPEN: &str = "[^";
/// Ce qui ferme l'identifiant d'une définition et la distingue d'un renvoi.
const MARK_CLOSE: &str = "]:";
/// La largeur de l'indentation d'une ligne de suite écrite par l'application.
const FOLLOW_INDENT_WIDTH: usize = FOLLOW_INDENT.len();

/// Une définition d'annotation lue dans la note, en octets UTF-8.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct AnnotationDefinition {
    /// L'identifiant écrit dans `[^a-xxxx]:`.
    pub id: AnnotationId,
    /// Le texte de l'annotation : celui de la première ligne puis de ses lignes de suite (sans leur
    /// indentation de suite, rognées à droite), une ligne par ligne, bords du texte retirés ; vide
    /// pour une définition écrite à la main sans texte.
    pub text: String,
    /// La première ligne et ses lignes de suite, sans la fin de la dernière ligne.
    pub lines: Range<usize>,
}

/// Les définitions d'annotation de `content`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(super) struct DefinitionsRead {
    /// La première définition de chaque identifiant, dans l'ordre du texte.
    pub read: Vec<AnnotationDefinition>,
    /// Les lignes des définitions suivantes d'un identifiant déjà défini (sans la fin de la
    /// dernière ligne), dans l'ordre du texte : elles ne sont pas lues.
    pub seconds: Vec<Range<usize>>,
}

/// Les définitions d'annotation de `content`.
///
/// Une définition commence en colonne 1 par `[^a-xxxx]:`, hors des zones non lues (code,
/// commentaire, en-tête) ; ses lignes de suite font partie de l'annotation, comme pour une note de
/// bas de page de Markdown : une ligne indentée juste après, ou des lignes vides suivies d'une ligne
/// indentée de 4 espaces (ou d'une tabulation). Des lignes vides qui ne sont pas suivies d'une telle
/// ligne finissent la définition, et n'en font pas partie. La première définition d'un identifiant
/// est lue ; les suivantes ne le sont pas (leurs lignes sont rendues à part, `seconds`).
#[must_use]
pub(super) fn read_definitions(content: &str, blocks: &PassageBlocks) -> DefinitionsRead {
    let lines = lines_of(content);
    let mut seen = HashSet::new();
    let mut found = DefinitionsRead::default();
    let mut k = 0;
    while k < lines.len() {
        let (start, line) = lines[k];
        k += 1;
        let Some((id, first)) = definition_start(line) else {
            continue;
        };
        if blocks.is_unread_at(start) {
            continue;
        }
        let mut parts = vec![first.trim()];
        let mut end = start + line.len();
        while let Some(blanks) = follow_after(&lines[k..]) {
            parts.extend(std::iter::repeat_n("", blanks));
            let (next_start, next) = lines[k + blanks];
            parts.push(without_indent(next).trim_end());
            end = next_start + next.len();
            k += blanks + 1;
        }
        if seen.insert(id.clone()) {
            found.read.push(AnnotationDefinition {
                id,
                text: parts.join("\n").trim().to_owned(),
                lines: start..end,
            });
        } else {
            found.seconds.push(start..end);
        }
    }
    found
}

/// Les lignes de `content` sans leur fin (`LF` ou `CRLF`), chacune avec son début en octets.
fn lines_of(content: &str) -> Vec<(usize, &str)> {
    let mut start = 0;
    content
        .split_inclusive('\n')
        .map(|piece| {
            let line = (start, piece.trim_end_matches(['\n', '\r']));
            start += piece.len();
            line
        })
        .collect()
}

/// Si `line` commence par `[^a-xxxx]:` : l'identifiant et le reste de la ligne.
fn definition_start(line: &str) -> Option<(AnnotationId, &str)> {
    let inside = line.strip_prefix(MARK_OPEN)?;
    let (name, rest) = inside.split_once(MARK_CLOSE)?;
    let id = AnnotationId::parse(name).ok()?;
    Some((id, rest))
}

/// Si une ligne de suite commence `lines` : le nombre de lignes vides qui la précèdent. Une ligne de
/// suite est indentée, non vide, et n'ouvre pas un bloc de code ; après une ligne vide, elle est
/// indentée d'au moins 4 espaces (ou d'une tabulation).
fn follow_after(lines: &[(usize, &str)]) -> Option<usize> {
    let blanks = lines
        .iter()
        .take_while(|(_, line)| line.trim().is_empty())
        .count();
    let (_, next) = lines.get(blanks)?;
    let indent = if blanks == 0 { 1 } else { FOLLOW_INDENT_WIDTH };
    (indent_width(next) >= indent && !is_code_fence(next)).then_some(blanks)
}

/// La largeur de l'indentation de `line`, une tabulation valant 4 espaces.
fn indent_width(line: &str) -> usize {
    line.chars()
        .map_while(|c| match c {
            ' ' => Some(1),
            '\t' => Some(FOLLOW_INDENT_WIDTH),
            _ => None,
        })
        .sum()
}

/// `line` sans son indentation de suite : au plus 4 espaces, ou une tabulation qui les atteint.
fn without_indent(line: &str) -> &str {
    let mut width = 0;
    let mut cut = 0;
    for c in line.chars() {
        if width >= FOLLOW_INDENT_WIDTH {
            break;
        }
        match c {
            ' ' => width += 1,
            '\t' => width = FOLLOW_INDENT_WIDTH,
            _ => break,
        }
        cut += 1;
    }
    &line[cut..]
}

#[cfg(test)]
#[path = "definitions_tests.rs"]
mod tests;
