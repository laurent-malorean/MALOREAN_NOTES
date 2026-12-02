//! Ouvrir un espace de travail sur le disque.

use std::path::PathBuf;
use std::sync::Arc;

use application::{NoteStore, StoreError, WorkspaceLocation, WorkspaceOpener};

use super::FsNoteStore;

/// Ouvre un espace de travail : un dossier existant sur le disque.
#[derive(Debug)]
pub struct FsWorkspaceOpener;

impl WorkspaceOpener for FsWorkspaceOpener {
    fn open(&self, location: &WorkspaceLocation) -> Result<Arc<dyn NoteStore>, StoreError> {
        let root = PathBuf::from(location.as_str());
        if !root.is_dir() {
            return Err(StoreError::Unavailable(format!(
                "le dossier « {} » est introuvable",
                location.as_str()
            )));
        }
        let store = FsNoteStore::new(root);
        let orphans = store.remove_orphan_temporaries();
        if orphans > 0 {
            tracing::info!(
                operation = "remove-orphan-writes",
                result = "removed",
                "fichiers temporaires d'une écriture interrompue retirés"
            );
        }
        Ok(Arc::new(store))
    }
}
