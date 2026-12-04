//! Les dossiers et les notes d'un faux stockage en mémoire : parents, noms pris, déplacements.

use std::collections::{BTreeMap, BTreeSet};

use domain::{Folder, Modified, NotePath};

pub(super) fn add_with_parents(folders: &mut BTreeSet<Folder>, folder: &Folder) {
    let mut current = folder.clone();
    while let Some(parent) = current.parent() {
        folders.insert(current);
        current = parent;
    }
}

pub(super) type Notes = BTreeMap<NotePath, (String, Modified)>;

/// Une autre note que `except` porte ce nom, casse et forme Unicode ignorées : sur le disque du
/// Mac, c'est le même fichier.
pub(super) fn same_file_taken(notes: &Notes, path: &NotePath, except: &NotePath) -> bool {
    notes.keys().any(|other| {
        other != except && other.folder() == path.folder() && other.name().same_file_as(path.name())
    })
}

/// Déplace d'un ensemble à l'autre les dossiers et les notes qui sont dans `from`, vers `to`.
pub(super) fn transfer(
    (from_folders, from_notes): (&mut BTreeSet<Folder>, &mut Notes),
    (to_folders, to_notes): (&mut BTreeSet<Folder>, &mut Notes),
    from: &Folder,
    to: &Folder,
) {
    add_with_parents(to_folders, to);
    let moved: Vec<Folder> = from_folders
        .iter()
        .filter(|f| f.is_within(from))
        .cloned()
        .collect();
    for folder in moved {
        from_folders.remove(&folder);
        to_folders.insert(folder.moved(from, to));
    }
    let notes: Vec<NotePath> = from_notes
        .keys()
        .filter(|n| n.folder().is_within(from))
        .cloned()
        .collect();
    for note in notes {
        if let Some(value) = from_notes.remove(&note) {
            let path = NotePath::new(note.folder().moved(from, to), note.name().clone());
            to_notes.insert(path, value);
        }
    }
}
