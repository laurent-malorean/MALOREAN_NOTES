//! Les positions d'un texte comptées en octets UTF-8 (celles du domaine) et en unités UTF-16 (celles
//! de l'éditeur et de sa sélection). Une seule table par texte, lue dans les deux sens : le
//! domaine convertit, jamais l'écran.

use std::fmt;

/// Pourquoi une position est refusée.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RefusedPosition {
    /// Après la fin du texte.
    OutOfText,
    /// Au milieu d'un caractère UTF-8 (une position en octets).
    InsideCharacter,
    /// Au milieu d'une paire de substitution UTF-16 (une position en unités).
    InsideSurrogatePair,
}

impl fmt::Display for RefusedPosition {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::OutOfText => "position hors du texte",
            Self::InsideCharacter => "position au milieu d'un caractère",
            Self::InsideSurrogatePair => "position au milieu d'une paire de substitution",
        })
    }
}

impl std::error::Error for RefusedPosition {}

/// Les endroits où un texte peut être coupé, comptés des deux façons : le début de chaque
/// caractère, puis la fin du texte. Ses deux colonnes croissent ensemble : on cherche dans l'une
/// ou dans l'autre par dichotomie.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextUnits {
    /// `(octets, unités)` de chaque endroit de coupe.
    stops: Vec<(usize, usize)>,
}

impl TextUnits {
    /// La table du texte `text`, lue une seule fois.
    #[must_use]
    pub fn new(text: &str) -> Self {
        let mut units = 0;
        let mut stops = Vec::with_capacity(text.len() + 1);
        for (byte, character) in text.char_indices() {
            stops.push((byte, units));
            units += character.len_utf16();
        }
        stops.push((text.len(), units));
        Self { stops }
    }

    /// La longueur du texte en octets UTF-8.
    #[must_use]
    pub fn byte_len(&self) -> usize {
        self.end().0
    }

    /// La longueur du texte en unités UTF-16.
    #[must_use]
    pub fn utf16_len(&self) -> usize {
        self.end().1
    }

    /// La position en unités UTF-16 de la position `byte` en octets.
    ///
    /// # Errors
    ///
    /// [`RefusedPosition::OutOfText`] après la fin du texte ;
    /// [`RefusedPosition::InsideCharacter`] au milieu d'un caractère.
    pub fn to_utf16(&self, byte: usize) -> Result<usize, RefusedPosition> {
        match self.stops.binary_search_by_key(&byte, |stop| stop.0) {
            Ok(index) => Ok(self.stops[index].1),
            Err(index) if index == self.stops.len() => Err(RefusedPosition::OutOfText),
            Err(_) => Err(RefusedPosition::InsideCharacter),
        }
    }

    /// La position en unités UTF-16 du dernier endroit de coupe à `byte` ou avant : `byte` lui-même
    /// quand c'est un endroit de coupe, le début du caractère quand il tombe au milieu d'un
    /// caractère, la fin du texte après la fin. Une conversion qui ne refuse jamais, pour les
    /// positions que le domaine a lui-même calculées.
    #[must_use]
    pub fn utf16_at_or_before(&self, byte: usize) -> usize {
        let after = self.stops.partition_point(|stop| stop.0 <= byte);
        self.stops[after - 1].1
    }

    /// La position en octets UTF-8 de la position `unit` en unités UTF-16.
    ///
    /// # Errors
    ///
    /// [`RefusedPosition::OutOfText`] après la fin du texte ;
    /// [`RefusedPosition::InsideSurrogatePair`] au milieu d'une paire de substitution (un
    /// caractère hors du plan de base, comme un emoji, compte 2 unités).
    pub fn to_utf8(&self, unit: usize) -> Result<usize, RefusedPosition> {
        match self.stops.binary_search_by_key(&unit, |stop| stop.1) {
            Ok(index) => Ok(self.stops[index].0),
            Err(index) if index == self.stops.len() => Err(RefusedPosition::OutOfText),
            Err(_) => Err(RefusedPosition::InsideSurrogatePair),
        }
    }

    /// Le dernier endroit : la fin du texte (la table n'est jamais vide).
    fn end(&self) -> (usize, usize) {
        self.stops.last().copied().unwrap_or_default()
    }
}

#[cfg(test)]
#[path = "units_tests.rs"]
mod tests;
