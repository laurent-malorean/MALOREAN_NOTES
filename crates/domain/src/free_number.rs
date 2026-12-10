//! Le numéro libre d'un nom ou d'un titre déjà pris : `note-2.md`, `Plan 2`, `Projets 2`… La seule
//! recherche de ce numéro, pour les notes, les dossiers, les pièces jointes et les titres : elle
//! essaie un nombre borné de numéros, puis refuse (fiche 0184, complément du 10/12).

use std::fmt;

/// Le premier numéro donné à un nom pris : `-2`, ` 2` (le nom lui-même est le premier).
pub(crate) const FIRST_NUMBER: u32 = 2;

/// Le dernier numéro essayé : 10 000 numéros au plus (de 2 à 10 001). Un dossier ne contient
/// jamais 10 000 éléments du même nom ; au-delà, la recherche refuse au lieu de tourner sans fin
/// (une règle de « nom pris » qui dirait toujours vrai ne bloque plus l'application, et la
/// mutation la voit échouer en quelques millisecondes au lieu d'attendre son délai). Chaque essai
/// coûte au plus une comparaison par nom pris du dossier.
pub const LAST_NUMBER: u32 = 10_001;

/// Aucun numéro libre de 2 à [`LAST_NUMBER`] pour ce nom : tous sont pris.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NoFreeNumber(pub String);

impl fmt::Display for NoFreeNumber {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "aucun numéro libre pour « {} » : les numéros de {FIRST_NUMBER} à {LAST_NUMBER} sont tous pris",
            self.0
        )
    }
}

impl std::error::Error for NoFreeNumber {}

impl crate::HasErrorText for NoFreeNumber {
    fn error_text(&self) -> crate::ErrorText {
        crate::ErrorText::new("erreurs-aucun-numero-libre")
            .with("nom", &self.0)
            .with("dernier", LAST_NUMBER)
    }
}

/// Le premier candidat `numbered(n)`, n de [`FIRST_NUMBER`] à [`LAST_NUMBER`], qui n'est pas pris.
///
/// # Errors
///
/// [`NoFreeNumber`] (nommé `name`) quand tous sont pris.
pub fn first_free<T>(
    name: &str,
    numbered: impl Fn(u32) -> T,
    mut is_taken: impl FnMut(&T) -> bool,
) -> Result<T, NoFreeNumber> {
    (FIRST_NUMBER..=LAST_NUMBER)
        .map(numbered)
        .find(|candidate| !is_taken(candidate))
        .ok_or_else(|| NoFreeNumber(name.to_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::HasErrorText;

    #[test]
    fn the_first_number_not_taken_is_given() {
        assert_eq!(first_free("a", |n| n, |n| *n < 5), Ok(5));
        assert_eq!(first_free("a", |n| n, |_| false), Ok(2));
    }

    #[test]
    fn the_last_number_tried_is_the_limit() {
        assert_eq!(first_free("a", |n| n, |n| *n < LAST_NUMBER), Ok(10_001));
    }

    #[test]
    fn beyond_the_limit_the_search_is_refused() {
        let mut tries = 0;
        let refused = first_free(
            "plan",
            |n| n,
            |_| {
                tries += 1;
                true
            },
        );
        assert_eq!(refused, Err(NoFreeNumber("plan".to_owned())));
        assert_eq!(tries, 10_000);
    }

    #[test]
    fn the_refusal_names_the_name_and_the_last_number() {
        let refused = NoFreeNumber("plan".to_owned());
        assert_eq!(
            refused.to_string(),
            "aucun numéro libre pour « plan » : les numéros de 2 à 10001 sont tous pris"
        );
        assert_eq!(
            refused.error_text(),
            crate::ErrorText::new("erreurs-aucun-numero-libre")
                .with("nom", "plan")
                .with("dernier", "10001")
        );
    }
}
