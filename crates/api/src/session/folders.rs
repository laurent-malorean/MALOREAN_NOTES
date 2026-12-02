//! Les dossiers de l'espace de travail ouvert, vus depuis l'interface.

use application::use_cases::{
    CountNotesByFolder, CreateFolder, ListFolders, ListShownFolders, MoveFolder, RenameFolder,
};
use domain::{Folder, FolderName};

use super::Session;
use crate::{ApiError, FolderCountItem};

impl Session {
    /// Les chemins des dossiers à montrer, dans l'ordre de l'arbre : tous ceux de l'espace de
    /// travail, sauf les dossiers des fiches d'un CRM (fiche 0089).
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; aucun espace de travail
    /// ouvert, espace de travail illisible.
    pub fn list_folders(&self) -> Result<Vec<String>, ApiError> {
        let opened = self.opened()?;
        let folders = ListShownFolders::new(&*opened.store, &*opened.index).execute()?;
        Ok(folders.iter().map(Folder::to_path).collect())
    }

    /// Le nombre de notes de chaque dossier qui en contient (`""` : la racine), sous-dossiers non
    /// comptés, par ordre alphabétique des chemins : les compteurs de la liste des dossiers.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; espace de travail illisible, aucun
    /// espace de travail ouvert.
    pub fn count_notes_by_folder(&self) -> Result<Vec<FolderCountItem>, ApiError> {
        let index = self.index()?;
        Ok(CountNotesByFolder::new(&*index)
            .execute()?
            .into_iter()
            .map(|(folder, count)| FolderCountItem { folder, count })
            .collect())
    }

    /// Les chemins de tous les dossiers qui existent sur le disque, ceux des fiches d'un CRM
    /// compris : pour savoir ce qu'il reste à créer.
    pub(super) fn list_existing_folders(&self) -> Result<Vec<String>, ApiError> {
        let store = self.store()?;
        let folders = ListFolders::new(&*store).execute()?;
        Ok(folders.iter().map(Folder::to_path).collect())
    }

    /// Crée le dossier `name` dans `parent` ; rend son chemin.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; nom ou chemin invalide,
    /// dossier déjà existant, parent absent, aucun espace de travail ouvert.
    pub fn create_folder(&self, parent: &str, name: &str) -> Result<String, ApiError> {
        let created =
            self.create_named_folder(&Folder::parse(parent)?, FolderName::parse(name)?)?;
        Ok(created.to_path())
    }

    /// Crée le dossier `name` (saisi, ou lu tel quel d'un chemin donné) dans `parent`.
    pub(super) fn create_named_folder(
        &self,
        parent: &Folder,
        name: FolderName,
    ) -> Result<Folder, ApiError> {
        let store = self.store()?;
        Ok(CreateFolder::new(&*store).execute(parent, name)?)
    }

    /// Renomme le dossier ; rend son nouveau chemin.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; nom ou chemin invalide,
    /// racine, dossier des fiches d'un CRM, nom déjà pris, dossier absent, aucun espace de travail
    /// ouvert.
    pub fn rename_folder(&self, path: &str, name: &str) -> Result<String, ApiError> {
        let opened = self.opened()?;
        let renamed = RenameFolder::new(&*opened.store, &*opened.index)
            .execute(&Folder::parse(path)?, FolderName::parse(name)?)?;
        Ok(renamed.to_path())
    }

    /// Déplace le dossier dans `into` ; rend son nouveau chemin.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; chemin invalide, racine,
    /// dossier des fiches d'un CRM, déplacement dans lui-même, nom déjà pris, dossier absent, aucun
    /// espace de travail ouvert.
    pub fn move_folder(&self, path: &str, into: &str) -> Result<String, ApiError> {
        let opened = self.opened()?;
        let moved = MoveFolder::new(&*opened.store, &*opened.index)
            .execute(&Folder::parse(path)?, &Folder::parse(into)?)?;
        Ok(moved.to_path())
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

    use super::*;

    #[test]
    fn notes_are_counted_by_the_folder_that_holds_them() {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(&[
            ("a.md", "# Alpha"),
            ("Travail/b.md", "# Bêta"),
            ("Travail/c.md", "# Gamma"),
        ])));
        let session = Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        );
        assert!(session.count_notes_by_folder().is_err());
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        assert_eq!(
            session.count_notes_by_folder().unwrap(),
            [
                FolderCountItem {
                    folder: String::new(),
                    count: 1,
                },
                FolderCountItem {
                    folder: "Travail".into(),
                    count: 2,
                },
            ]
        );
    }
}
