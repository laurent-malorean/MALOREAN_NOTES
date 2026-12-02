//! Les fichiers temporaires d'une écriture : un nom unique par écriture, dans le dossier du
//! fichier visé (le renommage final reste atomique), et le nettoyage de ceux qu'un arrêt en
//! pleine écriture a laissés.

use std::collections::hash_map::RandomState;
use std::fs;
use std::hash::{BuildHasher, Hasher};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

const TEMPORARY_PREFIX: char = '.';
const TEMPORARY_SUFFIX: &str = ".enregistrement";
/// Au plus ce nombre d'essais pour un nom libre : un nom tiré au hasard sur 64 bits est libre
/// du premier coup.
const NAME_ATTEMPTS: usize = 8;

/// Le nom d'un fichier temporaire : caché, tiré au hasard, sans rapport avec la note (les noms
/// de note vont jusqu'à la limite du système de fichiers).
fn random_name() -> String {
    let random = RandomState::new().build_hasher().finish();
    format!("{TEMPORARY_PREFIX}{random:016x}{TEMPORARY_SUFFIX}")
}

/// Vrai si `name` est celui d'un fichier temporaire d'une écriture (ceux d'avant les noms
/// uniques, `.<note>.enregistrement`, aussi).
fn is_temporary(name: &str) -> bool {
    name.starts_with(TEMPORARY_PREFIX) && name.ends_with(TEMPORARY_SUFFIX)
}

/// Écrit `bytes` dans un nouveau fichier temporaire de `folder`, les met sur le disque, et rend
/// son chemin. Avec `date`, le fichier garde cette date de modification. Si l'écriture échoue, le
/// fichier temporaire n'existe plus.
///
/// # Errors
///
/// L'erreur du système de fichiers qui a arrêté l'écriture.
pub(crate) fn write_temporary(
    folder: &Path,
    bytes: &[u8],
    date: Option<SystemTime>,
) -> io::Result<PathBuf> {
    let (mut file, path) = create_unique(folder)?;
    let written = file
        .write_all(bytes)
        .and_then(|()| date.map_or(Ok(()), |date| file.set_modified(date)))
        .and_then(|()| file.sync_all());
    if let Err(error) = written {
        discard(&path);
        return Err(error);
    }
    Ok(path)
}

fn create_unique(folder: &Path) -> io::Result<(fs::File, PathBuf)> {
    let mut last = io::Error::from(io::ErrorKind::AlreadyExists);
    for _ in 0..NAME_ATTEMPTS {
        let path = folder.join(random_name());
        match fs::File::options().write(true).create_new(true).open(&path) {
            Ok(file) => return Ok((file, path)),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => last = error,
            Err(error) => return Err(error),
        }
    }
    Err(last)
}

/// Retire un fichier temporaire dont on n'a plus besoin ; s'il est déjà parti, rien à faire.
pub(crate) fn discard(path: &Path) {
    if let Err(cleanup) = fs::remove_file(path) {
        tracing::debug!(operation = "clean-temporary", cause = %cleanup, "fichier temporaire déjà absent");
    }
}

/// Retire les fichiers temporaires que `root` garde depuis plus de `older_than` : ceux d'une
/// écriture qu'un arrêt a interrompue. Un fichier plus récent peut être celui d'une écriture en
/// cours (ici ou dans une autre fenêtre) : il reste. Ni les dossiers cachés ni les liens
/// symboliques ne sont parcourus. Rend le nombre de fichiers retirés.
pub(crate) fn remove_orphans(root: &Path, older_than: Duration) -> usize {
    let mut removed = 0;
    let mut to_visit = vec![root.to_path_buf()];
    while let Some(folder) = to_visit.pop() {
        let Ok(entries) = fs::read_dir(&folder) else {
            continue;
        };
        for entry in entries.flatten() {
            let (Ok(kind), name) = (entry.file_type(), entry.file_name()) else {
                continue;
            };
            let Some(name) = name.to_str() else { continue };
            if kind.is_dir() && !name.starts_with(TEMPORARY_PREFIX) {
                to_visit.push(entry.path());
            } else if kind.is_file() && is_temporary(name) && is_older(&entry.path(), older_than) {
                removed += usize::from(fs::remove_file(entry.path()).is_ok());
            }
        }
    }
    removed
}

fn is_older(path: &Path, age: Duration) -> bool {
    fs::metadata(path)
        .and_then(|metadata| metadata.modified())
        .and_then(|modified| modified.elapsed().map_err(io::Error::other))
        .is_ok_and(|elapsed| elapsed >= age)
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;

    #[test]
    fn every_temporary_file_has_its_own_hidden_name() {
        let dir = TempDir::new().unwrap();
        let first = write_temporary(dir.path(), b"un", None).unwrap();
        let second = write_temporary(dir.path(), b"deux", None).unwrap();
        assert_ne!(first, second);
        let name = first.file_name().unwrap().to_str().unwrap();
        assert!(is_temporary(name), "{name}");
        assert_eq!(fs::read(&first).unwrap(), b"un");
        assert_eq!(fs::read(&second).unwrap(), b"deux");
    }

    #[test]
    fn a_failed_write_leaves_no_temporary_file() {
        let dir = TempDir::new().unwrap();
        let missing = dir.path().join("absent");
        assert!(write_temporary(&missing, b"x", None).is_err());
        assert!(fs::read_dir(dir.path()).unwrap().next().is_none());
    }

    #[test]
    fn only_files_older_than_the_given_age_are_removed_and_counted() {
        let dir = TempDir::new().unwrap();
        let fresh = write_temporary(dir.path(), b"x", None).unwrap();
        let note = dir.path().join("note.md");
        fs::write(&note, "# N").unwrap();
        assert_eq!(remove_orphans(dir.path(), Duration::from_secs(3600)), 0);
        assert!(fresh.exists());
        assert_eq!(remove_orphans(dir.path(), Duration::ZERO), 1);
        assert!(!fresh.exists());
        assert!(note.exists(), "une note n'est jamais un temporaire");
    }

    #[test]
    fn only_temporary_names_are_temporary() {
        assert!(is_temporary(".a1b2.enregistrement"));
        assert!(is_temporary(".courses.md.enregistrement"));
        assert!(!is_temporary("courses.md"));
        assert!(!is_temporary("courses.enregistrement"));
        assert!(!is_temporary(".courses.md"));
    }
}
