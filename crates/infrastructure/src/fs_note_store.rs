//! Espace de travail Markdown sur disque : un fichier `.md` par note, rangé dans des dossiers.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use application::{
    AttachmentLocation, IndexedNote, NoteGuard, NoteLocks, NoteStamp, NoteStore, StoreError,
    StoredNote, TrashContents,
};
use domain::{AttachmentName, FileName, Folder, FolderName, Modified, NotePath};

use crate::fs_temporary::{discard, remove_orphans, write_temporary};

/// Un fichier temporaire plus ancien est celui d'une écriture interrompue par un arrêt : une
/// écriture n'en dure pas le dixième.
const ORPHAN_AGE: Duration = Duration::from_secs(3600);
/// La corbeille : un dossier caché à la racine, comme dans Obsidian ; elle n'est donc jamais
/// listée parmi les dossiers de l'espace de travail.
pub(crate) const TRASH_FOLDER: &str = ".trash";
const HIDDEN_PREFIX: char = '.';

mod checks;
mod moving;
mod opener;

use moving::{move_into_place, move_with_attachments, rename_attachments};
pub use opener::FsWorkspaceOpener;

/// Les notes d'un dossier de l'espace de travail.
#[derive(Debug)]
pub struct FsNoteStore {
    root: PathBuf,
    /// Une garde par note : les écritures d'une même note se suivent, jamais ne s'entremêlent.
    locks: NoteLocks,
}

impl FsNoteStore {
    /// Les notes du dossier `root`.
    #[must_use]
    pub fn new(root: PathBuf) -> Self {
        Self {
            root,
            locks: NoteLocks::default(),
        }
    }

    fn folder_path(&self, folder: &Folder) -> PathBuf {
        let mut path = self.root.clone();
        path.extend(folder.names().iter().map(FolderName::as_str));
        path
    }

    /// Retire les fichiers temporaires qu'une écriture interrompue par un arrêt a laissés dans
    /// l'espace de travail ; ceux d'une écriture en cours (plus récents) restent. Rend leur nombre.
    pub fn remove_orphan_temporaries(&self) -> usize {
        remove_orphans(&self.root, ORPHAN_AGE)
    }

    /// Écrit un fichier temporaire à nom unique, le met sur le disque, puis le met à la place de
    /// la note : jamais de note à moitié écrite, jamais de temporaire partagé entre deux
    /// écritures. Avec `date`, le fichier garde cette date de modification.
    fn write_atomically(
        &self,
        note: &NotePath,
        content: &str,
        date: Option<SystemTime>,
    ) -> Result<(), StoreError> {
        self.check_inside(note.folder())?;
        let _guard = self.locks.lock(&[note]);
        self.refuse_other_file_of_that_name(note)?;
        let temporary = write_temporary(&self.folder_path(note.folder()), content.as_bytes(), date)
            .map_err(unavailable)?;
        fs::rename(&temporary, self.path(note)).map_err(|error| {
            discard(&temporary);
            unavailable(error)
        })
    }

    fn path(&self, note: &NotePath) -> PathBuf {
        self.folder_path(note.folder()).join(note.name().as_str())
    }

    fn attachment_path(&self, note: &NotePath) -> PathBuf {
        self.folder_path(note.folder())
            .join(note.name().attachment_folder())
    }

    /// Les noms exacts des notes : la casse compte, même sur un disque qui l'ignore.
    fn note_names(&self, folder: &Folder) -> Result<Vec<FileName>, StoreError> {
        let mut names = Vec::new();
        let entries =
            fs::read_dir(self.folder_path(folder)).map_err(|e| folder_not_found_or(folder, e))?;
        for entry in entries {
            let entry = entry.map_err(unavailable)?;
            let is_file = entry.file_type().map_err(unavailable)?.is_file();
            let parsed = entry.file_name().to_str().map(FileName::parse);
            if let (true, Some(Ok(name))) = (is_file, parsed) {
                names.push(name);
            }
        }
        Ok(names)
    }

