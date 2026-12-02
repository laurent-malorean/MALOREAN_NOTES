//! L'espace de travail ouvert comme l'application l'ouvre, avec les vrais adaptateurs (disque,
//! index SQLite, historique, gestes en attente, préférences) et les mêmes couches, dans le même
//! ordre que `Session::open_state` (crates/api/src/session.rs) : fichiers, historique des
//! versions, favoris, puis index à jour. Aucune doublure.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use application::use_cases::{RecoverGestures, RefreshIndex};
use application::{
    FavoritesStore, HistoryOpener, IndexedStore, MeaningStore, NoteIndex, NoteStore,
    PendingGesturesOpener, Preferences, SegmentingIndex, VersionedStore, WorkspaceLocation,
    WorkspaceOpener,
};
use infrastructure::{
    FsHistories, FsPendingGesturesOpener, FsWorkspaceOpener, JsonPreferences, SqliteIndexes,
};

use crate::timing::Failure;

/// L'espace de travail ouvert, vu par ses couches.
pub(crate) struct Stack {
    /// Les fichiers seuls (ce que lisent la mise à jour et la reconstruction de l'index).
    pub(crate) files: Arc<dyn NoteStore>,
    /// Les fichiers, l'historique, les favoris et l'index (ce que lisent les écrans).
    pub(crate) store: Arc<dyn NoteStore>,
    /// L'index de mots, qui tient aussi l'index de sens à jour.
    pub(crate) index: Arc<dyn NoteIndex>,
    /// L'index de sens du même fichier.
    pub(crate) meaning: Arc<dyn MeaningStore>,
}

/// Où sont l'espace de travail, son index et les préférences.
#[derive(Debug, Clone)]
pub(crate) struct Place {
    /// Le dossier de l'espace de travail.
    pub(crate) workspace: PathBuf,
    /// Le dossier des index (jamais celui de l'application).
    pub(crate) indexes: PathBuf,
    /// Le fichier des préférences (jamais celui de l'application).
    pub(crate) preferences: PathBuf,
}

fn failed(step: &str, error: impl std::fmt::Debug) -> Failure {
    format!("{step} : {error:?}")
}

impl Place {
    /// Les emplacements de l'espace de travail `workspace`, rangés sous `work` (index, préférences).
    pub(crate) fn under(work: &Path, workspace: &Path) -> Self {
        Self {
            workspace: workspace.to_path_buf(),
            indexes: work.join("index"),
            preferences: work.join("preferences.json"),
        }
    }

    /// L'emplacement de l'espace de travail, comme l'application le garde.
    ///
    /// # Errors
    ///
    /// Le texte de l'erreur si le chemin n'est pas du texte.
    pub(crate) fn location(&self) -> Result<WorkspaceLocation, Failure> {
        let text = self
            .workspace
            .to_str()
            .ok_or_else(|| failed("emplacement", "chemin illisible"))?;
        WorkspaceLocation::new(text).map_err(|e| failed("emplacement", e))
    }

    /// Oublie l'index : le prochain `open` doit tout indexer.
    ///
    /// # Errors
    ///
    /// Le texte de l'erreur du disque.
    pub(crate) fn forget_index(&self) -> Result<(), Failure> {
        match fs::remove_dir_all(&self.indexes) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                Err(failed("oubli de l'index", error))
            }
            _ => Ok(()),
        }
    }

    /// Ouvre l'espace de travail : fichiers, index (mis à jour sur les fichiers), historique,
    /// gestes en attente repris, puis les couches que l'écran lit.
    ///
    /// # Errors
    ///
    /// Le texte de l'erreur de la première étape qui échoue.
    pub(crate) fn open(&self) -> Result<Stack, Failure> {
        let location = self.location()?;
        let files = FsWorkspaceOpener
            .open(&location)
            .map_err(|e| failed("ouverture des fichiers", e))?;
        let (words, meaning) = SqliteIndexes::new(self.indexes.clone())
            .open_with_meaning(&location)
            .map_err(|e| failed("ouverture de l'index", e))?;
        let index: Arc<dyn NoteIndex> = Arc::new(SegmentingIndex::new(words, meaning.clone()));
        let history = FsHistories
            .open(&location)
            .map_err(|e| failed("ouverture de l'historique", e))?;
        let gestures = FsPendingGesturesOpener
            .open(&location)
            .map_err(|e| failed("ouverture des gestes en attente", e))?;
        RecoverGestures::new(&*files, &*gestures)
            .execute()
            .map_err(|e| failed("reprise des gestes", e))?;
        RefreshIndex::new(&*files, &*index)
            .execute()
            .map_err(|e| failed("mise à jour de l'index", e))?;
        let versioned = Arc::new(VersionedStore::new(Arc::clone(&files), history));
        let preferences: Arc<dyn Preferences> =
            Arc::new(JsonPreferences::new(self.preferences.clone()));
        let following = Arc::new(FavoritesStore::new(versioned, preferences, location));
        let store = Arc::new(IndexedStore::new(following, Arc::clone(&index)));
        Ok(Stack {
            files,
            store,
            index,
            meaning,
        })
    }
}
