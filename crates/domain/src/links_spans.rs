//! Le repérage des liens `[[…]]` dans un texte : où ils sont, et quelle cible chacun écrit. Aucune
//! résolution ici : savoir ce qu'une cible désigne est le rôle de l'index des liens (`links.rs`).

use std::ops::Range;

const OPENING: &str = "[[";
const CLOSING: &str = "]]";
/// Sépare le titre visé du texte montré : `[[titre|texte]]`.
const SHOWN_TEXT: char = '|';

/// Les cibles des liens du texte (le titre, le nom de canvas ou le chemin écrit entre les
/// crochets), dans l'ordre où elles apparaissent.
///
/// `[[titre|texte]]` vise `titre`. Un lien vide ou coupé par un retour à la ligne n'en est pas un.
#[must_use]
pub fn linked_targets(content: &str) -> Vec<&str> {
    link_spans(content)
        .into_iter()
        .map(|(_, target)| &content[target])
        .collect()
}

/// Les liens du texte, crochets compris, chacun avec sa cible ; une seule lecture des liens.
pub(crate) fn link_spans(content: &str) -> Vec<(Range<usize>, Range<usize>)> {
    let mut spans = Vec::new();
    let mut from = 0;
    // Au plus un tour par octet : chaque tour avance d'au moins un octet ; une position figée
    // s'arrête au lieu de tourner sans fin (fiche 0184, complément du 10/12).
    for _ in 0..content.len() {
        let Some(end) = content[from..].find(CLOSING).map(|at| from + at) else {
            break;
        };
        if let Some(start) = content[from..end].rfind(OPENING).map(|at| from + at) {
            let inside = &content[start + OPENING.len()..end];
            let shown = inside.split(SHOWN_TEXT).next().unwrap_or_default();
            let target = shown.trim();
            if !target.is_empty() && !inside.contains('\n') {
                let at = start + OPENING.len() + (shown.len() - shown.trim_start().len());
                spans.push((start..end + CLOSING.len(), at..at + target.len()));
            }
        }
        from = end + CLOSING.len();
    }
    spans
}

#[cfg(test)]
#[path = "links_spans_tests.rs"]
mod tests;
