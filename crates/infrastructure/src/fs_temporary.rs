//! L'écriture d'un fichier d'un coup (fiche 0188) : un fichier temporaire à nom unique, dans le
//! dossier du fichier visé, puis le renommage atomique ; et le nettoyage des fichiers temporaires
//! qu'un arrêt en pleine écriture a laissés. Seul ce module renomme un fichier temporaire
//! (`scripts/controle-ecritures-d-un-coup.sh`).

use std::collections::hash_map::RandomState;
use std::fs;
use std::hash::{BuildHasher, Hasher};
use std::io;
use std::os::unix::fs::OpenOptionsExt;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

const TEMPORARY_PREFIX: char = '.';
const TEMPORARY_SUFFIX: &str = ".enregistrement";
/// Au plus ce nombre d'essais pour un nom libre : un nom tiré au hasard sur 64 bits est libre
/// du premier coup.
const NAME_ATTEMPTS: usize = 8;
/// Un fichier temporaire plus ancien est celui d'une écriture interrompue par un arrêt : une
/// écriture n'en dure pas le dixième.
pub(crate) const ORPHAN_AGE: Duration = Duration::from_secs(3600);
/// Les droits d'un fichier privé : lisible et modifiable par le seul compte de l'utilisateur.
const PRIVATE_FILE: u32 = 0o600;
/// Les droits d'un fichier ordinaire, avant le masque du système.
const ORDINARY_FILE: u32 = 0o666;

/// Ce qu'une écriture d'un coup garde en plus du contenu.
#[derive(Debug, Clone, Copy, Default)]
pub struct AtOnce {
    /// La date de modification que le fichier garde ; sans elle, l'heure de l'écriture.
    pub date: Option<SystemTime>,
    /// Le fichier n'est lisible que par le compte de l'utilisateur (0600), dès sa création.
    pub private: bool,
    /// Un fichier déjà là n'est jamais remplacé : l'écriture échoue (`AlreadyExists`).
    pub keep_existing: bool,
}

/// Écrit `target` d'un coup : `fill` remplit un fichier temporaire à nom unique du même dossier,
/// mis sur le disque, qui prend ensuite la place de `target` (ou s'y ajoute, avec
/// `keep_existing`). Celui qui lit `target` n'en voit jamais la moitié ; deux écritures en même
/// temps ne partagent jamais leur fichier temporaire ; aucun fichier temporaire ne reste, même
/// après un échec.
///
/// # Errors
///
/// L'erreur de `fill` ou celle du système de fichiers qui a arrêté l'écriture ; `AlreadyExists`
/// si `keep_existing` trouve `target` déjà là.
pub fn write_at_once(
    target: &Path,
    how: AtOnce,
    fill: impl FnOnce(&mut fs::File) -> io::Result<()>,
) -> io::Result<()> {
    // Un nom seul (« rapport.json ») a pour dossier « » : le dossier courant.
    let folder = target.parent().unwrap_or(Path::new(""));
    let mode = if how.private {
        PRIVATE_FILE
    } else {
        ORDINARY_FILE
    };
    let (mut file, temporary) = create_named(folder, mode, random_name)?;
    let written = fill(&mut file)
        .and_then(|()| how.date.map_or(Ok(()), |date| file.set_modified(date)))
        .and_then(|()| file.sync_all());
    drop(file);
    let placed = written.and_then(|()| {
        if how.keep_existing {
            fs::hard_link(&temporary, target)
        } else {
            fs::rename(&temporary, target)
        }
    });
    if how.keep_existing || placed.is_err() {
        discard(&temporary);
    }
    placed
}

/// Le nom d'un fichier temporaire : caché, tiré au hasard, sans rapport avec le fichier visé
/// (les noms de note vont jusqu'à la limite du système de fichiers).
fn random_name() -> String {
    let random = RandomState::new().build_hasher().finish();
    format!("{TEMPORARY_PREFIX}{random:016x}{TEMPORARY_SUFFIX}")
}

