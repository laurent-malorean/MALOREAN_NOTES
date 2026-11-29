//! La langue de l'interface vue depuis l'interface (fiche 0122) : le choix gardé dans les
//! préférences de l'application, pour tous les espaces de travail. `None` est la langue
//! automatique, celle du Mac.

use application::AppError;

use super::Session;
use crate::ApiError;

impl Session {
    /// La langue de l'interface choisie (code du catalogue, ex. `en`) ; `None` : automatique.
    /// Un code gardé que le catalogue n'a plus vaut aussi la langue automatique.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si les préférences ne se lisent pas.
    pub fn interface_language(&self) -> Result<Option<String>, ApiError> {
        let kept = self
            .preferences
            .interface_language()
            .map_err(AppError::from)?;
        Ok(kept.filter(|code| domain::default_names::language_codes().contains(&code.as_str())))
    }

    /// Choisit la langue de l'interface (code du catalogue) ; `None` revient à la langue
    /// automatique.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si le code n'est pas celui d'une langue du catalogue ou si les
    /// préférences ne s'écrivent pas.
    pub fn choose_interface_language(&self, language: Option<&str>) -> Result<(), ApiError> {
        if let Some(code) = language
            && !domain::default_names::language_codes().contains(&code)
        {
            return Err(ApiError::unknown_interface_language(code));
        }
        self.preferences
            .save_interface_language(language)
            .map_err(AppError::from)?;
        Ok(())
    }
}
