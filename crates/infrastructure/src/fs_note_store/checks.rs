//! Les contrôles du stockage sur disque : l'espace de travail ne se quitte pas par un lien, et un
//! nom qui ne diffère que par la casse n'écrase pas un autre fichier.

use std::fs;

use application::StoreError;
use domain::{AttachmentName, Folder, NotePath};

use crate::fs_confinement::confined;

use super::{FsNoteStore, TRASH_FOLDER, unavailable};

impl FsNoteStore {
    /// Le dossier est dans l'espace de travail une fois ses liens suivis : le seul contrôle de
    /// résolution, avant toute lecture, écriture, déplacement ou mise à la corbeille. Un dossier
    /// absent n'en sort pas : l'opération échoue d'elle-même.
    pub(super) fn check_inside(&self, folder: &Folder) -> Result<(), StoreError> {
        if folder.parent().is_none() {
            return Ok(());
        }
        let Ok(real) = fs::canonicalize(self.folder_path(folder)) else {
            return Ok(());
        };
        let root = fs::canonicalize(&self.root).map_err(unavailable)?;
        if real.starts_with(root) {
            Ok(())
        } else {
            Err(StoreError::FolderNotFound(folder.clone()))
        }
    }

    /// Le dossier des pièces jointes de la note n'est pas un lien qui mène hors de l'espace de
    /// travail (fiche 0156) : une pièce jointe ne s'écrit, ne se lit ni ne se liste au bout d'un lien.
    pub(super) fn check_attachments_inside(&self, note: &NotePath) -> Result<(), StoreError> {
        confined(&self.root, &self.attachment_path(note))
    }

    /// Une pièce jointe est un vrai fichier du dossier des pièces jointes, pas un lien (qui pourrait
    /// mener hors de l'espace de travail).
    pub(super) fn is_attachment_file(path: &std::path::Path) -> bool {
        fs::symlink_metadata(path).is_ok_and(|metadata| metadata.is_file())
    }

    /// Écrire sous ce nom remplacerait un autre fichier du dossier si le disque ignore la casse
    /// et la forme Unicode : c'est refusé. Un dossier absent n'a pas de fichier à écraser.
    pub(super) fn refuse_other_file_of_that_name(&self, note: &NotePath) -> Result<(), StoreError> {
        let names = match self.note_names(note.folder()) {
            Err(StoreError::FolderNotFound(_)) => Vec::new(),
            names => names?,
        };
        if names
            .iter()
            .any(|name| name != note.name() && name.same_file_as(note.name()))
        {
            return Err(StoreError::AlreadyExists(note.clone()));
        }
        Ok(())
    }

    /// Vrai si une entrée du dossier `folder` porte déjà ce nom de pièce jointe, casse et forme
    /// Unicode ignorées (même règle que les notes, fiche 0173) ; un dossier absent n'en a aucune.
    pub(super) fn entry_with_equivalent_name(
        folder: &std::path::Path,
        name: &AttachmentName,
    ) -> Result<bool, StoreError> {
        let entries = match fs::read_dir(folder) {
            Ok(entries) => entries,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(false),
            Err(error) => return Err(unavailable(error)),
        };
        for entry in entries {
            let entry = entry.map_err(unavailable)?;
            let present = entry
                .file_name()
                .to_str()
                .and_then(AttachmentName::existing);
            if present.is_some_and(|present| present.same_file_as(name)) {
                return Ok(true);
            }
        }
        Ok(false)
    }

    /// Vrai si un fichier du dossier de `to` porte son nom, casse et forme Unicode ignorées.
    /// `moving` est la note qu'on y met : elle ne compte pas contre elle-même quand elle ne fait
    /// que changer la casse de son nom.
    pub(super) fn name_taken(
        &self,
        to: &NotePath,
        moving: Option<&NotePath>,
    ) -> Result<bool, StoreError> {
        let names = match self.note_names(to.folder()) {
            Err(StoreError::FolderNotFound(_)) => Vec::new(),
            names => names?,
        };
        let itself = moving.filter(|from| from.folder() == to.folder());
        Ok(names.iter().any(|name| {
            name == to.name()
                || (name.same_file_as(to.name()) && itself.is_none_or(|from| name != from.name()))
        }))
    }

    /// La corbeille, vue comme un petit espace de travail rangé dans le dossier caché.
    pub(super) fn trash_store(&self) -> Result<Self, StoreError> {
        let path = self.root.join(TRASH_FOLDER);
        let inside = match (fs::canonicalize(&path), fs::canonicalize(&self.root)) {
            (Ok(real), Ok(root)) => real.starts_with(root),
            _ => true,
        };
        if !inside {
            return Err(StoreError::Unavailable(
                "la corbeille sort de l'espace de travail".to_owned(),
            ));
        }
        Ok(Self::new(path))
    }
}

/// L'erreur du lien qui pose une pièce jointe sous son vrai nom : un nom déjà pris (une autre
/// écriture l'a posé entre le contrôle et le lien) est « pièce jointe déjà présente », tout autre
/// échec est un stockage indisponible.
pub(super) fn link_failure(error: std::io::Error, file_name: String) -> StoreError {
    match error.kind() {
        std::io::ErrorKind::AlreadyExists => StoreError::AttachmentAlreadyExists(file_name),
        _ => unavailable(error),
    }
}

#[cfg(test)]
#[path = "checks_tests.rs"]
mod tests;
