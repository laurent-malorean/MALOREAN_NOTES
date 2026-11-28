//! Le texte d'une erreur que l'utilisateur lit : une clé du catalogue de textes et ses paramètres
//! (fiche 0118, `locales/<langue>/erreurs.ftl`). Rust ne rédige aucune phrase pour
//! l'écran : il dit quelle clé et avec quelles valeurs, l'interface traduit.

/// Une clé du catalogue (`erreurs-…`) et les valeurs que le texte nomme `{ $nom }`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ErrorText {
    key: &'static str,
    params: Vec<(&'static str, String)>,
}

impl ErrorText {
    /// Le texte de la clé `key`, sans paramètre.
    #[must_use]
    pub fn new(key: &'static str) -> Self {
        Self {
            key,
            params: Vec::new(),
        }
    }

    /// Le texte qui ne dit que `detail`, tel quel : le refus d'un outil lu par une IA, une cause
    /// technique, tout ce qui n'a pas de phrase à traduire.
    #[must_use]
    pub fn detail(detail: impl ToString) -> Self {
        Self::new("erreurs-detail").with("detail", detail)
    }

    /// Le même texte avec la valeur du paramètre `name`.
    #[must_use]
    pub fn with(mut self, name: &'static str, value: impl ToString) -> Self {
        self.params.push((name, value.to_string()));
        self
    }

    /// La clé du texte dans le catalogue.
    #[must_use]
    pub fn key(&self) -> &'static str {
        self.key
    }

    /// Les paramètres, dans l'ordre où ils ont été donnés.
    #[must_use]
    pub fn params(&self) -> &[(&'static str, String)] {
        &self.params
    }
}

/// Une erreur qui sait dire sa clé de texte et ses paramètres.
pub trait HasErrorText {
    /// Ce que l'interface traduit pour dire cette erreur.
    fn error_text(&self) -> ErrorText;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_text_is_a_key_and_its_values_in_the_order_given() {
        let text = ErrorText::new("erreurs-demo")
            .with("nom", "Plan")
            .with("nombre", 3);
        assert_eq!(text.key(), "erreurs-demo");
        assert_eq!(
            text.params(),
            [("nom", "Plan".to_owned()), ("nombre", "3".to_owned())]
        );
    }

    #[test]
    fn a_text_without_values_has_no_parameter() {
        assert!(ErrorText::new("erreurs-demo").params().is_empty());
    }

    #[test]
    fn a_detail_is_shown_as_it_is() {
        let text = ErrorText::detail("boum");
        assert_eq!(text.key(), "erreurs-detail");
        assert_eq!(text.params(), [("detail", "boum".to_owned())]);
    }
}
