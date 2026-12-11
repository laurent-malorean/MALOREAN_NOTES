//! Le texte sans majuscules ni accents : la seule règle qui ramène un texte à ce qui compte pour le
//! comparer ou le chercher (recherche, liens, étiquettes, tri par titre, CRM, agenda 12, noms de
//! fichier). L'écran en garde une copie (`ui/src/state/folded-text.ts`), gardée par les mêmes cas
//! joués des deux côtés (`ui/test-support/folded-text.json`, `crates/api/tests/ui_rules.rs`).

use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

/// Le texte sans majuscules ni accents : chaque caractère en minuscules, décomposé, ses marques
/// (accents, signes diacritiques) ôtées ; les espaces et la ponctuation restent.
#[must_use]
pub fn folded(text: &str) -> String {
    text.chars().flat_map(folded_char).collect()
}

/// Les caractères sans majuscule ni accent que donne `c` (aucun, un ou plusieurs).
pub(crate) fn folded_char(c: char) -> impl Iterator<Item = char> {
    c.to_lowercase()
        .nfd()
        .filter(|plain| !is_combining_mark(*plain))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folding_removes_case_and_accents_but_keeps_spaces_and_signs() {
        assert_eq!(folded("  Un bel Été, İ ! "), "  un bel ete, i ! ");
        assert_eq!(folded("E\u{301}te\u{301}"), "ete");
        assert_eq!(folded(""), "");
    }

    #[test]
    fn a_character_can_fold_into_none_or_several() {
        assert_eq!(folded_char('\u{301}').count(), 0);
        assert_eq!(folded_char('İ').collect::<String>(), "i");
        assert_eq!(
            folded_char('한').collect::<String>(),
            "\u{1112}\u{1161}\u{11ab}"
        );
    }
}