    /// Les noms exacts des sous-dossiers de `folder`, espaces au début et à la fin comprises (fiche
    /// 0161) : ni cachés, ni pièces jointes, ni liens.
    fn sub_folders(&self, folder: &Folder) -> Result<Vec<Folder>, StoreError> {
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

    /// Vrai si le dossier existe sous ce nom exact (la casse compte).
    fn has_folder(&self, folder: &Folder) -> Result<bool, StoreError> {
        match folder.parent() {
            None => Ok(true),
            Some(parent) => {
                Ok(self.has_folder(&parent)? && self.sub_folders(&parent)?.contains(folder))
            }
        }
    }

    fn exists(&self) -> bool {
        self.root.is_dir()
    }

    fn has_note(&self, note: &NotePath) -> Result<bool, StoreError> {
        Ok(
            self.has_folder(note.folder())?
                && self.note_names(note.folder())?.contains(note.name()),
        )
    }

    /// Le dossier n'a rien de visible : les fichiers cachés (`.DS_Store` du Finder) ne comptent pas.
    fn is_empty_folder(&self, folder: &Folder) -> Result<bool, StoreError> {
        for entry in fs::read_dir(self.folder_path(folder)).map_err(unavailable)? {
            let name = entry.map_err(unavailable)?.file_name();
            if !name.to_string_lossy().starts_with(HIDDEN_PREFIX) {
                return Ok(false);
            }
        }
        Ok(true)
    }

    /// Retire `folder` et ses parents, tant qu'ils n'ont rien de visible ; la racine reste.
    fn prune(&self, folder: &Folder) -> Result<(), StoreError> {
        let mut current = folder.clone();
        while let Some(parent) = current.parent() {
            if !self.is_empty_folder(&current)? {
                return Ok(());
            }
            fs::remove_dir_all(self.folder_path(&current)).map_err(unavailable)?;
            current = parent;
        }
        Ok(())
    }

    /// Retire de la corbeille `folder` et ses parents vides une fois la restauration faite : la note
    /// ou le dossier est déjà revenu, un nettoyage qui échoue ne peut pas défaire la restauration
    /// (ni la faire annoncer comme un échec, l'historique et l'index ne la suivraient plus). Le
    /// dossier vide qui reste n'est que du bruit ; le journal technique le dit.
    fn prune_after_restore(&self, folder: &Folder) {
        if let Err(error) = self.prune(folder) {
            tracing::warn!(
                operation = "restore-from-trash",
                result = "cleanup-failed",
                cause = %error.technical_cause(),
                "restauré, mais un dossier vide de la corbeille n'a pas pu être retiré"
            );
        }
    }

    /// Toutes les notes, à toute profondeur.
    fn all_notes(&self, folders: &[Folder]) -> Result<Vec<StoredNote>, StoreError> {
        let mut notes = self.list(&Folder::root())?;
        for folder in folders {
            notes.extend(self.list(folder)?);
        }
        Ok(notes)
    }

    /// Le contenu et la date de la note ; en erreur, la version lisible d'un contenu qui n'est pas en UTF-8.
    fn read_raw(&self, name: &NotePath) -> Result<(Result<String, String>, Modified), StoreError> {
        let path = self.path(name);
        let bytes = fs::read(&path).map_err(|e| not_found_or(name, e))?;
        let modified = modified(&path).map_err(|e| not_found_or(name, e))?;
        let content = String::from_utf8(bytes)
            .map_err(|e| String::from_utf8_lossy(e.as_bytes()).into_owned());
        Ok((content, modified))
    }

    /// La date et la taille du fichier de la note, sans l'ouvrir.
    fn stamp(&self, note: &NotePath) -> Result<NoteStamp, StoreError> {
        let metadata = fs::metadata(self.path(note)).map_err(|e| not_found_or(note, e))?;
        Ok(NoteStamp {
            path: note.clone(),
            modified: date_of(&metadata).map_err(unavailable)?,
            size: metadata.len(),
        })
    }
}

impl NoteStore for FsNoteStore {
    fn lock_note(&self, note: &NotePath) -> NoteGuard<'_> {
        self.locks.lock(&[note])
    }

    /// Une note qui n'est pas en UTF-8 reste listée, avec un titre tiré de ce qui est lisible.
    fn list(&self, folder: &Folder) -> Result<Vec<StoredNote>, StoreError> {
        self.check_inside(folder)?;
        let mut notes = Vec::new();
        for name in self.note_names(folder)? {
            let name = NotePath::new(folder.clone(), name);
            let (content, modified) = self.read_raw(&name)?;
            let content = content.unwrap_or_else(|lossy| lossy);
            notes.push(StoredNote {
                path: name,
                content,
                modified,
            });
        }
        Ok(notes)
    }

    fn stamps(&self, folder: &Folder) -> Result<Vec<NoteStamp>, StoreError> {
        self.check_inside(folder)?;
        let mut stamps = Vec::new();
        for name in self.note_names(folder)? {
            stamps.push(self.stamp(&NotePath::new(folder.clone(), name))?);
        }
        Ok(stamps)
    }

