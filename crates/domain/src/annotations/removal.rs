//! Ce qui part avec les définitions d'annotation qu'on retire, une ou plusieurs ensemble
//! (`doc/specs/annotations.md`, §§ 2.3 et 2.8 ; `doc/format/note.md`, « Ce que l'application
//! réécrit ») : une seule règle, ici, que suivent « Supprimer », le retrait d'une orpheline et la
//! lecture des annotations (l'écran ne fait que réunir les zones qu'elle lui donne).
//!
//! Les définitions **collées** (une ligne après l'autre, sans ligne vide entre elles) forment un
//! groupe. Chaque définition part avec ses lignes et la fin de ligne qui la sépare de la ligne
//! d'avant (sa **zone**) : retirer n'importe lesquelles d'un groupe laisse les autres collées et
//! la note finie par sa fin de ligne. Quand toutes les définitions d'un groupe partent, la
//! **séparation** du groupe part aussi : la ligne vide qui le sépare du texte (celle qu'écrit
//! « Annoter »). Ainsi annoter puis supprimer rend la note telle qu'elle était, et effacer d'un
//! coup un paragraphe qui porte deux passages ne laisse aucune ligne vide de trop.

use std::ops::Range;

use super::text::with_line_end;

/// La zone de la définition `lines` (ses lignes, sans la fin de la dernière) : ses lignes et la fin
/// de ligne qui les sépare de la ligne d'avant ; au début du texte, ses lignes et leur propre fin
/// de ligne.
pub(super) fn definition_zone(content: &str, lines: &Range<usize>) -> Range<usize> {
    line_end_before(content, lines.start).map_or_else(
        || with_line_end(content, lines.clone()),
        |end| end..lines.end,
    )
}

/// La séparation du groupe de définitions collées `group` (dans l'ordre du texte), s'il en a une :
/// la ligne vide qui le précède, quand le groupe finit la note ou qu'une ligne vide le suit. Elle
/// va de la fin du texte d'avant (sa fin de ligne comprise) au début de la zone de la première
/// définition. Un groupe au début du texte a pour séparation la fin de ligne de sa dernière
/// définition. Rien pour un groupe suivi d'une ligne de texte ou collé au texte d'avant.
pub(super) fn separation(content: &str, group: &[Range<usize>]) -> Option<Range<usize>> {
    let (first, last) = (group.first()?, group.last()?);
    let whole = with_line_end(content, last.clone());
    let next = content[whole.end..].split('\n').next().unwrap_or_default();
    if !next.trim().is_empty() {
        return None;
    }
    let zone = match line_end_before(content, first.start) {
        None => last.end..whole.end,
        Some(previous_end) => {
            let previous_start = content[..previous_end].rfind('\n').map_or(0, |at| at + 1);
            if !content[previous_start..previous_end].trim().is_empty() {
                return None;
            }
            line_end_before(content, previous_start).unwrap_or(previous_start)..previous_end
        }
    };
    (!zone.is_empty()).then_some(zone)
}

/// Les groupes de définitions collées parmi `definitions` (toutes celles de la note, lignes sans
/// la fin de la dernière), dans l'ordre du texte.
pub(super) fn groups(content: &str, definitions: &[Range<usize>]) -> Vec<Vec<Range<usize>>> {
    let mut sorted = definitions.to_vec();
    sorted.sort_by_key(|lines| lines.start);
    let mut groups: Vec<Vec<Range<usize>>> = Vec::new();
    for lines in sorted {
        let glued = groups
            .last()
            .and_then(|group| group.last())
            .is_some_and(|previous| with_line_end(content, previous.clone()).end == lines.start);
        match groups.last_mut() {
            Some(group) if glued => group.push(lines),
            _ => groups.push(vec![lines]),
        }
    }
    groups
}

/// Ce qui part quand les définitions `removed` partent ensemble, parmi `definitions` (toutes
/// celles de la note) : la zone de chacune, et la séparation de chaque groupe dont toutes les
/// définitions partent. Les zones sont dans l'ordre du texte, sans recouvrement ni contact (deux
/// zones qui se touchent n'en font qu'une).
pub(super) fn removed_zones(
    content: &str,
    definitions: &[Range<usize>],
    removed: &[Range<usize>],
) -> Vec<Range<usize>> {
    let mut zones: Vec<Range<usize>> = removed
        .iter()
        .map(|lines| definition_zone(content, lines))
        .collect();
    for group in groups(content, definitions) {
        if group.iter().all(|lines| removed.contains(lines)) {
            zones.extend(separation(content, &group));
        }
    }
    zones.sort_by_key(|zone| zone.start);
    let mut merged: Vec<Range<usize>> = Vec::new();
    for zone in zones {
        match merged.last_mut() {
            Some(last) if zone.start <= last.end => last.end = last.end.max(zone.end),
            _ => merged.push(zone),
        }
    }
    merged
}

/// La fin (sans sa fin de ligne) de la ligne qui précède la position `at`, début d'une ligne ;
/// rien au début du texte.
fn line_end_before(content: &str, at: usize) -> Option<usize> {
    let before = content[..at].strip_suffix('\n')?;
    Some(before.strip_suffix('\r').unwrap_or(before).len())
}

#[cfg(test)]
#[path = "removal_tests.rs"]
mod tests;
