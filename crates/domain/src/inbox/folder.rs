//! Le dossier de l'Inbox (format § 1) : `inbox/`, à la racine de l'espace de travail, nom fixe. Il
//! ne se montre pas dans la liste des dossiers tant qu'il ne contient que des éléments (format § 6) :
//! on y passe par l'entrée « Inbox ».

use crate::{ContentType, Folder, NotePath, NoteSummary};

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

/// Les dossiers à montrer : `folders` sans le dossier de l'Inbox ni ses sous-dossiers, tant que
/// toutes les notes qu'il contient sont des éléments posés directement dedans. Une note ordinaire
/// posée à la main (ou rangée plus profond) le laisse visible, pour qu'elle reste atteignable.
/// `notes` : toutes les notes de l'espace de travail.
#[must_use]
pub fn without_inbox_folder(folders: Vec<Folder>, notes: &[NoteSummary]) -> Vec<Folder> {
    let folder = inbox_folder();
    let only_items = notes
        .iter()
        .filter(|note| note.path().folder().is_within(&folder))
        .all(|note| is_inbox_place(note.path()) && note.content_type() == ContentType::InboxItem);
    if !only_items {
        return folders;
    }
    folders
        .into_iter()
        .filter(|candidate| !candidate.is_within(&folder))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Modified;

    fn note(path: &str, content: &str) -> NoteSummary {
        NoteSummary::new(NotePath::parse(path).unwrap(), content, Modified(0))
    }

    fn folders(paths: &[&str]) -> Vec<Folder> {
        paths
            .iter()
            .map(|path| Folder::parse(path).unwrap())
            .collect()
    }

    const ITEM: &str = "---\ntype: inbox\nsorte: texte\najout: 2026-12-10 18h30\n---\nA\n";

    #[test]
    fn the_folder_is_inbox_at_the_root() {
        assert_eq!(inbox_folder().to_path(), "inbox");
        assert!(is_inbox_place(&NotePath::parse("inbox/a.md").unwrap()));
        assert!(is_inbox_place(&NotePath::parse("Inbox/a.md").unwrap()));
        assert!(!is_inbox_place(&NotePath::parse("inbox/x/a.md").unwrap()));
        assert!(!is_inbox_place(&NotePath::parse("a/inbox/a.md").unwrap()));
        assert!(!is_inbox_place(&NotePath::parse("a.md").unwrap()));
    }

    #[test]
    fn a_folder_of_items_is_hidden_with_its_subfolders() {
        let notes = [note("inbox/a.md", ITEM), note("x/c.md", "# C")];
        assert_eq!(
            without_inbox_folder(folders(&["inbox", "inbox/vide", "x"]), &notes),
            folders(&["x"])
        );
        assert_eq!(
            without_inbox_folder(folders(&["inbox", "x"]), &[]),
            folders(&["x"])
        );
    }

    #[test]
    fn an_ordinary_note_or_an_item_stored_deeper_makes_it_visible_again() {
        let ordinary = [note("inbox/a.md", ITEM), note("inbox/notes.md", "# Notes")];
        assert_eq!(
            without_inbox_folder(folders(&["inbox", "x"]), &ordinary),
            folders(&["inbox", "x"])
        );
        let deeper = [note("inbox/a.md", ITEM), note("inbox/vieux/b.md", ITEM)];
        assert_eq!(
            without_inbox_folder(folders(&["inbox", "inbox/vieux"]), &deeper),
            folders(&["inbox", "inbox/vieux"])
        );
    }

    #[test]
    fn a_folder_named_inbox_elsewhere_stays() {
        let notes = [note("a/inbox/x.md", ITEM)];
        assert_eq!(
            without_inbox_folder(folders(&["a", "a/inbox"]), &notes),
            folders(&["a", "a/inbox"])
        );
    }
}