    /// Le relevé est pris avant la lecture : un fichier changé entre les deux sera relu. Une
    /// note d'un dossier disparu est introuvable, comme celle d'un dossier qui existe.
    fn read_indexed(&self, note: &NotePath) -> Result<IndexedNote, StoreError> {
        self.check_inside(note.folder())?;
        let names = match self.note_names(note.folder()) {
            Err(StoreError::FolderNotFound(_)) => Vec::new(),
            names => names?,
        };
        if !names.contains(note.name()) {
            return Err(StoreError::NotFound(note.clone()));
        }
        let stamp = self.stamp(note)?;
        let bytes = fs::read(self.path(note)).map_err(|e| not_found_or(note, e))?;
        let content = String::from_utf8(bytes)
            .unwrap_or_else(|e| String::from_utf8_lossy(e.as_bytes()).into_owned());
        Ok(IndexedNote { stamp, content })
    }

    fn read(&self, name: &NotePath) -> Result<StoredNote, StoreError> {
        self.check_inside(name.folder())?;
        if !self.note_names(name.folder())?.contains(name.name()) {
            return Err(StoreError::NotFound(name.clone()));
        }
        let (content, modified) = self.read_raw(name)?;
        let content = content.map_err(|_| StoreError::Unreadable(name.clone()))?;
        Ok(StoredNote {
            path: name.clone(),
            content,
            modified,
        })
    }

    fn write(&self, name: &NotePath, content: &str) -> Result<(), StoreError> {
        self.write_atomically(name, content, None)
    }

    fn write_keeping_date(&self, note: &NotePath, content: &str) -> Result<(), StoreError> {
        self.check_inside(note.folder())?;
        let _guard = self.locks.lock(&[note]);
        if !self.note_names(note.folder())?.contains(note.name()) {
            return Err(StoreError::NotFound(note.clone()));
        }
        let date = fs::metadata(self.path(note))
            .and_then(|metadata| metadata.modified())
            .map_err(|e| not_found_or(note, e))?;
        self.write_atomically(note, content, Some(date))
    }

    fn move_note(&self, from: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        self.check_inside(from.folder())?;
        self.check_inside(to.folder())?;
        let _guard = self.locks.lock(&[from, to]);
        if !self.note_names(from.folder())?.contains(from.name()) {
            return Err(StoreError::NotFound(from.clone()));
        }
        if !self.has_folder(to.folder())? {
            return Err(StoreError::FolderNotFound(to.folder().clone()));
        }
        let new_assets = self.attachment_path(to);
        // Ne changer que la casse de son nom reste permis : le dossier de pièces jointes
        // `x.assets` est alors le même que `X.assets`.
        let same_entry = from.folder() == to.folder() && from.name().same_file_as(to.name());
        let assets_taken = !same_entry && new_assets.exists();
        if self.name_taken(to, Some(from))? || assets_taken {
            return Err(StoreError::AlreadyExists(to.clone()));
        }
        fs::rename(self.path(from), self.path(to)).map_err(|e| not_found_or(from, e))?;
        let old_assets = self.attachment_path(from);
        if old_assets.is_dir() {
            rename_attachments(
                (&old_assets, &new_assets),
                (&self.path(to), &self.path(from)),
            )
            .map_err(unavailable)?;
        }
        Ok(())
    }

    fn names(&self, folder: &Folder) -> Result<Vec<FileName>, StoreError> {
        self.check_inside(folder)?;
        self.note_names(folder)
    }

    fn folders(&self) -> Result<Vec<Folder>, StoreError> {
        let mut found = Vec::new();
        let mut to_visit = vec![Folder::root()];
        while let Some(folder) = to_visit.pop() {
            for sub in self.sub_folders(&folder)? {
                to_visit.push(sub.clone());
                found.push(sub);
            }
        }
        Ok(found)
    }

    fn create_folder(&self, folder: &Folder) -> Result<(), StoreError> {
        let parent = folder.parent().unwrap_or_else(Folder::root);
        self.check_inside(&parent)?;
        if !self.has_folder(&parent)? {
            return Err(StoreError::FolderNotFound(parent));
        }
        fs::create_dir(self.folder_path(folder)).map_err(|error| {
            if error.kind() == io::ErrorKind::AlreadyExists {
                StoreError::FolderAlreadyExists(folder.clone())
            } else {
                unavailable(error)
            }
        })
    }

