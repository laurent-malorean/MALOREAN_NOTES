//! Faux stockage en mémoire, qui se comporte comme le vrai (voir `contract`).

use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Mutex, MutexGuard, PoisonError};

use domain::{AttachmentName, FileName, Folder, Modified, Moment, NotePath};

use super::fake_tree::{add_with_parents, same_file_taken, transfer};
use crate::{
    AttachmentLocation, Clock, IndexedNote, NoteGuard, NoteLocks, NoteStamp, NoteStore, StoreError,
    StoredNote, TrashContents,
};

/// Emplacement fictif d'une pièce jointe en mémoire.
const MEMORY_LOCATION: &str = "mémoire://";

/// Espace de travail en mémoire ; chaque écriture avance la date de modification d'un cran.
#[derive(Debug, Default)]
pub struct InMemoryNoteStore {
    state: Mutex<State>,
    locks: NoteLocks,
}

#[derive(Debug, Default)]
struct State {
    notes: BTreeMap<NotePath, (String, Modified)>,
    /// Les sous-dossiers, racine exclue.
    folders: BTreeSet<Folder>,
    /// Les notes de la corbeille, à leur chemin dans la corbeille.
    trashed_notes: BTreeMap<NotePath, (String, Modified)>,
    /// Les dossiers de la corbeille, racine exclue.
    trashed_folders: BTreeSet<Folder>,
    /// Les pièces jointes de chaque note, avec leur contenu.
    attachments: BTreeMap<NotePath, Vec<(AttachmentName, Vec<u8>)>>,
    /// Les fichiers de l'espace de travail qui ne sont pas des notes, avec leur contenu.
    files: BTreeMap<(Folder, String), Vec<u8>>,
    /// Les notes dont l'écriture échoue, pour essayer une écriture ratée.
    failing: BTreeSet<NotePath>,
    /// Les dossiers où un déplacement de dossier échoue, pour essayer un retour en arrière raté.
    failing_folder_targets: BTreeSet<Folder>,
    /// Les notes dont la lecture échoue (elles existent, mais le stockage ne les rend pas).
    unreadable_notes: BTreeSet<NotePath>,
    /// Les notes dont le déplacement ou le renommage échoue, avec l'erreur rendue.
    failing_moves: BTreeMap<NotePath, StoreError>,
    /// Le texte qu'une autre personne écrit dans la note au moment où son déplacement échoue.
    edits_on_failed_move: BTreeMap<NotePath, String>,
    tick: u64,
    /// Écrire dans un dossier qui n'existe pas échoue, comme sur le disque.
    requiring_folders: bool,
    /// Lire la liste des noms d'un dossier échoue : le dossier de l'espace de travail ne se lit plus.
    unreadable: bool,
}

impl State {
    fn has_folder(&self, folder: &Folder) -> bool {
        folder.parent().is_none() || self.folders.contains(folder)
    }

    /// Le dossier existe, à la casse près : sur le disque du Mac, `Journal` et `journal` sont le même
    /// dossier (fiche 0172).
    fn has_folder_like(&self, folder: &Folder) -> bool {
        folder.parent().is_none() || self.folders.iter().any(|f| f.same_folder_as(folder))
    }

    /// Le dossier de la corbeille existe, à la casse près.
    fn trashed_like(&self, folder: &Folder) -> bool {
        self.trashed_folders
            .iter()
            .any(|f| f.same_folder_as(folder))
    }

    /// Le dossier et tous ses parents existent désormais.
    fn add_folder(&mut self, folder: &Folder) {
        add_with_parents(&mut self.folders, folder);
    }

    /// Le dossier de la corbeille contient-il une note ou un sous-dossier ?
    fn trash_has_content_in(&self, folder: &Folder) -> bool {
        self.trashed_notes
            .keys()
            .any(|n| n.folder().is_within(folder))
            || self
                .trashed_folders
                .iter()
                .any(|f| f != folder && f.is_within(folder))
    }

