//! Les réglages de l'IN/OUT d'un espace de travail (spécification `doc/specs/in-out.md` § 4) :
//! activé ou non, et le poids de chaque taille, gardés avec les préférences.

use domain::in_out::InOutSettings;

use super::ManageWorkspaces;
use crate::{AppError, WorkspaceName};

impl ManageWorkspaces<'_> {
    /// Les réglages de l'IN/OUT de l'espace de travail `name` ; ceux par défaut (pas activé, poids
    /// 1, 3 et 10) tant qu'il n'en a pas choisi d'autres.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`], ou [`AppError::StorageUnavailable`] si les préférences ne
    /// peuvent pas être lues.
    pub fn in_out_settings(&self, name: &WorkspaceName) -> Result<InOutSettings, AppError> {
        let workspaces = self.list()?;
        let workspace = workspaces.find(name)?;
        Ok(workspaces.in_out_settings(&workspace.name))
    }

    /// Choisit les réglages de l'IN/OUT de l'espace de travail `name`. Aucun IN ni OUT n'est touché :
    /// désactiver n'en supprime aucun, réactiver les retrouve.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`], ou [`AppError::StorageUnavailable`] si les préférences ne
    /// peuvent pas être écrites.
    pub fn choose_in_out_settings(
        &self,
        name: &WorkspaceName,
        settings: InOutSettings,
    ) -> Result<(), AppError> {
        let next = self.list()?.choosing_in_out_settings(name, settings)?;
        Ok(self.preferences.save_workspaces(&next)?)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use domain::in_out::{Weight, Weights};

    use super::*;
    use crate::WorkspaceLocation;
    use crate::testing::{FakeOpener, FakePreferences, InMemoryNoteStore};

    #[test]
    fn the_settings_start_inactive_and_are_kept_per_workspace() {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::default()));
        let preferences = FakePreferences::default();
        let manage = ManageWorkspaces::new(&opener, &preferences);
        let notes = WorkspaceName::new("Notes").unwrap();
        let travail = WorkspaceName::new("Travail").unwrap();
        manage
            .add(notes.clone(), WorkspaceLocation::new("/notes").unwrap())
            .unwrap();
        manage
            .add(travail.clone(), WorkspaceLocation::new("/travail").unwrap())
            .unwrap();
        assert_eq!(
            manage.in_out_settings(&notes).unwrap(),
            InOutSettings::default()
        );
        let chosen = InOutSettings {
            active: true,
            weights: Weights {
                large: Weight::new(20).unwrap(),
                ..Weights::default()
            },
        };
        manage.choose_in_out_settings(&travail, chosen).unwrap();
        assert_eq!(manage.in_out_settings(&travail).unwrap(), chosen);
        assert_eq!(
            manage.in_out_settings(&notes).unwrap(),
            InOutSettings::default()
        );
        let unknown = WorkspaceName::new("Autre").unwrap();
        assert!(manage.in_out_settings(&unknown).is_err());
        assert!(manage.choose_in_out_settings(&unknown, chosen).is_err());
    }
}
