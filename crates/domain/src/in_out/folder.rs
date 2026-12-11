//! Le dossier de l'IN/OUT (format § 1) : `in-out/`, à la racine de l'espace de travail. Il ne se
//! montre pas dans la liste des dossiers tant qu'il ne contient que des IN et des OUT (spécification
//! § 9.3) : on y passe par l'entrée « IN/OUT ».

use crate::{Folder, NotePath};

/// Le nom du dossier de l'IN/OUT.
pub const FOLDER: &str = "in-out";

/// Le dossier de l'IN/OUT : `in-out/` à la racine.
#[must_use]
pub fn in_out_folder() -> Folder {
    Folder::parse(FOLDER).unwrap_or_else(|_| unreachable!("« in-out » est un nom de dossier"))
}

/// Vrai si la note `path` est posée directement dans le dossier de l'IN/OUT : là seulement un
/// fichier peut être un IN ou un OUT.
#[must_use]
pub fn is_in_or_out_place(path: &NotePath) -> bool {
    path.folder().same_folder_as(&in_out_folder())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_folder_is_in_out_at_the_root() {
        assert_eq!(in_out_folder().to_path(), "in-out");
        assert!(is_in_or_out_place(&NotePath::parse("in-out/a.md").unwrap()));
        assert!(is_in_or_out_place(&NotePath::parse("In-Out/a.md").unwrap()));
        assert!(!is_in_or_out_place(
            &NotePath::parse("in-out/x/a.md").unwrap()
        ));
        assert!(!is_in_or_out_place(
            &NotePath::parse("a/in-out/a.md").unwrap()
        ));
        assert!(!is_in_or_out_place(&NotePath::parse("a.md").unwrap()));
    }
}