    /// Retire de la corbeille `folder` et ses parents, tant qu'ils sont vides.
    fn prune_trash(&mut self, folder: &Folder) {
        let mut current = folder.clone();
        while let Some(parent) = current.parent() {
            if self.trash_has_content_in(&current) {
                return;
            }
            self.trashed_folders.remove(&current);
            current = parent;
        }
    }
}

impl InMemoryNoteStore {
    /// Un espace de travail qui contient déjà ces notes (chemin, contenu).
    #[must_use]
    pub fn with_notes(notes: &[(&str, &str)]) -> Self {
        let store = Self::default();
        for (name, content) in notes {
            let name = NotePath::parse(name).unwrap_or_else(|e| unreachable!("{e}"));
            store
                .write(&name, content)
                .unwrap_or_else(|e| unreachable!("{e:?}"));
        }
        store
    }

    /// Le même espace de travail, avec le fichier `name` (pas une note) dans `folder`.
    #[must_use]
    pub fn with_file(self, folder: &str, name: &str, bytes: &[u8]) -> Self {
        let folder = Folder::parse(folder).unwrap_or_else(|e| unreachable!("{e}"));
        self.state()
            .files
            .insert((folder, name.to_owned()), bytes.to_vec());
        self
    }

    /// Le même espace de travail, qui n'écrit plus dans un dossier absent
    /// ([`StoreError::FolderNotFound`]), comme le disque : le dossier se crée d'abord.
    #[must_use]
    pub fn requiring_folders(self) -> Self {
        self.state().requiring_folders = true;
        self
    }

    /// Fait échouer toute écriture de la note `name` ([`StoreError::Unavailable`]), jusqu'à
    /// [`Self::stop_failing`] ; elle garde alors son ancien texte.
    pub fn fail_writes_to(&self, name: &NotePath) {
        self.state().failing.insert(name.clone());
    }

    /// Fait échouer tout déplacement de dossier vers `folder` ([`StoreError::Unavailable`]), jusqu'à
    /// [`Self::stop_failing`] ; le dossier reste alors où il est.
    pub fn fail_folder_moves_to(&self, folder: &Folder) {
        self.state().failing_folder_targets.insert(folder.clone());
    }

    /// Fait échouer toute lecture de la note `name` ([`StoreError::Unavailable`]) alors qu'elle
    /// existe, jusqu'à [`Self::stop_failing`].
    pub fn fail_reads_of(&self, name: &NotePath) {
        self.state().unreadable_notes.insert(name.clone());
    }

    /// Fait échouer tout déplacement ou renommage de la note `name` avec `error`, jusqu'à
    /// [`Self::stop_failing`] ; la note reste alors à sa place.
    pub fn fail_moves_of(&self, name: &NotePath, error: StoreError) {
        self.state().failing_moves.insert(name.clone(), error);
    }

    /// Le dossier de l'espace de travail ne se lit plus : la liste des noms d'un dossier échoue
    /// ([`StoreError::Unavailable`]), jusqu'à [`Self::stop_failing`].
    pub fn become_unreadable(&self) {
        self.state().unreadable = true;
    }

