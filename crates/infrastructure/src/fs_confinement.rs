//! Rester dans l'espace de travail : un lien symbolique posé dans l'espace (venu d'un coffre
//! récupéré, d'un dépôt cloné) ne fait jamais lire ni écrire au bout du lien, hors de l'espace
//! (fiche 0156). Le seul contrôle de résolution des dossiers et fichiers que l'application range
//! elle-même (historique, pièces jointes) ; celui des dossiers de notes est `FsNoteStore::check_inside`.

use std::fs;
use std::io;
use std::path::Path;

use application::StoreError;

/// Vrai si `path`, une fois ses liens suivis, est sous `root`. Un chemin qui n'existe pas encore est
/// jugé par son plus proche ancêtre qui existe ; un lien qui ne mène nulle part (il écrirait à son
/// bout dès qu'on y crée un fichier) n'est jamais dedans.
///
/// # Errors
///
/// L'erreur du système de fichiers si `root` ne se résout pas ou si un maillon n'est pas lisible.
pub(crate) fn is_inside(root: &Path, path: &Path) -> io::Result<bool> {
    let root = fs::canonicalize(root)?;
    let mut candidate = path;
    loop {
        match fs::canonicalize(candidate) {
            Ok(real) => return Ok(real.starts_with(&root)),
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                if fs::symlink_metadata(candidate).is_ok() {
                    return Ok(false);
                }
                match candidate.parent() {
                    Some(parent) => candidate = parent,
                    None => return Ok(false),
                }
            }
            Err(error) => return Err(error),
        }
    }
}

/// `path` est dans l'espace de travail `root` : sinon [`StoreError::Unavailable`] qui le dit.
///
/// # Errors
///
/// [`StoreError::Unavailable`] si `path` sort de `root` par un lien symbolique, ou si le système de
/// fichiers ne répond pas.
pub(crate) fn confined(root: &Path, path: &Path) -> Result<(), StoreError> {
    match is_inside(root, path) {
        Ok(true) => Ok(()),
        Ok(false) => Err(StoreError::Unavailable(format!(
            "« {} » sort de l'espace de travail par un lien symbolique",
            path.display()
        ))),
        Err(error) => Err(StoreError::Unavailable(error.to_string())),
    }
}

#[cfg(test)]
mod tests {
    use std::os::unix::fs::symlink;

    use tempfile::TempDir;

    use super::*;

    #[test]
    fn a_path_under_the_root_is_inside_even_if_it_does_not_exist_yet() {
        let root = TempDir::new().unwrap();
        fs::create_dir(root.path().join("a")).unwrap();

        assert!(is_inside(root.path(), &root.path().join("a/b/c.md")).unwrap());
        assert!(is_inside(root.path(), root.path()).unwrap());
    }

    #[test]
    fn a_link_to_the_outside_is_outside_whether_its_target_exists_or_not() {
        let root = TempDir::new().unwrap();
        let outside = TempDir::new().unwrap();
        symlink(outside.path(), root.path().join("lien")).unwrap();
        symlink(outside.path().join("absent"), root.path().join("perdu")).unwrap();

        assert!(!is_inside(root.path(), &root.path().join("lien")).unwrap());
        assert!(!is_inside(root.path(), &root.path().join("lien/x/y.md")).unwrap());
        assert!(!is_inside(root.path(), &root.path().join("perdu")).unwrap());
        assert!(!is_inside(root.path(), &root.path().join("perdu/x.md")).unwrap());
    }

    #[test]
    fn a_path_under_a_file_is_an_error_not_an_absence() {
        let root = TempDir::new().unwrap();
        fs::write(root.path().join("note.md"), "# N").unwrap();

        let error = is_inside(root.path(), &root.path().join("note.md/x")).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::NotADirectory);
        assert!(matches!(
            confined(root.path(), &root.path().join("note.md/x")),
            Err(StoreError::Unavailable(_))
        ));
    }

    #[test]
    fn a_link_that_stays_inside_the_root_is_inside() {
        let root = TempDir::new().unwrap();
        fs::create_dir(root.path().join("vrai")).unwrap();
        symlink(root.path().join("vrai"), root.path().join("alias")).unwrap();

        assert!(is_inside(root.path(), &root.path().join("alias/x.md")).unwrap());
    }

    #[test]
    fn a_root_that_does_not_exist_is_an_error_and_confined_says_why() {
        let root = TempDir::new().unwrap();
        let missing = root.path().join("absent");

        assert!(is_inside(&missing, &missing).is_err());
        let refused = confined(&missing, &missing).unwrap_err();
        assert!(matches!(refused, StoreError::Unavailable(_)));
    }

    #[test]
    fn a_refused_path_is_named_in_the_error() {
        let root = TempDir::new().unwrap();
        let outside = TempDir::new().unwrap();
        symlink(outside.path(), root.path().join("lien")).unwrap();

        let StoreError::Unavailable(reason) =
            confined(root.path(), &root.path().join("lien")).unwrap_err()
        else {
            unreachable!("un lien vers l'extérieur est refusé comme indisponible");
        };
        assert!(reason.contains("lien"), "{reason}");
        assert!(confined(root.path(), &root.path().join("neuf")).is_ok());
    }
}
