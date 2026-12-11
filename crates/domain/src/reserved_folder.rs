//! Le dossier réservé : un dossier où l'application range un seul genre de contenu, et que la liste
//! des dossiers ne montre pas, sous-dossiers compris, tant qu'il ne contient que ce contenu. Trois
//! variantes : le dossier de l'Inbox (`inbox/`, ses éléments), celui de l'IN/OUT (`in-out/`, ses IN
//! et ses OUT) et le dossier des fiches d'un CRM ou des événements d'un agenda 12 (fiche 0089). Une
//! note ordinaire posée dedans à la main le laisse montré, pour qu'elle reste atteignable. Une seule
//! règle pour les trois : seul ce qui est réservé à chacun change.

use crate::crm::is_fiche_folder;
use crate::in_out::{in_out_folder, is_in_or_out_place};
use crate::inbox::{inbox_folder, is_inbox_place};
use crate::{ContentType, Folder, NoteSummary};

/// Vrai si toutes les notes de `folder`, sous-dossiers compris, sont des notes que `reserved_to`
/// accepte. Un dossier vide aussi : rien n'y est que le dossier ne réserve pas.
/// `notes` : toutes les notes de l'espace de travail.
#[must_use]
pub fn holds_only(
    folder: &Folder,
    notes: &[NoteSummary],
    reserved_to: impl Fn(&NoteSummary) -> bool,
) -> bool {
    notes
        .iter()
        .filter(|note| note.path().folder().is_within(folder))
        .all(reserved_to)
}

/// Les dossiers à montrer : `folders` sans les dossiers réservés qui ne contiennent que ce qui leur
/// est réservé, ni leurs sous-dossiers. Ils restent sur le disque ; seule la liste les laisse de
/// côté. `notes` : toutes les notes de l'espace de travail.
#[must_use]
pub fn shown_folders(folders: Vec<Folder>, notes: &[NoteSummary]) -> Vec<Folder> {
    let hidden: Vec<Folder> = folders
        .iter()
        .filter(|folder| is_hidden(folder, notes))
        .cloned()
        .collect();
    folders
        .into_iter()
        .filter(|folder| !hidden.iter().any(|hidden| folder.is_within(hidden)))
        .collect()
}

/// Vrai si `folder` est un dossier réservé qui ne contient que ce qui lui est réservé.
fn is_hidden(folder: &Folder, notes: &[NoteSummary]) -> bool {
    if folder.same_folder_as(&inbox_folder()) {
        return holds_only(folder, notes, is_inbox_item);
    }
    if folder.same_folder_as(&in_out_folder()) {
        return holds_only(folder, notes, is_in_or_out);
    }
    is_fiche_folder(folder, notes)
}

/// Vrai si `note` est un élément de l'Inbox posé à sa place, directement dans `inbox/`.
fn is_inbox_item(note: &NoteSummary) -> bool {
    is_inbox_place(note.path()) && note.content_type() == ContentType::InboxItem
}

/// Vrai si `note` est un IN ou un OUT posé à sa place, directement dans `in-out/`.
fn is_in_or_out(note: &NoteSummary) -> bool {
    is_in_or_out_place(note.path())
        && matches!(note.content_type(), ContentType::In | ContentType::Out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Modified, NotePath};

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
    const IN: &str = "---\ntype: in\n---\n# Lire\n";
    const OUT: &str = "---\ntype: out\n---\n# Écrire\n";

    #[test]
    fn an_empty_folder_holds_only_what_is_reserved_to_it() {
        let folder = Folder::parse("x").unwrap();
        assert!(holds_only(&folder, &[note("y/a.md", "# A")], |_| false));
        assert!(!holds_only(&folder, &[note("x/z/a.md", "# A")], |_| false));
        assert!(holds_only(&folder, &[note("x/z/a.md", "# A")], |_| true));
    }

    #[test]
    fn a_folder_of_items_is_hidden_with_its_subfolders() {
        let notes = [note("inbox/a.md", ITEM), note("x/c.md", "# C")];
        assert_eq!(
            shown_folders(folders(&["inbox", "inbox/vide", "x"]), &notes),
            folders(&["x"])
        );
        assert_eq!(
            shown_folders(folders(&["Inbox", "x"]), &[]),
            folders(&["x"])
        );
    }

    #[test]
    fn an_ordinary_note_or_an_item_stored_deeper_makes_the_inbox_visible_again() {
        let ordinary = [note("inbox/a.md", ITEM), note("inbox/notes.md", "# Notes")];
        assert_eq!(
            shown_folders(folders(&["inbox", "x"]), &ordinary),
            folders(&["inbox", "x"])
        );
        let deeper = [note("inbox/a.md", ITEM), note("inbox/vieux/b.md", ITEM)];
        assert_eq!(
            shown_folders(folders(&["inbox", "inbox/vieux"]), &deeper),
            folders(&["inbox", "inbox/vieux"])
        );
        let in_inbox = [note("inbox/a.md", IN)];
        assert_eq!(
            shown_folders(folders(&["inbox"]), &in_inbox),
            folders(&["inbox"])
        );
    }

    #[test]
    fn a_folder_of_ins_and_outs_is_hidden_with_its_subfolders_even_empty() {
        let notes = [
            note("in-out/a.md", IN),
            note("in-out/b.md", OUT),
            note("x/c.md", "# C"),
        ];
        assert_eq!(
            shown_folders(folders(&["in-out", "in-out/vide", "x"]), &notes),
            folders(&["x"])
        );
        assert_eq!(
            shown_folders(folders(&["in-out", "x"]), &[]),
            folders(&["x"])
        );
    }

    #[test]
    fn an_ordinary_note_an_in_stored_deeper_or_an_item_makes_the_in_out_visible_again() {
        let ordinary = [note("in-out/a.md", IN), note("in-out/notes.md", "# Notes")];
        assert_eq!(
            shown_folders(folders(&["in-out", "x"]), &ordinary),
            folders(&["in-out", "x"])
        );
        let deeper = [note("in-out/a.md", IN), note("in-out/vieux/b.md", IN)];
        assert_eq!(
            shown_folders(folders(&["in-out", "in-out/vieux"]), &deeper),
            folders(&["in-out", "in-out/vieux"])
        );
        let item = [note("in-out/a.md", ITEM)];
        assert_eq!(
            shown_folders(folders(&["in-out"]), &item),
            folders(&["in-out"])
        );
    }

    #[test]
    fn a_folder_named_inbox_or_in_out_elsewhere_stays() {
        let notes = [note("a/inbox/x.md", ITEM), note("a/in-out/y.md", IN)];
        assert_eq!(
            shown_folders(folders(&["a", "a/inbox", "a/in-out"]), &notes),
            folders(&["a", "a/inbox", "a/in-out"])
        );
    }

    #[test]
    fn the_folder_of_the_fiches_of_a_crm_is_hidden_beside_the_inbox() {
        let notes = [
            note("c.md", "---\ntype: crm\n---\n# C\n"),
            note("c/actions/a.md", "---\ntype: crm-action\n---\n# A\n"),
            note("inbox/a.md", ITEM),
        ];
        assert_eq!(
            shown_folders(folders(&["c", "c/actions", "inbox", "x"]), &notes),
            folders(&["x"])
        );
    }
}