    /// Plus aucune écriture ne rate.
    pub fn stop_failing(&self) {
        let mut state = self.state();
        state.failing.clear();
        state.failing_folder_targets.clear();
        state.unreadable_notes.clear();
        state.failing_moves.clear();
        state.edits_on_failed_move.clear();
        state.unreadable = false;
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

mod unusual;

impl NoteStore for InMemoryNoteStore {
    fn lock_note(&self, note: &NotePath) -> NoteGuard<'_> {
        self.locks.lock(&[note])
    }

    fn list(&self, folder: &Folder) -> Result<Vec<StoredNote>, StoreError> {
        let state = self.state();
        if !state.has_folder(folder) {
            return Err(StoreError::FolderNotFound(folder.clone()));
        }
        Ok(state
            .notes
            .iter()
            .filter(|(name, _)| name.folder() == folder)
            .map(|(name, (c, m))| stored(name, c, *m))
            .collect())
    }

    fn stamps(&self, folder: &Folder) -> Result<Vec<NoteStamp>, StoreError> {
        let state = self.state();
        if !state.has_folder(folder) {
            return Err(StoreError::FolderNotFound(folder.clone()));
        }
        Ok(state
            .notes
            .iter()
            .filter(|(name, _)| name.folder() == folder)
            .map(|(name, (content, modified))| stamp(name, content, *modified))
            .collect())
    }

    fn read_indexed(&self, note: &NotePath) -> Result<IndexedNote, StoreError> {
        let state = self.state();
        if state.unreadable_notes.contains(note) {
            return Err(StoreError::Unavailable("disque illisible".to_owned()));
        }
        let (content, modified) = state
            .notes
            .get(note)
            .ok_or_else(|| StoreError::NotFound(note.clone()))?;
        Ok(IndexedNote {
            stamp: stamp(note, content, *modified),
            content: content.clone(),
        })
    }

    fn read(&self, name: &NotePath) -> Result<StoredNote, StoreError> {
        let state = self.state();
        if state.unreadable_notes.contains(name) {
            return Err(StoreError::Unavailable("disque illisible".to_owned()));
        }
        let (content, modified) = state
            .notes
            .get(name)
            .ok_or_else(|| StoreError::NotFound(name.clone()))?;
        Ok(stored(name, content, *modified))
    }

    fn write(&self, name: &NotePath, content: &str) -> Result<(), StoreError> {
        let mut state = self.state();
        if state.failing.contains(name) {
            return Err(StoreError::Unavailable("disque plein".to_owned()));
        }
        if state.requiring_folders && !state.has_folder(name.folder()) {
            return Err(StoreError::FolderNotFound(name.folder().clone()));
        }
        if same_file_taken(&state.notes, name, name) {
            return Err(StoreError::AlreadyExists(name.clone()));
        }
        state.add_folder(name.folder());
        state.tick += 1;
        let modified = Modified(state.tick);
        state
            .notes
            .insert(name.clone(), (content.to_owned(), modified));
        Ok(())
    }

    fn write_keeping_date(&self, note: &NotePath, content: &str) -> Result<(), StoreError> {
        let mut state = self.state();
        let (text, _) = state
            .notes
            .get_mut(note)
            .ok_or_else(|| StoreError::NotFound(note.clone()))?;
        content.clone_into(text);
        Ok(())
    }

    fn move_note(&self, from: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        let mut state = self.state();
        if let Some(error) = state.failing_moves.get(from).cloned() {
            if let Some(text) = state.edits_on_failed_move.get(from).cloned()
                && let Some((content, _)) = state.notes.get_mut(from)
            {
                content.clone_from(&text);
            }
            return Err(error);
        }
        if !state.notes.contains_key(from) {
            return Err(StoreError::NotFound(from.clone()));
        }
        if !state.has_folder(to.folder()) {
            return Err(StoreError::FolderNotFound(to.folder().clone()));
        }
        if state.notes.contains_key(to) || same_file_taken(&state.notes, to, from) {
            return Err(StoreError::AlreadyExists(to.clone()));
        }
        if let Some(note) = state.notes.remove(from) {
            state.notes.insert(to.clone(), note);
        }
        if let Some(attachments) = state.attachments.remove(from) {
            state.attachments.insert(to.clone(), attachments);
        }
        Ok(())
    }

    fn names(&self, folder: &Folder) -> Result<Vec<FileName>, StoreError> {
        let state = self.state();
        if state.unreadable {
            return Err(StoreError::Unavailable("dossier illisible".to_owned()));
        }
        if !state.has_folder(folder) {
            return Err(StoreError::FolderNotFound(folder.clone()));
        }
        Ok(state
            .notes
            .keys()
            .filter(|name| name.folder() == folder)
            .map(|name| name.name().clone())
            .collect())
    }

    fn folders(&self) -> Result<Vec<Folder>, StoreError> {
        Ok(self.state().folders.iter().cloned().collect())
    }

    fn create_folder(&self, folder: &Folder) -> Result<(), StoreError> {
        let mut state = self.state();
        let parent = folder.parent().unwrap_or_else(Folder::root);
        if !state.has_folder_like(&parent) {
            return Err(StoreError::FolderNotFound(parent));
        }
        if state.has_folder_like(folder) {
            return Err(StoreError::FolderAlreadyExists(folder.clone()));
        }
        state.folders.insert(folder.clone());
        Ok(())
    }

    fn move_folder(&self, from: &Folder, to: &Folder) -> Result<(), StoreError> {
        let mut state = self.state();
        let parent = to.parent().unwrap_or_else(Folder::root);
        if state.failing_folder_targets.contains(to) {
            return Err(StoreError::Unavailable("disque plein".to_owned()));
        }
        if !state.has_folder(from) {
            return Err(StoreError::FolderNotFound(from.clone()));
        }
        if !state.has_folder(&parent) {
            return Err(StoreError::FolderNotFound(parent));
        }
        if state.has_folder(to) {
            return Err(StoreError::FolderAlreadyExists(to.clone()));
        }
        Self::move_folder_contents(&mut state, from, to);
        Ok(())
    }

    fn trash(&self) -> Result<TrashContents, StoreError> {
        let state = self.state();
        Ok(TrashContents {
            folders: state.trashed_folders.iter().cloned().collect(),
            notes: state
                .trashed_notes
                .iter()
                .map(|(name, (c, m))| stored(name, c, *m))
                .collect(),
        })
    }

    fn trash_note(&self, note: &NotePath, at: &NotePath) -> Result<(), StoreError> {
        let mut state = self.state();
        if state.trashed_notes.contains_key(at) || same_file_taken(&state.trashed_notes, at, at) {
            return Err(StoreError::AlreadyExists(at.clone()));
        }
        let value = state
            .notes
            .remove(note)
            .ok_or_else(|| StoreError::NotFound(note.clone()))?;
        add_with_parents(&mut state.trashed_folders, at.folder());
        state.trashed_notes.insert(at.clone(), value);
        Ok(())
    }

    fn trash_folder(&self, folder: &Folder, at: &Folder) -> Result<(), StoreError> {
        let mut state = self.state();
        if !state.has_folder(folder) {
            return Err(StoreError::FolderNotFound(folder.clone()));
        }
        if state.trashed_like(at) {
            return Err(StoreError::FolderAlreadyExists(at.clone()));
        }
        let State {
            notes,
            folders,
            trashed_notes,
            trashed_folders,
            ..
        } = &mut *state;
        transfer(
            (folders, notes),
            (trashed_folders, trashed_notes),
            folder,
            at,
        );
        Ok(())
    }

    fn restore_note(&self, at: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        let mut state = self.state();
        if !state.trashed_notes.contains_key(at) {
            return Err(StoreError::NotFound(at.clone()));
        }
        if state.notes.contains_key(to) || same_file_taken(&state.notes, to, to) {
            return Err(StoreError::AlreadyExists(to.clone()));
        }
        if let Some(value) = state.trashed_notes.remove(at) {
            state.add_folder(to.folder());
            state.notes.insert(to.clone(), value);
        }
        state.prune_trash(at.folder());
        Ok(())
    }

    fn restore_folder(&self, at: &Folder, to: &Folder) -> Result<(), StoreError> {
        let mut state = self.state();
        if !state.trashed_folders.contains(at) {
            return Err(StoreError::FolderNotFound(at.clone()));
        }
        // Sur le disque, le dossier qui existe sous une autre casse est celui qui reçoit.
        let to = &to.spelled_like(&state.folders.iter().cloned().collect::<Vec<_>>());
        if state.has_folder_like(to) {
            if state.trash_has_content_in(at) {
                return Err(StoreError::FolderAlreadyExists(to.clone()));
            }
            state.trashed_folders.remove(at);
        } else {
            let State {
                notes,
                folders,
                trashed_notes,
                trashed_folders,
                ..
            } = &mut *state;
            transfer((trashed_folders, trashed_notes), (folders, notes), at, to);
        }
        if let Some(parent) = at.parent() {
            state.prune_trash(&parent);
        }
        Ok(())
    }

    fn empty_trash(&self) -> Result<(), StoreError> {
        let mut state = self.state();
        state.trashed_notes.clear();
        state.trashed_folders.clear();
        Ok(())
    }

    fn attachment_names(&self, note: &NotePath) -> Result<Vec<AttachmentName>, StoreError> {
        Ok(self
            .state()
            .attachments
            .get(note)
            .map(|attachments| attachments.iter().map(|(name, _)| name.clone()).collect())
            .unwrap_or_default())
    }

    fn read_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<Vec<u8>, StoreError> {
        self.state()
            .attachments
            .get(note)
            .and_then(|attachments| attachments.iter().find(|(known, _)| known == name))
            .map(|(_, bytes)| bytes.clone())
            .ok_or_else(|| StoreError::AttachmentNotFound(name.to_name()))
    }

    fn read_file(&self, folder: &Folder, name: &AttachmentName) -> Result<Vec<u8>, StoreError> {
        self.state()
            .files
            .get(&(folder.clone(), name.to_name()))
            .cloned()
            .ok_or_else(|| StoreError::AttachmentNotFound(name.to_name()))
    }

    fn write_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
        bytes: &[u8],
    ) -> Result<(), StoreError> {
        let mut state = self.state();
        if !state.notes.contains_key(note) {
            return Err(StoreError::NotFound(note.clone()));
        }
        let attachments = state.attachments.entry(note.clone()).or_default();
        if attachments.iter().any(|(a, _)| a.same_file_as(name)) {
            return Err(StoreError::AttachmentAlreadyExists(name.to_name()));
        }
        attachments.push((name.clone(), bytes.to_vec()));
        Ok(())
    }

