//! L'identifiant d'annotation : ce qui relie un passage annoté à sa définition.

use std::fmt;

use crate::random::random;

/// Ce qui relie un passage annoté à son annotation : `a-` suivi de 4 caractères (lettres minuscules
/// et chiffres), par exemple `a-7k2q`.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct AnnotationId(String);

/// Un texte qui n'est pas un identifiant d'annotation.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvalidAnnotationId(pub String);

/// Le début de tout identifiant : il distingue une annotation d'une vraie note de bas de page.
const PREFIX: &str = "a-";

/// Le nombre de caractères après le préfixe.
const LENGTH: usize = 4;

/// La longueur d'un identifiant écrit, préfixe compris (`a-7k2q`).
pub(super) const WRITTEN_LENGTH: usize = PREFIX.len() + LENGTH;

/// Les caractères permis après le préfixe : les chiffres puis les lettres minuscules.
const ALPHABET: &[u8; 36] = b"0123456789abcdefghijklmnopqrstuvwxyz";

impl AnnotationId {
    /// Accepte un identifiant écrit : `a-` suivi de 4 caractères parmi `a-z` et `0-9`, rien avant ni
    /// après (aucune espace rognée).
    ///
    /// # Errors
    ///
    /// [`InvalidAnnotationId`] pour une majuscule, un autre nombre de caractères, un autre préfixe
    /// ou tout caractère hors de l'alphabet.
    pub fn parse(text: &str) -> Result<Self, InvalidAnnotationId> {
        let valid = text.strip_prefix(PREFIX).is_some_and(|tail| {
            tail.len() == LENGTH && tail.bytes().all(|byte| ALPHABET.contains(&byte))
        });
        if valid {
            Ok(Self(text.to_owned()))
        } else {
            Err(InvalidAnnotationId(text.to_owned()))
        }
    }

    /// L'identifiant tel qu'il s'écrit dans la note : `a-7k2q`.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// Un identifiant neuf, tiré au hasard : il ne reprend aucun renvoi `[^…]` déjà écrit dans
    /// `text` (annotation, orpheline ou renvoi sans passage).
    #[must_use]
    pub fn fresh(text: &str) -> Self {
        Self::fresh_with(text, random)
    }

    /// Comme [`Self::fresh`], avec un tirage donné : le premier nombre qui ne donne pas un renvoi
    /// déjà écrit dans `text`. Les 4 chiffres en base 36 d'un nombre (modulo 36⁴) forment
    /// l'identifiant.
    #[must_use]
    pub fn fresh_with(text: &str, mut draw: impl FnMut() -> u64) -> Self {
        loop {
            let id = Self::from_number(draw());
            if !text.contains(&format!("[^{id}]")) {
                return id;
            }
        }
    }

    fn from_number(number: u64) -> Self {
        let base = ALPHABET.len() as u64;
        let mut rest = number;
        let mut digits = [0u8; LENGTH];
        for slot in digits.iter_mut().rev() {
            // Le reste d'une division par 36 tient dans un indice de l'alphabet.
            *slot = ALPHABET[(rest % base) as usize];
            rest /= base;
        }
        let tail: String = digits.iter().map(|byte| char::from(*byte)).collect();
        Self(format!("{PREFIX}{tail}"))
    }
}

impl fmt::Display for AnnotationId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl fmt::Display for InvalidAnnotationId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "identifiant d'annotation invalide : « {} »", self.0)
    }
}

impl std::error::Error for InvalidAnnotationId {}

#[cfg(test)]
#[path = "id_tests.rs"]
mod tests;