    /// Un dossier renommé en changeant seulement la casse (`travail` → `Travail`) n'est pas
    /// un dossier pris, même sur un disque qui ignore la casse.
    fn move_folder(&self, from: &Folder, to: &Folder) -> Result<(), StoreError> {
        let parent = to.parent().unwrap_or_else(Folder::root);
        self.check_inside(&parent)?;
        if !self.has_folder(from)? {
            return Err(StoreError::FolderNotFound(from.clone()));
        }
        if !self.has_folder(&parent)? {
            return Err(StoreError::FolderNotFound(parent));
        }
        let target = self.folder_path(to);
        let same_entry =
            fs::canonicalize(&target).ok() == fs::canonicalize(self.folder_path(from)).ok();
        if target.exists() && !same_entry {
            return Err(StoreError::FolderAlreadyExists(to.clone()));
        }
        fs::rename(self.folder_path(from), target).map_err(unavailable)
    }

    fn trash(&self) -> Result<TrashContents, StoreError> {
        let trash = self.trash_store()?;
        if !trash.exists() {
            return Ok(TrashContents::default());
        }
        let folders = trash.folders()?;
        let notes = trash.all_notes(&folders)?;
        Ok(TrashContents { folders, notes })
    }

    fn trash_note(&self, note: &NotePath, at: &NotePath) -> Result<(), StoreError> {
        self.check_inside(note.folder())?;
        let _guard = self.locks.lock(&[note]);
        if !self.has_note(note)? {
            return Err(StoreError::NotFound(note.clone()));
        }
        let trash = self.trash_store()?;
        if (trash.exists() && trash.name_taken(at, None)?) || trash.attachment_path(at).exists() {
            return Err(StoreError::AlreadyExists(at.clone()));
        }
        fs::create_dir_all(trash.folder_path(at.folder())).map_err(unavailable)?;
        move_with_attachments(
            (self.path(note), self.attachment_path(note)),
            (trash.path(at), trash.attachment_path(at)),
        )
        .map_err(|e| not_found_or(note, e))
    }

    fn trash_folder(&self, folder: &Folder, at: &Folder) -> Result<(), StoreError> {
        if !self.has_folder(folder)? {
            return Err(StoreError::FolderNotFound(folder.clone()));
        }
        let target = self.trash_store()?.folder_path(at);
        if target.exists() {
            return Err(StoreError::FolderAlreadyExists(at.clone()));
        }
        move_into_place(&self.folder_path(folder), &target).map_err(unavailable)
    }

    fn restore_note(&self, at: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        self.check_inside(to.folder())?;
        let trash = self.trash_store()?;
        if !trash.exists() || !trash.has_note(at)? {
            return Err(StoreError::NotFound(at.clone()));
        }
        let _guard = self.locks.lock(&[to]);
        if self.name_taken(to, None)? || self.attachment_path(to).exists() {
            return Err(StoreError::AlreadyExists(to.clone()));
        }
        fs::create_dir_all(self.folder_path(to.folder())).map_err(unavailable)?;
        move_with_attachments(
            (trash.path(at), trash.attachment_path(at)),
            (self.path(to), self.attachment_path(to)),
        )
        .map_err(|e| not_found_or(at, e))?;
        trash.prune_after_restore(at.folder());
        Ok(())
    }

    fn restore_folder(&self, at: &Folder, to: &Folder) -> Result<(), StoreError> {
        self.check_inside(&to.parent().unwrap_or_else(Folder::root))?;
        let trash = self.trash_store()?;
        if at.parent().is_none() || !trash.exists() || !trash.has_folder(at)? {
            return Err(StoreError::FolderNotFound(at.clone()));
        }
        if self.has_folder(to)? {
            if !trash.is_empty_folder(at)? {
                return Err(StoreError::FolderAlreadyExists(to.clone()));
            }
            return trash.prune(at);
        }
        move_into_place(&trash.folder_path(at), &self.folder_path(to)).map_err(unavailable)?;
        trash.prune_after_restore(&at.parent().unwrap_or_else(Folder::root));
        Ok(())
    }

    fn empty_trash(&self) -> Result<(), StoreError> {
        let trash = self.trash_store()?;
        if !trash.exists() {
            return Ok(());
        }
        fs::remove_dir_all(&trash.root).map_err(unavailable)
    }

