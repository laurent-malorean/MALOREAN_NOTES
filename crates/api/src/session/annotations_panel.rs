//! L'affichage du panneau des annotations vu depuis l'interface (`doc/specs/annotations.md`,
//! § 2.2) : le choix gardé dans les préférences de l'application, pour toutes les notes et tous
//! les espaces de travail. Sa valeur par défaut est celle du domaine (montré).

use application::AppError;
use domain::annotations::AnnotationsPanel;

use super::Session;
use crate::ApiError;

impl Session {
    /// Vrai si le panneau des annotations est montré ; vrai tant que rien n'est choisi.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si les préférences ne se lisent pas.
    pub fn annotations_panel_shown(&self) -> Result<bool, ApiError> {
        Ok(self
            .preferences
            .annotations_panel()
            .map_err(AppError::from)?
            .is_shown())
    }

    /// Garde le choix de montrer (`true`) ou de masquer (`false`) le panneau des annotations.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si les préférences ne s'écrivent pas.
    pub fn choose_annotations_panel_shown(&self, shown: bool) -> Result<(), ApiError> {
        self.preferences
            .save_annotations_panel(AnnotationsPanel::of_shown(shown))
            .map_err(AppError::from)?;
        Ok(())
    }
}
