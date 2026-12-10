//! Les réglages de l'Inbox d'un espace de travail (spécification `doc/specs/inbox.md` § 4) :
//! activée ou non, gardés avec les préférences.

use domain::inbox::InboxSettings;

use super::ManageWorkspaces;
use crate::{AppError, WorkspaceName};

impl ManageWorkspaces<'_> {
    /// Les réglages de l'Inbox de l'espace de travail `name` ; ceux par défaut (pas activée) tant
    /// qu'il n'en a pas choisi d'autres.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`], ou [`AppError::StorageUnavailable`] si les préférences ne
    /// peuvent pas être lues.
    pub fn inbox_settings(&self, name: &WorkspaceName) -> Result<InboxSettings, AppError> {
        let workspaces = self.list()?;
        let workspace = workspaces.find(name)?;
        Ok(workspaces.inbox_settings(&workspace.name))
    }

    /// Choisit les réglages de l'Inbox de l'espace de travail `name`. Aucun élément n'est touché :
    /// désactiver n'en supprime aucun, réactiver les retrouve.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`], ou [`AppError::StorageUnavailable`] si les préférences ne
    /// peuvent pas être écrites.
    pub fn choose_inbox_settings(
        &self,
        name: &WorkspaceName,
        settings: InboxSettings,
    ) -> Result<(), AppError> {
        let next = self.list()?.choosing_inbox_settings(name, settings)?;
        Ok(self.preferences.save_workspaces(&next)?)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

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
            manage.inbox_settings(&notes).unwrap(),
            InboxSettings::default()
        );
        let on = InboxSettings { active: true };
        manage.choose_inbox_settings(&travail, on).unwrap();
        assert_eq!(manage.inbox_settings(&travail).unwrap(), on);
        assert_eq!(
            manage.inbox_settings(&notes).unwrap(),
            InboxSettings::default()
        );
        manage.remove(&notes).unwrap();
        assert_eq!(manage.inbox_settings(&travail).unwrap(), on);
        let unknown = WorkspaceName::new("Autre").unwrap();
        assert!(manage.inbox_settings(&unknown).is_err());
        assert!(manage.choose_inbox_settings(&unknown, on).is_err());
    }
}
