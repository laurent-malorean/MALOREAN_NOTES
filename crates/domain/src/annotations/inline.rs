//! Les constructions de ligne qu'un passage neuf ne doit pas couper : gras, lien `[texte](adresse)`
//! et image `![texte](adresse)` (`doc/specs/annotations.md`, §§ 2.8 à 2.11). Le code en ligne et
//! les liens entre notes sont des zones non lues (`blocks.rs`) ; l'italique n'est pas une
//! construction qu'on refuse de couper.
//!
//! Les constructions sont repérées comme les lit le texte propre (`plain_text.rs`) : un lien est un
//! `[` suivi plus loin d'un `]` collé à un `(`, puis d'un `)` ; un lien entre notes `[[…]]` n'en est
//! pas un ; le gras va d'une marque `**` ou `__` à la suivante de même sorte.

use std::ops::Range;

/// Les marques du gras.
const BOLD_MARKS: [&str; 2] = ["**", "__"];
/// L'ouverture d'un lien entre notes, qui n'est pas un lien `[texte](adresse)`.
const NOTE_LINK_OPEN: &str = "[[";
/// Ce qui ouvre le texte d'un lien.
const LINK_OPEN: char = '[';
/// Ce qui distingue une image d'un lien, collé avant son `[`.
const IMAGE_MARK: char = '!';
/// Ce qui ferme le texte d'un lien.
const LINK_CLOSE: &str = "]";
/// Ce qui ouvre l'adresse d'un lien, collé au `]`.
const ADDRESS_OPEN: char = '(';
/// Ce qui ferme l'adresse d'un lien.
const ADDRESS_CLOSE: char = ')';

/// Une construction de ligne, en octets UTF-8.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Construction {
    /// La construction entière, marques comprises.
    pub(super) whole: Range<usize>,
    /// Ce qu'une sélection peut désigner sans franchir de marque : le texte d'un gras ou d'un
    /// lien ; rien pour une image.
    pub(super) inside: Option<Range<usize>>,
}

impl Construction {
    /// Vrai si la sélection `selection` franchit une marque de la construction : elle la touche
    /// sans la contenir en entière ni tenir dans son texte.
    pub(super) fn is_cut_by(&self, selection: &Range<usize>) -> bool {
        let meets = self.whole.start < selection.end && selection.start < self.whole.end;
        let holds = contains(selection, &self.whole);
        let within = self
            .inside
            .as_ref()
            .is_some_and(|inside| contains(inside, selection));
        meets && !holds && !within
    }
}

/// Vrai si `outer` contient `inner` en entier.
pub(super) fn contains(outer: &Range<usize>, inner: &Range<usize>) -> bool {
    outer.start <= inner.start && inner.end <= outer.end
}

/// Les constructions du bloc `block` de `content` : les gras, puis les liens et les images.
pub(super) fn constructions(content: &str, block: Range<usize>) -> Vec<Construction> {
    let text = &content[block.clone()];
    let mut found: Vec<Construction> = BOLD_MARKS
        .iter()
        .flat_map(|mark| bolds(text, mark))
        .chain(links(text))
        .collect();
    for construction in &mut found {
        construction.whole = shifted(&construction.whole, block.start);
        construction.inside = construction
            .inside
            .as_ref()
            .map(|inside| shifted(inside, block.start));
    }
    found
}

fn shifted(range: &Range<usize>, by: usize) -> Range<usize> {
    range.start + by..range.end + by
}

/// Les gras de marque `mark` de `text` : d'une marque à la suivante ; une marque sans pareille
/// n'ouvre rien.
fn bolds(text: &str, mark: &str) -> Vec<Construction> {
    let marks: Vec<usize> = text.match_indices(mark).map(|(at, _)| at).collect();
    let (pairs, _) = marks.as_chunks::<2>();
    pairs
        .iter()
        .map(|[open, close]| Construction {
            whole: *open..close + mark.len(),
            inside: Some(open + mark.len()..*close),
        })
        .collect()
}

/// Les liens `[texte](adresse)` et les images `![texte](adresse)` de `text`.
fn links(text: &str) -> Vec<Construction> {
    let mut found = Vec::new();
    let mut at = 0;
    while let Some(open) = text[at..].find(LINK_OPEN).map(|found| at + found) {
        if text[open..].starts_with(NOTE_LINK_OPEN) {
            at = open + NOTE_LINK_OPEN.len();
            continue;
        }
        at = open + LINK_OPEN.len_utf8();
        if let Some(link) = link_at(text, open) {
            at = link.whole.end;
            found.push(link);
        }
    }
    found
}

/// Le lien (ou l'image, si un `!` est collé avant) dont le `[` est à `open`.
fn link_at(text: &str, open: usize) -> Option<Construction> {
    let close = open + text[open..].find(LINK_CLOSE)?;
    let address = close + LINK_CLOSE.len();
    if !text[address..].starts_with(ADDRESS_OPEN) {
        return None;
    }
    let end = address + text[address..].find(ADDRESS_CLOSE)? + ADDRESS_CLOSE.len_utf8();
    let image = text[..open].ends_with(IMAGE_MARK);
    Some(Construction {
        whole: if image {
            open - IMAGE_MARK.len_utf8()
        } else {
            open
        }..end,
        inside: (!image).then(|| open + LINK_OPEN.len_utf8()..close),
    })
}

#[cfg(test)]
#[path = "inline_tests.rs"]
mod tests;