    fn attachment_location(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<AttachmentLocation, StoreError> {
        let state = self.state();
        let known = state
            .attachments
            .get(note)
            .is_some_and(|attachments| attachments.iter().any(|(known, _)| known == name));
        if !known {
            return Err(StoreError::AttachmentNotFound(name.to_name()));
        }
        Ok(AttachmentLocation::new(format!(
            "{MEMORY_LOCATION}{}/{}",
            note.to_path(),
            name.to_name()
        )))
    }
}

impl InMemoryNoteStore {
    fn move_folder_contents(state: &mut State, from: &Folder, to: &Folder) {
        let moved: Vec<Folder> = state
            .folders
            .iter()
            .filter(|f| f.is_within(from))
            .cloned()
            .collect();
        for folder in moved {
            state.folders.remove(&folder);
            state.folders.insert(folder.moved(from, to));
        }
        let notes: Vec<NotePath> = state
            .notes
            .keys()
            .filter(|n| n.folder().is_within(from))
            .cloned()
            .collect();
        for note in notes {
            let path = NotePath::new(note.folder().moved(from, to), note.name().clone());
            if let Some(value) = state.notes.remove(&note) {
                state.notes.insert(path.clone(), value);
            }
            if let Some(attachments) = state.attachments.remove(&note) {
                state.attachments.insert(path, attachments);
            }
        }
    }
}

fn stamp(name: &NotePath, content: &str, modified: Modified) -> NoteStamp {
    NoteStamp {
        path: name.clone(),
        modified,
        size: content.len() as u64,
    }
}

fn stored(name: &NotePath, content: &str, modified: Modified) -> StoredNote {
    StoredNote {
        path: name.clone(),
        content: content.to_owned(),
        modified,
    }
}

/// Horloge arrêtée : donne toujours le même moment.
#[derive(Debug)]
pub struct FixedClock {
    moment: Moment,
}

impl FixedClock {
    /// Une horloge arrêtée sur `moment`.
    #[must_use]
    pub fn at(moment: Moment) -> Self {
        Self { moment }
    }
}

/// Par défaut, l'horloge est arrêtée le 16 novembre 2026 à 18 h 30.
impl Default for FixedClock {
    fn default() -> Self {
        Self::at(Moment::new(2026, 11, 16, 18, 30).unwrap_or_else(|_| unreachable!()))
    }
}

impl Clock for FixedClock {
    fn now(&self) -> Moment {
        self.moment
    }
}
