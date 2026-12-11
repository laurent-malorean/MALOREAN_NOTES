//! Le dossier de l'Inbox (format § 1) : `inbox/`, à la racine de l'espace de travail, nom fixe. Il
//! ne se montre pas dans la liste des dossiers tant qu'il ne contient que des éléments (format § 6) :
//! on y passe par l'entrée « Inbox ».

use crate::{Folder, NotePath};

/// Le nom du dossier de l'Inbox.
pub const FOLDER: &str = "inbox";

/// Le dossier de l'Inbox : `inbox/` à la racine.
#[must_use]
pub fn inbox_folder() -> Folder {
    Folder::parse(FOLDER).unwrap_or_else(|_| unreachable!("« inbox » est un nom de dossier"))
}

/// Vrai si la note `path` est posée directement dans le dossier de l'Inbox : là seulement un
/// fichier peut être un élément.
#[must_use]
pub fn is_inbox_place(path: &NotePath) -> bool {
    path.folder().same_folder_as(&inbox_folder())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_folder_is_inbox_at_the_root() {
        assert_eq!(inbox_folder().to_path(), "inbox");
        assert!(is_inbox_place(&NotePath::parse("inbox/a.md").unwrap()));
        assert!(is_inbox_place(&NotePath::parse("Inbox/a.md").unwrap()));
        assert!(!is_inbox_place(&NotePath::parse("inbox/x/a.md").unwrap()));
        assert!(!is_inbox_place(&NotePath::parse("a/inbox/a.md").unwrap()));
        assert!(!is_inbox_place(&NotePath::parse("a.md").unwrap()));
    }
}
