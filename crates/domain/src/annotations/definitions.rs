//! La lecture des définitions d'annotation `[^a-xxxx]: texte` (`doc/specs/annotations.md`, § 2.8).

use std::ops::Range;

use std::collections::HashSet;

use super::blocks::PassageBlocks;
use super::id::AnnotationId;
use crate::plain_text::is_code_fence;

/// Le début d'une définition, en colonne 1.
const MARK_OPEN: &str = "[^";
/// Ce qui ferme l'identifiant d'une définition et la distingue d'un renvoi.
const MARK_CLOSE: &str = "]:";

/// Une définition d'annotation lue dans la note, en octets UTF-8.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct AnnotationDefinition {
    /// L'identifiant écrit dans `[^a-xxxx]:`.
    pub id: AnnotationId,
    /// Le texte de l'annotation : celui de la première ligne puis de ses lignes de suite, rognés et
    /// joints par des espaces ; vide pour une définition écrite à la main sans texte.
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
/// commentaire, en-tête) ; les lignes indentées qui la suivent, sans ligne vide entre elles, font
/// partie de l'annotation. La première définition d'un identifiant est lue ; les suivantes ne le sont
/// pas (leurs lignes sont rendues à part, `seconds`).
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
        while let Some(&(next_start, next)) = lines.get(k).filter(|(_, next)| is_follow(next)) {
            parts.push(next.trim());
            end = next_start + next.len();
            k += 1;
        }
        if seen.insert(id.clone()) {
            parts.retain(|part| !part.is_empty());
            found.read.push(AnnotationDefinition {
                id,
                text: parts.join(" "),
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

/// Vrai pour une ligne de suite : indentée, non vide, qui n'ouvre pas un bloc de code.
fn is_follow(line: &str) -> bool {
    line.starts_with([' ', '\t']) && !line.trim().is_empty() && !is_code_fence(line)
}

#[cfg(test)]
#[path = "definitions_tests.rs"]
mod tests;