/// Vrai si `name` est celui d'un fichier temporaire d'une écriture (ceux d'avant les noms
/// uniques, `.<note>.enregistrement`, aussi).
fn is_temporary(name: &str) -> bool {
    name.starts_with(TEMPORARY_PREFIX) && name.ends_with(TEMPORARY_SUFFIX)
}

/// Crée un fichier neuf dans `folder`, avec les droits `mode`, sous le premier nom libre que `next_name` propose (au plus
/// `NAME_ATTEMPTS` essais). Un nom pris est un essai de plus ; toute autre erreur arrête tout de
/// suite.
fn create_named(
    folder: &Path,
    mode: u32,
    mut next_name: impl FnMut() -> String,
) -> io::Result<(fs::File, PathBuf)> {
    let mut last = io::Error::from(io::ErrorKind::AlreadyExists);
    for _ in 0..NAME_ATTEMPTS {
        let path = folder.join(next_name());
        let created = fs::File::options()
            .write(true)
            .create_new(true)
            .mode(mode)
            .open(&path);
        match created {
            Ok(file) => return Ok((file, path)),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => last = error,
            Err(error) => return Err(error),
        }
    }
    Err(last)
}

/// Retire un fichier temporaire dont on n'a plus besoin ; s'il est déjà parti, rien à faire.
fn discard(path: &Path) {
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
    use std::cell::Cell;
    use std::io::Write as _;
    use std::os::unix::fs::PermissionsExt as _;

    use tempfile::TempDir;

    use super::*;

    fn names_in(folder: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }

    fn write(target: &Path, how: AtOnce, bytes: &[u8]) -> io::Result<()> {
        write_at_once(target, how, |file| file.write_all(bytes))
    }

    fn mode(path: &Path) -> u32 {
        fs::metadata(path).unwrap().permissions().mode() & 0o777
    }

    #[test]
    fn a_file_is_written_then_replaced_whole_and_no_temporary_file_stays() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("a.txt");
        write(&target, AtOnce::default(), b"un").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"un");
        write(&target, AtOnce::default(), b"deux").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"deux");
        assert_eq!(names_in(dir.path()), ["a.txt"]);
    }

    #[test]
    fn writes_at_the_same_time_all_succeed_and_one_of_them_stays_whole() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("a.txt");
        let contents: Vec<String> = (0..8)
            .map(|n| format!("contenu {n} ").repeat(500))
            .collect();
        std::thread::scope(|scope| {
            for content in &contents {
                let target = &target;
                scope.spawn(move || {
                    for _ in 0..25 {
                        write(target, AtOnce::default(), content.as_bytes()).unwrap();
                    }
                });
            }
        });
        assert!(contents.contains(&fs::read_to_string(&target).unwrap()));
        assert_eq!(names_in(dir.path()), ["a.txt"]);
    }

    #[test]
    fn a_private_file_is_for_the_user_alone_and_an_ordinary_one_follows_the_system() {
        let dir = TempDir::new().unwrap();
        let private = dir.path().join("cle.json");
        let how = AtOnce {
            private: true,
            ..AtOnce::default()
        };
        write(&private, how, b"x").unwrap();
        write(&private, how, b"y").unwrap();
        assert_eq!(mode(&private), PRIVATE_FILE);
        let ordinary = dir.path().join("a.txt");
        let reference = dir.path().join("reference.txt");
        fs::write(&reference, "x").unwrap();
        write(&ordinary, AtOnce::default(), b"x").unwrap();
        assert_eq!(mode(&ordinary), mode(&reference));
    }

    #[test]
    fn the_given_date_is_kept() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("a.txt");
        let date = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        let how = AtOnce {
            date: Some(date),
            ..AtOnce::default()
        };
        write(&target, how, b"x").unwrap();
        assert_eq!(fs::metadata(&target).unwrap().modified().unwrap(), date);
    }

    #[test]
    fn keeping_an_existing_file_refuses_the_write_and_leaves_both_untouched() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("a.txt");
        let how = AtOnce {
            keep_existing: true,
            ..AtOnce::default()
        };
        write(&target, how, b"un").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"un");
        assert_eq!(names_in(dir.path()), ["a.txt"]);
        let error = write(&target, how, b"deux").unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::AlreadyExists);
        assert_eq!(fs::read(&target).unwrap(), b"un");
        assert_eq!(names_in(dir.path()), ["a.txt"]);
    }

    #[test]
    fn a_failed_filling_is_its_error_and_leaves_nothing() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("a.txt");
        let error = write_at_once(&target, AtOnce::default(), |_| {
            Err(io::Error::other("refusé"))
        })
        .unwrap_err();
        assert_eq!(error.to_string(), "refusé");
        assert!(names_in(dir.path()).is_empty());
    }

    #[test]
    fn a_refused_replacement_leaves_no_temporary_file() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("dossier");
        fs::create_dir_all(target.join("dedans")).unwrap();
        assert!(write(&target, AtOnce::default(), b"x").is_err());
        assert_eq!(names_in(dir.path()), ["dossier"]);
    }

    #[test]
    fn a_missing_folder_is_an_error_that_leaves_nothing() {
        let dir = TempDir::new().unwrap();
        let error = write(&dir.path().join("absent/a.txt"), AtOnce::default(), b"x").unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::NotFound);
        assert!(names_in(dir.path()).is_empty());
    }

    #[test]
    fn every_temporary_file_has_its_own_hidden_name() {
        let dir = TempDir::new().unwrap();
        let (_, first) = create_named(dir.path(), ORDINARY_FILE, random_name).unwrap();
        let (_, second) = create_named(dir.path(), ORDINARY_FILE, random_name).unwrap();
        assert_ne!(first, second);
        let name = first.file_name().unwrap().to_str().unwrap();
        assert!(is_temporary(name), "{name}");
    }

    /// Propose les noms `given` un à un (le dernier ensuite, sans fin) et compte dans `asked` les
    /// noms demandés.
    fn names<'a>(given: &[&str], asked: &'a Cell<usize>) -> impl FnMut() -> String + 'a {
        let given: Vec<String> = given.iter().map(|name| (*name).to_owned()).collect();
        move || {
            let turn = asked.get();
            asked.set(turn + 1);
            given[turn.min(given.len() - 1)].clone()
        }
    }

    #[test]
    fn a_name_already_taken_is_skipped_for_the_next_one() {
        let dir = TempDir::new().unwrap();
        fs::write(dir.path().join(".pris"), "autre").unwrap();
        let asked = Cell::new(0);
        let (_file, path) = create_named(
            dir.path(),
            ORDINARY_FILE,
            names(&[".pris", ".libre"], &asked),
        )
        .unwrap();
        assert_eq!(path, dir.path().join(".libre"));
        assert_eq!(asked.get(), 2);
        assert_eq!(fs::read(dir.path().join(".pris")).unwrap(), b"autre");
    }

    #[test]
    fn names_always_taken_stop_after_the_attempts_with_the_name_taken_error() {
        let dir = TempDir::new().unwrap();
        fs::write(dir.path().join(".pris"), "autre").unwrap();
        let asked = Cell::new(0);
        let error = create_named(dir.path(), ORDINARY_FILE, names(&[".pris"], &asked)).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::AlreadyExists);
        assert_eq!(asked.get(), NAME_ATTEMPTS);
    }

    #[test]
    fn any_other_error_stops_at_the_first_attempt_with_that_error() {
        let dir = TempDir::new().unwrap();
        let asked = Cell::new(0);
        let error = create_named(
            &dir.path().join("absent"),
            ORDINARY_FILE,
            names(&[".nom"], &asked),
        )
        .unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::NotFound);
        assert_eq!(asked.get(), 1);
    }

    #[test]
    fn only_files_older_than_the_given_age_are_removed_and_counted() {
        let dir = TempDir::new().unwrap();
        let (_, fresh) = create_named(dir.path(), ORDINARY_FILE, random_name).unwrap();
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
