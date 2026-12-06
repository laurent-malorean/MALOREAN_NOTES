//! Les dossiers sur le disque : leur chemin réel et leur existence, à la casse près (fiche 0172).

use std::fs;
use std::path::{Path, PathBuf};

use application::StoreError;
use domain::{Folder, FolderName};

use super::{FsNoteStore, unavailable};

impl FsNoteStore {
    /// Le chemin du dossier sur le disque. Un niveau qui n'existe pas sous le nom donné mais qui
    /// existe sous un autre nom du même dossier (`journal` pour `Journal`, fiche 0172) est lu sous le
    /// nom qu'il a : c'est le chemin réel qui sert à accéder au disque, sur un volume qui distingue la
    /// casse comme sur celui qui l'ignore.
    pub(super) fn folder_path(&self, folder: &Folder) -> PathBuf {
        let given = self.given_path(folder);
        if folder.parent().is_none() || given.exists() {
            return given;
        }
        let mut path = self.root.clone();
        for name in folder.names() {
            let next = path.join(name.as_str());
            path = if next.exists() {
                next
            } else {
                same_folder_in(&path, name).unwrap_or(next)
            };
        }
        path
    }

    /// Le chemin que prendra un dossier créé, déplacé ou remis sous son nom : ses parents sous leur
    /// nom réel, lui-même sous le nom donné (un dossier qui change seulement de casse s'écrit sous
    /// sa nouvelle graphie).
    pub(super) fn new_folder_path(&self, folder: &Folder) -> PathBuf {
        match (folder.parent(), folder.name()) {
            (Some(parent), Some(name)) => self.folder_path(&parent).join(name.as_str()),
            _ => self.root.clone(),
        }
    }

    pub(super) fn given_path(&self, folder: &Folder) -> PathBuf {
        let mut path = self.root.clone();
        path.extend(folder.names().iter().map(FolderName::as_str));
        path
    }

    /// Les noms exacts des sous-dossiers de `folder`, espaces au début et à la fin comprises (fiche
    /// 0161) : ni cachés, ni pièces jointes, ni liens.
    pub(super) fn sub_folders(&self, folder: &Folder) -> Result<Vec<Folder>, StoreError> {
        let mut folders = Vec::new();
        for entry in fs::read_dir(self.folder_path(folder)).map_err(unavailable)? {
            let entry = entry.map_err(unavailable)?;
            let is_dir = entry.file_type().map_err(unavailable)?.is_dir();
            let name = entry.file_name();
            let parsed = name.to_str().map(FolderName::existing);
            if let (true, Some(Ok(name))) = (is_dir, parsed) {
                folders.push(folder.join(name));
            }
        }
        Ok(folders)
    }

    /// Vrai si le dossier existe, quelle que soit la casse de son nom : `Journal` et `journal` sont
    /// le même dossier (fiche 0172), sur un volume qui distingue la casse comme sur celui qui l'ignore.
    pub(super) fn has_folder(&self, folder: &Folder) -> Result<bool, StoreError> {
        match folder.parent() {
            None => Ok(true),
            Some(parent) => Ok(self.has_folder(&parent)?
                && self
                    .sub_folders(&parent)?
                    .iter()
                    .any(|existing| existing.same_folder_as(folder))),
        }
    }
}

/// L'entrée de `dir` qui est un dossier du même nom que `name`, casse et forme Unicode ignorées.
fn same_folder_in(dir: &Path, name: &FolderName) -> Option<PathBuf> {
    fs::read_dir(dir)
        .ok()?
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        .find(|entry| {
            let found = entry.file_name();
            found
                .to_str()
                .and_then(|text| FolderName::existing(text).ok())
                .is_some_and(|existing| existing.same_folder_as(name))
        })
        .map(|entry| entry.path())
}

#[cfg(test)]
#[path = "folders_tests.rs"]
mod tests;
