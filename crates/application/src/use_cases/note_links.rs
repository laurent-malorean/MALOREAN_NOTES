//! Les liens entrants d'un contenu : les notes qui pointent vers lui par un `[[lien]]`.

use std::collections::{HashMap, HashSet};

use domain::links::LinkIndex;
use domain::{ContentType, Modified, NotePath};

use super::ListAllNotes;
use crate::{AppError, NoteIndex, NoteStore, StoreError};

/// Une note dont un lien désigne la note ouverte.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LinkingNote {
    /// Le dossier et le nom de fichier de la note.
    pub path: NotePath,
    /// Le titre affiché.
    pub title: String,
    /// La date de dernière modification.
    pub modified: Modified,
    /// Son type de contenu : le CRM et ses fiches se distinguent d'une note.
    pub content_type: ContentType,
    /// Pour une fiche d'un CRM, le chemin de son CRM.
    pub container: Option<NotePath>,
}

/// Les liens entrants des notes de l'espace de travail.
///
/// L'index garde les liens que chaque note écrit (fiche 0159) : une demande lit ceux qui peuvent
/// désigner la note, sans relire aucune note, puis les résout comme le fait l'écran. Un lien
/// désigne une note par son titre : la liste des liens entrants se refait donc à la demande, car
/// elle change aussi quand une autre note change de titre.
#[derive(Debug)]
pub struct NoteLinks<'a> {
    store: &'a dyn NoteStore,
    index: &'a dyn NoteIndex,
}

