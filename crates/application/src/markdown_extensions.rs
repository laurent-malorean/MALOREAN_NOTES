//! Les fichiers Markdown trouvés avec une extension qui n'est pas `.md` en minuscules (`Clients.MD`,
//! `Ma note.Md`) sont renommés en `.md` : l'application n'écrit que `.md` (fiche 0174). Seule
//! l'extension change. La normalisation passe par le renommage du stockage, donc par ses verrous,
//! son atomicité et le suivi des pièces jointes (leur dossier porte le nom sans extension : il ne
//! bouge pas), de l'historique et des favoris.
//!
//! Elle ne refuse rien et n'arrête rien : un conflit (le même nom en `.md` existe déjà, volume qui
//! distingue la casse) laisse les deux fichiers tels quels, un échec laisse le fichier tel quel, et
//! chacun est dit une fois au journal technique, sans nom ni chemin. La reconnaissance du dossier
//! des fiches d'un CRM tient dans tous les cas (le domaine compare l'extension sans la casse).

use std::collections::HashMap;

use domain::NotePath;

use crate::{NoteStamp, NoteStore, StoreError};

/// Remet en `.md` l'extension de chaque note de `on_disk` qui l'a écrite autrement. Rend vrai si un
/// fichier a changé de nom (le relevé des notes est alors à refaire). Aucune écriture quand tous les
/// noms sont déjà canoniques.
pub(crate) fn normalize(store: &dyn NoteStore, on_disk: &HashMap<NotePath, NoteStamp>) -> bool {
    let (mut renamed, mut conflicts, mut failed) = (0_usize, 0_usize, 0_usize);
    let mut to_normalize: Vec<(&NotePath, NotePath)> = on_disk
        .keys()
        .filter_map(|path| {
            let canonical = path.name().canonical_markdown()?;
            Some((path, path.renamed(canonical)))
        })
        .collect();
    to_normalize.sort();
    for (from, to) in to_normalize {
        if on_disk.contains_key(&to) {
            conflicts += 1;
            continue;
        }
        match store.move_note(from, &to) {
            Ok(()) => renamed += 1,
            Err(StoreError::AlreadyExists(_)) => conflicts += 1,
            Err(_) => failed += 1,
        }
    }
    if renamed > 0 {
        tracing::info!(
            operation = "normalize-extension",
            result = "renamed",
            "des fichiers Markdown trouvés avec une extension en majuscules ont pris l'extension .md"
        );
    }
    if conflicts > 0 {
        tracing::warn!(
            operation = "normalize-extension",
            result = "conflict",
            "un fichier Markdown à extension en majuscules a un jumeau en .md : aucun des deux n'est touché"
        );
    }
    if failed > 0 {
        tracing::warn!(
            operation = "normalize-extension",
            result = "failed",
            "un fichier Markdown à extension en majuscules n'a pas pu être renommé en .md : laissé tel quel"
        );
    }
    renamed > 0
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use domain::Folder;

    use super::*;
    use crate::indexed_store::{notes_on_disk, refresh};
    use crate::testing::{InMemoryNoteStore, recorded_events};
    use crate::{MemoryIndex, NoteIndex};

    fn path(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn names(store: &InMemoryNoteStore) -> Vec<String> {
        let mut all: Vec<String> = std::iter::once(Folder::root())
            .chain(store.folders().unwrap())
            .flat_map(|folder| store.list(&folder).unwrap())
            .map(|note| note.path.to_path())
            .collect();
        all.sort();
        all
    }

    fn indexed_paths(index: &MemoryIndex) -> Vec<String> {
        let mut all: Vec<String> = index
            .all_notes()
            .unwrap()
            .iter()
            .map(|note| note.path().to_path())
            .collect();
        all.sort();
        all
    }

    fn run(
        store: &Arc<InMemoryNoteStore>,
        index: &MemoryIndex,
    ) -> Vec<crate::testing::RecordedEvent> {
        recorded_events(|| refresh(&**store, index).unwrap())
    }

    #[test]
    fn a_note_found_with_capitals_in_its_extension_takes_md_and_the_index_follows() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[
            ("Ma note.Md", "# Ma note\ntexte"),
            ("Travail/Plan.MD", "# Plan"),
            ("autre.md", "# Autre"),
        ]));
        let index = MemoryIndex::default();
        let events = run(&store, &index);
        assert_eq!(names(&store), ["Ma note.md", "Travail/Plan.md", "autre.md"]);
        assert_eq!(
            store.read(&path("Ma note.md")).unwrap().content,
            "# Ma note\ntexte"
        );
        assert_eq!(
            indexed_paths(&index),
            ["Ma note.md", "Travail/Plan.md", "autre.md"]
        );
        let renamed: Vec<_> = events
            .iter()
            .filter(|event| event.fields.get("result").map(String::as_str) == Some("renamed"))
            .collect();
        assert_eq!(renamed.len(), 1, "{events:?}");
        assert_eq!(renamed[0].level, tracing::Level::INFO);
        assert_eq!(
            renamed[0].fields.get("operation").map(String::as_str),
            Some("normalize-extension")
        );
    }

    #[test]
    fn a_second_pass_writes_nothing_and_says_nothing() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("A.MD", "# A")]));
        let index = MemoryIndex::default();
        run(&store, &index);
        // Plus aucun nom à remettre : même un renommage qui échouerait ne serait pas tenté.
        store.fail_moves_of(&path("A.md"), StoreError::Unavailable("non".to_owned()));
        let events = run(&store, &index);
        assert!(events.is_empty(), "{events:?}");
        assert_eq!(names(&store), ["A.md"]);
    }

    #[test]
    fn names_already_in_md_are_never_renamed() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[
            ("a.md", "# A"),
            ("B.md", "# B"),
        ]));
        store.fail_moves_of(&path("a.md"), StoreError::Unavailable("non".to_owned()));
        store.fail_moves_of(&path("B.md"), StoreError::Unavailable("non".to_owned()));
        let on_disk = notes_on_disk(&*store).unwrap();
        let events = recorded_events(|| assert!(!normalize(&*store, &on_disk)));
        assert!(events.is_empty(), "{events:?}");
    }

    #[test]
    fn a_canvas_is_not_a_markdown_file_and_keeps_its_extension() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("carte.CANVAS", "{}")]));
        let index = MemoryIndex::default();
        let events = run(&store, &index);
        assert!(events.is_empty(), "{events:?}");
        assert_eq!(names(&store), ["carte.CANVAS"]);
    }

    #[test]
    fn two_distinct_files_are_both_left_alone_and_the_conflict_is_logged_without_a_name() {
        // Le faux ignore la casse comme le Mac : le jumeau n'existe que dans le relevé, tel qu'un
        // volume qui distingue la casse le donnerait (le vrai disque est joué par les adaptateurs).
        let store = Arc::new(InMemoryNoteStore::with_notes(&[(
            "Secret client.MD",
            "# Un",
        )]));
        let mut on_disk = notes_on_disk(&*store).unwrap();
        let twin = path("Secret client.md");
        on_disk.insert(
            twin.clone(),
            NoteStamp {
                path: twin,
                modified: domain::Modified(1),
                size: 6,
            },
        );
        let events = recorded_events(|| assert!(!normalize(&*store, &on_disk)));
        assert_eq!(names(&store), ["Secret client.MD"]);
        assert_eq!(
            store.read(&path("Secret client.MD")).unwrap().content,
            "# Un"
        );
        let conflicts: Vec<_> = events
            .iter()
            .filter(|event| event.fields.get("result").map(String::as_str) == Some("conflict"))
            .collect();
        assert_eq!(conflicts.len(), 1, "{events:?}");
        assert_eq!(conflicts[0].level, tracing::Level::WARN);
        assert_eq!(events.len(), 1, "{events:?}");
        assert!(
            !format!("{events:?}").contains("Secret"),
            "aucun nom dans le journal : {events:?}"
        );
    }

    #[test]
    fn a_name_refused_by_the_store_as_taken_is_a_conflict_too() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("A.MD", "# A")]));
        store.fail_moves_of(&path("A.MD"), StoreError::AlreadyExists(path("A.md")));
        let on_disk = notes_on_disk(&*store).unwrap();
        let events = recorded_events(|| assert!(!normalize(&*store, &on_disk)));
        assert_eq!(events.len(), 1, "{events:?}");
        assert_eq!(
            events[0].fields.get("result").map(String::as_str),
            Some("conflict")
        );
        assert_eq!(names(&store), ["A.MD"]);
    }

    #[test]
    fn a_failed_rename_leaves_the_file_as_it_is_and_the_pass_still_succeeds() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[
            ("Clients.MD", "# Clients"),
            ("B.MD", "# B"),
        ]));
        store.fail_moves_of(
            &path("Clients.MD"),
            StoreError::Unavailable("lecture seule".to_owned()),
        );
        let index = MemoryIndex::default();
        let events = run(&store, &index);
        assert_eq!(names(&store), ["B.md", "Clients.MD"]);
        assert_eq!(indexed_paths(&index), ["B.md", "Clients.MD"]);
        let failed: Vec<_> = events
            .iter()
            .filter(|event| event.fields.get("result").map(String::as_str) == Some("failed"))
            .collect();
        assert_eq!(failed.len(), 1, "{events:?}");
        assert_eq!(failed[0].level, tracing::Level::WARN);
        assert!(!format!("{events:?}").contains("Clients"), "{events:?}");
    }

    #[test]
    fn a_rename_that_changed_the_index_before_is_followed_when_the_note_is_updated_later() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("A.MD", "# A")]));
        let index = MemoryIndex::default();
        run(&store, &index);
        store.write(&path("A.md"), "# A\nplus").unwrap();
        run(&store, &index);
        assert_eq!(index.content(&path("A.md")).unwrap().unwrap(), "# A\nplus");
        assert_eq!(index.content(&path("A.MD")).unwrap(), None);
    }
}
