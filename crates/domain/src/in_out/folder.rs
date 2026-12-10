//! Le dossier de l'IN/OUT (format § 1) : `in-out/`, à la racine de l'espace de travail. Il ne se
//! montre pas dans la liste des dossiers tant qu'il ne contient que des IN et des OUT (spécification
//! § 9.3) : on y passe par l'entrée « IN/OUT ».

use crate::{ContentType, Folder, NotePath, NoteSummary};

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

/// Vrai si `kind` est le type d'un IN ou d'un OUT.
fn is_in_or_out_type(kind: ContentType) -> bool {
    matches!(kind, ContentType::In | ContentType::Out)
}

/// Les dossiers à montrer : `folders` sans le dossier de l'IN/OUT ni ses sous-dossiers, tant que
/// toutes les notes qu'il contient sont des IN ou des OUT posés directement dedans. Une note
/// ordinaire posée à la main (ou rangée plus profond) le laisse visible, pour qu'elle reste
/// atteignable. `notes` : toutes les notes de l'espace de travail.
#[must_use]
pub fn without_in_out_folder(folders: Vec<Folder>, notes: &[NoteSummary]) -> Vec<Folder> {
    let folder = in_out_folder();
    let only_entries = notes
        .iter()
        .filter(|note| note.path().folder().is_within(&folder))
        .all(|note| is_in_or_out_place(note.path()) && is_in_or_out_type(note.content_type()));
    if !only_entries {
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

    const IN: &str = "---\ntype: in\n---\n# Lire\n";
    const OUT: &str = "---\ntype: out\n---\n# Écrire\n";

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

    #[test]
    fn a_folder_of_ins_and_outs_is_hidden_with_its_subfolders() {
        let notes = [
            note("in-out/a.md", IN),
            note("in-out/b.md", OUT),
            note("x/c.md", "# C"),
        ];
        assert_eq!(
            without_in_out_folder(folders(&["in-out", "in-out/vide", "x"]), &notes),
            folders(&["x"])
        );
    }

    #[test]
    fn an_empty_folder_is_hidden_too() {
        assert_eq!(
            without_in_out_folder(folders(&["in-out", "x"]), &[]),
            folders(&["x"])
        );
    }

    #[test]
    fn an_ordinary_note_makes_it_visible_again() {
        let notes = [note("in-out/a.md", IN), note("in-out/notes.md", "# Notes")];
        assert_eq!(
            without_in_out_folder(folders(&["in-out", "x"]), &notes),
            folders(&["in-out", "x"])
        );
    }

    #[test]
    fn an_in_stored_deeper_makes_it_visible_again() {
        let notes = [note("in-out/a.md", IN), note("in-out/vieux/b.md", IN)];
        assert_eq!(
            without_in_out_folder(folders(&["in-out", "in-out/vieux"]), &notes),
            folders(&["in-out", "in-out/vieux"])
        );
    }

    #[test]
    fn a_folder_named_in_out_elsewhere_stays() {
        let notes = [note("a/in-out/x.md", IN)];
        assert_eq!(
            without_in_out_folder(folders(&["a", "a/in-out"]), &notes),
            folders(&["a", "a/in-out"])
        );
    }
}