impl<'a> NoteLinks<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert et son index.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, index: &'a dyn NoteIndex) -> Self {
        Self { store, index }
    }

    /// Les liens entrants de la note `path` : les autres notes dont un lien la désigne (par son
    /// titre, ou son nom de fichier pour un canvas), la plus récente en premier. Un lien ambigu ne
    /// désigne aucune note ; une action du CRM n'a de liens que par ses notes liées, sa
    /// description et ses commentaires (spécification du CRM, § 12).
    ///
    /// # Errors
    ///
    /// [`AppError::NoteNotFound`] si la note n'existe pas (son dossier non plus, peut-être),
    /// [`AppError::StorageUnavailable`] si l'espace de travail ou l'index ne peut pas être lu. Le
    /// texte de la note n'est pas lu : une note illisible (pas en UTF-8) a ses liens entrants.
    pub fn backlinks(&self, path: &NotePath) -> Result<Vec<LinkingNote>, AppError> {
        let exists = match self.store.names(path.folder()) {
            Err(StoreError::FolderNotFound(_)) => false,
            names => names?.contains(path.name()),
        };
        if !exists {
            return Err(AppError::NoteNotFound(path.clone()));
        }
        let notes = ListAllNotes::new(self.index).execute()?;
        let links = LinkIndex::new(
            notes
                .iter()
                .map(|note| (note.path().clone(), note.title().to_owned())),
        )
        .with_notebooks(
            notes
                .iter()
                .filter(|note| note.content_type() == ContentType::ResearchNotebook)
                .map(|note| note.path().clone()),
        );
        let Some(key) = links.key_of(path) else {
            return Ok(Vec::new());
        };
        // Une même cible, écrite par plusieurs notes, ne se résout qu'une fois.
        let mut designates: HashMap<String, bool> = HashMap::new();
        let mut linking: HashSet<NotePath> = HashSet::new();
        for (source, target) in self.index.links_by_key(&key)? {
            let designated = *designates
                .entry(target)
                .or_insert_with_key(|target| links.resolve(target).designated() == Some(path));
            if designated && source != *path {
                linking.insert(source);
            }
        }
        Ok(notes
            .into_iter()
            .filter(|note| linking.contains(note.path()))
            .map(|note| LinkingNote {
                title: note.title().to_owned(),
                content_type: note.content_type(),
                container: note.container().cloned(),
                modified: note.modified(),
                path: note.path().clone(),
            })
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{InMemoryNoteStore, indexed};

    fn path(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn backlinks(store: &InMemoryNoteStore, note: &str) -> Vec<String> {
        NoteLinks::new(store, &indexed(store))
            .backlinks(&path(note))
            .unwrap()
            .into_iter()
            .map(|n| format!("{} | {}", n.path.to_path(), n.title))
            .collect()
    }

    #[test]
    fn a_link_in_a_node_links_the_map() {
        let store = InMemoryNoteStore::with_notes(&[
            (
                "Idees/carte.md",
                "---\ntype: carte-mentale\n---\n# Ma carte\n\n- Idée\n  > voir [[Courses]]\n- [[Autre]]\n",
            ),
            ("courses.md", "# Courses"),
            ("autre.md", "# Autre\nrenvoie à [[Ma carte]]"),
        ]);
        assert_eq!(
            backlinks(&store, "courses.md"),
            ["Idees/carte.md | Ma carte"]
        );
        assert_eq!(backlinks(&store, "autre.md"), ["Idees/carte.md | Ma carte"]);
        assert_eq!(backlinks(&store, "Idees/carte.md"), ["autre.md | Autre"]);
    }

    #[test]
    fn an_action_links_the_notes_it_lists_or_quotes_but_not_the_files_it_refers_to() {
        let store = InMemoryNoteStore::with_notes(&[
            (
                "c/actions/2026-11-24-devis.md",
                "---\ntype: crm-action\npersonnes: ['[[jean-dupont]] · [[acme]]']\nprojet: '[[refonte]]'\nnotes: ['[[Cahier des charges]]']\n---\n# Devis\n\nVoir [[Plan]].\n\n#### Commentaires\n- 2026-11-24 10:32 · Vu [[Compte rendu]].\n",
            ),
            ("cahier.md", "# Cahier des charges"),
            ("plan.md", "# Plan"),
            ("cr.md", "# Compte rendu"),
            ("acme.md", "# Acme"),
            ("refonte.md", "# Refonte"),
            ("jean.md", "# Jean-Dupont"),
        ]);
        for linked in ["cahier.md", "plan.md", "cr.md"] {
            assert_eq!(
                backlinks(&store, linked),
                ["c/actions/2026-11-24-devis.md | Devis"],
                "{linked}"
            );
        }
        for referred in ["acme.md", "refonte.md", "jean.md"] {
            assert!(backlinks(&store, referred).is_empty(), "{referred}");
        }
    }

    #[test]
    fn a_linking_note_says_its_type_and_the_crm_of_a_card() {
        let store = InMemoryNoteStore::with_notes(&[
            ("cahier.md", "# Cahier des charges"),
            (
                "c/actions/devis.md",
                "---\ntype: crm-action\nnotes: ['[[Cahier des charges]]']\n---\n# Devis",
            ),
            ("autre.md", "# Autre\n[[Cahier des charges]]"),
        ]);
        let linking = NoteLinks::new(&store, &indexed(&store))
            .backlinks(&path("cahier.md"))
            .unwrap();
        let described: Vec<_> = linking
            .iter()
            .map(|note| {
                (
                    note.path.to_path(),
                    note.content_type,
                    note.container.as_ref().map(NotePath::to_path),
                )
            })
            .collect();
        assert_eq!(described.len(), 2);
        assert!(described.contains(&("autre.md".to_owned(), ContentType::Note, None)));
        assert!(described.contains(&(
            "c/actions/devis.md".to_owned(),
            ContentType::CrmAction,
            Some("c.md".to_owned())
        )));
    }

    #[test]
    fn backlinks_are_the_other_notes_linking_to_the_title_most_recent_first() {
        let store = InMemoryNoteStore::with_notes(&[
            ("courses.md", "# Courses\n[[Courses]] elle-même"),
            ("a.md", "# Lundi\nacheter, voir [[courses]]"),
            ("Travail/b.md", "# Réunion\nrien à voir avec Courses"),
            ("Travail/c.md", "# Mardi\n[[Courses|la liste]]"),
        ]);
        assert_eq!(
            backlinks(&store, "courses.md"),
            ["Travail/c.md | Mardi", "a.md | Lundi"]
        );
    }

    #[test]
    fn backlinks_of_a_missing_note_are_refused() {
        let store = InMemoryNoteStore::with_notes(&[]);
        assert!(matches!(
            NoteLinks::new(&store, &indexed(&store)).backlinks(&path("absente.md")),
            Err(AppError::NoteNotFound(_))
        ));
    }

    #[test]
    fn backlinks_of_a_note_in_a_missing_folder_are_refused_as_a_missing_note() {
        let store = InMemoryNoteStore::with_notes(&[]);
        assert!(matches!(
            NoteLinks::new(&store, &indexed(&store)).backlinks(&path("Parti/absente.md")),
            Err(AppError::NoteNotFound(_))
        ));
    }

    #[test]
    fn backlinks_of_a_note_whose_text_does_not_read_are_still_given() {
        // Une note devenue illisible (pas un texte UTF-8) reste listée : ses liens entrants aussi.
        let store = InMemoryNoteStore::with_notes(&[
            ("courses.md", "# Courses"),
            ("a.md", "# Lundi\n[[Courses]]"),
        ]);
        let index = indexed(&store);
        store.fail_reads_of(&path("courses.md"));
        let notes = NoteLinks::new(&store, &index)
            .backlinks(&path("courses.md"))
            .unwrap();
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].path, path("a.md"));
    }

    #[test]
    fn an_ambiguous_link_points_to_none_of_the_notes_it_could_mean() {
        let store = InMemoryNoteStore::with_notes(&[
            ("a.md", "# Courses"),
            ("Vieux/b.md", "# Courses"),
            ("c.md", "# Lundi\n[[Courses]]"),
            ("d.md", "# Mardi\n[[Vieux/Courses]]"),
        ]);
        assert!(backlinks(&store, "a.md").is_empty());
        assert_eq!(backlinks(&store, "Vieux/b.md"), ["d.md | Mardi"]);
    }

    #[test]
    fn a_canvas_is_linked_by_its_file_name() {
        let store = InMemoryNoteStore::with_notes(&[
            ("Plan du projet.canvas", "{}"),
            ("plan.md", "# Plan du projet"),
            (
                "a.md",
                "# Lundi\n[[Plan du projet.canvas]] et [[Plan du projet]]",
            ),
        ]);
        assert_eq!(backlinks(&store, "Plan du projet.canvas"), ["a.md | Lundi"]);
        assert_eq!(backlinks(&store, "plan.md"), ["a.md | Lundi"]);
    }

    #[test]
    fn a_link_to_an_entry_counts_as_a_link_to_the_notebook() {
        let store = InMemoryNoteStore::with_notes(&[
            (
                "Labo/levures.md",
                "---\ntype: cahier-de-recherche\n---\n# Levures\n",
            ),
            ("a.md", "# Lundi\nvoir [[Levures#0007]]"),
            ("b.md", "# Mardi\nvoir [[Levures#0000|zéro]]"),
            ("c.md", "# Mercredi\nvoir [[Levures#abc]]"),
            ("courses.md", "# Courses"),
            ("d.md", "# Jeudi\nvoir [[Courses#0007]]"),
        ]);
        assert_eq!(
            backlinks(&store, "Labo/levures.md"),
            ["b.md | Mardi", "a.md | Lundi"]
        );
        assert!(backlinks(&store, "courses.md").is_empty());
    }
}

#[cfg(test)]
#[path = "note_links_follow_tests.rs"]
mod follow_tests;