    fn attachment_names(&self, note: &NotePath) -> Result<Vec<AttachmentName>, StoreError> {
        self.check_inside(note.folder())?;
        self.check_attachments_inside(note)?;
        let entries = match fs::read_dir(self.attachment_path(note)) {
            Ok(entries) => entries,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(error) => return Err(unavailable(error)),
        };
        let mut names = Vec::new();
        for entry in entries {
            let entry = entry.map_err(unavailable)?;
            let is_file = entry.file_type().map_err(unavailable)?.is_file();
            let name = entry
                .file_name()
                .to_str()
                .and_then(AttachmentName::existing);
            if let (true, Some(name)) = (is_file, name) {
                names.push(name);
            }
        }
        Ok(names)
    }

    fn read_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<Vec<u8>, StoreError> {
        self.check_inside(note.folder())?;
        self.check_attachments_inside(note)?;
        let file = self.attachment_path(note).join(name.to_name());
        if !Self::is_attachment_file(&file) {
            return Err(StoreError::AttachmentNotFound(name.to_name()));
        }
        // Le contrôle ci-dessus a déjà rendu « introuvable » : un fichier parti depuis (course) est
        // un stockage indisponible, sans branche à part.
        fs::read(file).map_err(unavailable)
    }

    fn read_file(&self, folder: &Folder, name: &AttachmentName) -> Result<Vec<u8>, StoreError> {
        let missing = || StoreError::AttachmentNotFound(name.to_name());
        self.check_inside(folder).map_err(|_| missing())?;
        let file = self.folder_path(folder).join(name.to_name());
        // Un lien symbolique ne fait pas sortir de l'espace de travail.
        let real = file.canonicalize().map_err(|_| missing())?;
        let root = self.root.canonicalize().map_err(unavailable)?;
        if !real.starts_with(root) || !real.is_file() {
            return Err(missing());
        }
        fs::read(real).map_err(unavailable)
    }

    /// Écrit un fichier temporaire, puis le lie sous son nom : le lien échoue si le nom est
    /// pris (casse comprise sur un disque qui l'ignore), donc rien n'est jamais écrasé.
    fn write_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
        bytes: &[u8],
    ) -> Result<(), StoreError> {
        self.check_inside(note.folder())?;
        if !self.has_note(note)? {
            return Err(StoreError::NotFound(note.clone()));
        }
        self.check_attachments_inside(note)?;
        let folder = self.attachment_path(note);
        if !folder.is_dir() {
            fs::create_dir(&folder).map_err(unavailable)?;
        }
        let file_name = name.to_name();
        let temporary = write_temporary(&folder, bytes, None).map_err(unavailable)?;
        let linked = fs::hard_link(&temporary, folder.join(&file_name));
        // Le fichier temporaire part dans tous les cas : seul le lien sous le vrai nom reste.
        discard(&temporary);
        linked.map_err(|error| match error.kind() {
            io::ErrorKind::AlreadyExists => StoreError::AttachmentAlreadyExists(file_name),
            _ => unavailable(error),
        })
    }

    fn attachment_location(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<AttachmentLocation, StoreError> {
        self.check_inside(note.folder())?;
        self.check_attachments_inside(note)?;
        let path = self.attachment_path(note).join(name.to_name());
        if !Self::is_attachment_file(&path) {
            return Err(StoreError::AttachmentNotFound(name.to_name()));
        }
        path.to_str()
            .map(|p| AttachmentLocation::new(p.to_owned()))
            .ok_or_else(|| {
                StoreError::Unavailable(format!("chemin illisible : {}", path.display()))
            })
    }
}

fn modified(path: &Path) -> io::Result<Modified> {
    date_of(&fs::metadata(path)?)
}

fn date_of(metadata: &fs::Metadata) -> io::Result<Modified> {
    let since_epoch = metadata
        .modified()?
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    Ok(Modified(
        u64::try_from(since_epoch.as_millis()).unwrap_or(u64::MAX),
    ))
}

fn not_found_or(name: &NotePath, error: io::Error) -> StoreError {
    if error.kind() == io::ErrorKind::NotFound {
        StoreError::NotFound(name.clone())
    } else {
        unavailable(error)
    }
}

/// Un sous-dossier absent est introuvable ; l'espace de travail absent, lui, est indisponible.
fn folder_not_found_or(folder: &Folder, error: io::Error) -> StoreError {
    if error.kind() == io::ErrorKind::NotFound && folder.parent().is_some() {
        StoreError::FolderNotFound(folder.clone())
    } else {
        unavailable(error)
    }
}

fn unavailable(error: io::Error) -> StoreError {
    StoreError::Unavailable(error.to_string())
}
