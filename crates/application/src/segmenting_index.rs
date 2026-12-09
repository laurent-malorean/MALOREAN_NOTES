//! L'index de mots qui tient l'index de sens à jour : tout chemin qui change l'un change l'autre
//! (écriture, enregistrement, création, déplacement, corbeille, restauration, relevés à
//! l'ouverture, changements venus de la surveillance, « Reconstruire l'index »). Seuls les
//! segments suivent : le calcul des vecteurs, lui, se fait à part (`ComputeMeaning`).

use std::sync::Arc;

use domain::crm::{CrmKind, fiche_segments};
use domain::mind_map::{is_mind_map, segments as node_segments};
use domain::segments::{Segment, annotated_segments, segments};
use domain::title::displayed_title_of_note;
use domain::{ContentType, Folder, Modified, NotePath, NoteSummary};

use crate::{IndexedNote, MeaningIndex, MeaningIndexError, NoteIndex, NoteStamp, StoreError};
use domain::search::SearchQuery;

/// Les segments de la note `note` de contenu `content` : son titre affiché sert de titre de
/// note. Une note ordinaire est segmentée sur son texte sans annotations, puis un segment par texte
/// d'annotation (`doc/specs/annotations.md`). Un cahier de recherche est segmenté comme une note
/// écrite telle quelle (ses entrées n'ont pas de segments) ;
/// une carte mentale donne un segment par nœud (fiche 0050) ; un canvas est segmenté sur les
/// textes qu'il montre (fiche 0052) ; une fiche du CRM donne un segment, sous le titre de son CRM
/// que `words` connaît (fiche 0058).
///
/// # Errors
///
/// [`StoreError::Unavailable`] si `words` ne répond pas.
pub fn note_segments(
    words: &dyn NoteIndex,
    note: &NotePath,
    content: &str,
) -> Result<Vec<Segment>, StoreError> {
    let title = displayed_title_of_note(content, note.name());
    if note.name().is_canvas() {
        return Ok(segments(&title, &domain::canvas::searchable_text(content)));
    }
    if is_mind_map(content) {
        return Ok(node_segments(&title, content));
    }
    if CrmKind::of(content).is_some() {
        let summary = NoteSummary::new(note.clone(), content, Modified(0));
        let crm_title = match summary.container() {
            Some(crm) => words
                .content(crm)?
                .map(|text| displayed_title_of_note(&text, crm.name())),
            None => None,
        };
        if let Some(found) = fiche_segments(&summary, crm_title.as_deref(), content) {
            return Ok(found);
        }
    }
    if ContentType::of(content).is_annotable() {
        return Ok(annotated_segments(&title, content));
    }
    Ok(segments(&title, content))
}

fn unavailable(error: &MeaningIndexError) -> StoreError {
    StoreError::Unavailable(error.to_string())
}

/// L'index de mots `words`, dont chaque changement range aussi les segments dans `meaning`.
#[derive(Debug, Clone)]
pub struct SegmentingIndex {
    words: Arc<dyn NoteIndex>,
    meaning: Arc<dyn MeaningIndex>,
}

impl SegmentingIndex {
    /// L'index de mots `words`, suivi par l'index de sens `meaning`.
    #[must_use]
    pub fn new(words: Arc<dyn NoteIndex>, meaning: Arc<dyn MeaningIndex>) -> Self {
        Self { words, meaning }
    }
}

impl NoteIndex for SegmentingIndex {
    fn stamps(&self) -> Result<Vec<NoteStamp>, StoreError> {
        self.words.stamps()
    }

    fn put(&self, notes: &[IndexedNote]) -> Result<(), StoreError> {
        self.words.put(notes)?;
        for note in notes {
            let path = &note.stamp.path;
            let segments = note_segments(&*self.words, path, &note.content)?;
            self.meaning
                .replace_segments(path, &segments)
                .map_err(|e| unavailable(&e))?;
        }
        Ok(())
    }

    fn remove(&self, notes: &[NotePath]) -> Result<(), StoreError> {
        self.words.remove(notes)?;
        for note in notes {
            self.meaning
                .remove_note(note)
                .map_err(|e| unavailable(&e))?;
        }
        Ok(())
    }

    fn clear(&self) -> Result<(), StoreError> {
        self.words.clear()?;
        self.meaning.clear().map_err(|e| unavailable(&e))
    }

    fn content(&self, note: &NotePath) -> Result<Option<String>, StoreError> {
        self.words.content(note)
    }

    fn notes_in(&self, folder: &Folder) -> Result<Vec<NoteSummary>, StoreError> {
        self.words.notes_in(folder)
    }

    fn all_notes(&self) -> Result<Vec<NoteSummary>, StoreError> {
        self.words.all_notes()
    }

    fn tagged(&self, tag: &str) -> Result<Vec<NoteSummary>, StoreError> {
        self.words.tagged(tag)
    }

    fn links_by_key(&self, key: &str) -> Result<Vec<(NotePath, String)>, StoreError> {
        self.words.links_by_key(key)
    }

    fn search(
        &self,
        query: &SearchQuery,
        types: &[ContentType],
    ) -> Result<Vec<(NoteSummary, String)>, StoreError> {
        self.words.search(query, types)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::InMemoryNoteStore;
    use crate::use_cases::{RebuildIndex, RefreshIndex};
    use crate::{IndexedStore, MemoryIndex, MemoryMeaningIndex, NoteStore};
    use domain::segments::{SegmentKind, annotated_segments};
    use domain::{FileName, MeaningModel, MeaningVector};

    use crate::{PendingSegment, SegmentId};

    fn path(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn folder(text: &str) -> Folder {
        Folder::parse(text).unwrap()
    }

    struct Workspace {
        files: Arc<InMemoryNoteStore>,
        words: Arc<MemoryIndex>,
        meaning: Arc<MemoryMeaningIndex>,
        index: Arc<SegmentingIndex>,
        store: IndexedStore,
    }

    fn workspace(notes: &[(&str, &str)]) -> Workspace {
        let files = Arc::new(InMemoryNoteStore::with_notes(notes));
        let words = Arc::new(MemoryIndex::default());
        let meaning = Arc::new(MemoryMeaningIndex::default());
        let index = Arc::new(SegmentingIndex::new(words.clone(), meaning.clone()));
        RefreshIndex::new(&*files, &*index).execute().unwrap();
        let store = IndexedStore::new(files.clone(), index.clone());
        Workspace {
            files,
            words,
            meaning,
            index,
            store,
        }
    }

    impl Workspace {
        /// L'index de sens a, pour chaque note de l'index de mots, exactement ses segments, et
        /// rien d'autre.
        fn assert_in_step(&self) {
            let mut known = Vec::new();
            for summary in self.words.all_notes().unwrap() {
                let content = self.words.content(summary.path()).unwrap().unwrap();
                let expected = note_segments(&*self.words, summary.path(), &content).unwrap();
                assert_eq!(
                    self.meaning.segments_of(summary.path()),
                    expected,
                    "{}",
                    summary.path().to_path()
                );
                if !expected.is_empty() {
                    known.push(summary.path().clone());
                }
            }
            known.sort();
            assert_eq!(self.meaning.notes(), known);
        }
    }

    #[test]
    fn the_title_of_a_note_for_its_segments_is_its_displayed_title() {
        let words = MemoryIndex::default();
        let titled = note_segments(&words, &path("a.md"), "# Mon titre\n\ntexte").unwrap();
        assert_eq!(titled[0].heading(), "Mon titre");
        let untitled = note_segments(&words, &path("tarte-aux-pommes.md"), "texte").unwrap();
        assert_eq!(untitled[0].heading(), "tarte-aux-pommes");
        let new = note_segments(&words, &path("sans-titre.md"), "texte").unwrap();
        assert_eq!(new[0].heading(), "Sans titre");
    }

    const ANNOTATED: &str = "# A\n\nle ==devis==[^a-7k2q] refusé\n\n[^a-7k2q]: Vérifier le délai\n";

    fn kinds(found: &[Segment]) -> Vec<(String, SegmentKind)> {
        found
            .iter()
            .map(|s| (s.text().to_owned(), s.kind()))
            .collect()
    }

    #[test]
    fn an_ordinary_note_is_segmented_without_its_annotations_then_by_their_texts() {
        let words = MemoryIndex::default();
        let found = note_segments(&words, &path("a.md"), ANNOTATED).unwrap();
        assert_eq!(found, annotated_segments("A", ANNOTATED));
        assert_eq!(
            kinds(&found),
            [
                ("le devis refusé".to_owned(), SegmentKind::Text),
                ("Vérifier le délai".to_owned(), SegmentKind::Annotation),
            ]
        );
    }

    #[test]
    fn a_content_that_is_not_annotable_is_segmented_as_written() {
        let words = MemoryIndex::default();
        let notebook = format!("---\ntype: cahier-de-recherche\n---\n{ANNOTATED}");
        let found = note_segments(&words, &path("c.md"), &notebook).unwrap();
        assert_eq!(found, segments("A", &notebook));
        assert!(found.iter().all(|s| s.kind() == SegmentKind::Text));
    }

    #[test]
    fn changing_or_removing_an_annotation_changes_its_segment() {
        let workspace = workspace(&[("a.md", ANNOTATED)]);
        let annotations = |workspace: &Workspace| -> Vec<String> {
            workspace
                .meaning
                .segments_of(&path("a.md"))
                .iter()
                .filter(|s| s.kind() == SegmentKind::Annotation)
                .map(|s| s.text().to_owned())
                .collect()
        };
        assert_eq!(annotations(&workspace), ["Vérifier le délai"]);
        let changed = ANNOTATED.replace("délai", "budget");
        workspace.store.write(&path("a.md"), &changed).unwrap();
        assert_eq!(annotations(&workspace), ["Vérifier le budget"]);
        workspace
            .store
            .write(&path("a.md"), "# A\n\nle devis refusé\n")
            .unwrap();
        assert!(annotations(&workspace).is_empty());
        workspace.assert_in_step();
    }

    #[test]
    fn the_segmenting_index_gives_the_links_of_the_words_index() {
        crate::testing::index_links_contract::index_links_contract(|| {
            SegmentingIndex::new(
                Arc::new(MemoryIndex::default()),
                Arc::new(MemoryMeaningIndex::default()),
            )
        });
    }

    #[test]
    fn opening_a_workspace_segments_every_note() {
        let workspace = workspace(&[
            ("a.md", "# A\n\n## Un\n\ntexte"),
            ("T/b.md", "# B\n\ntexte"),
            ("T/U/c.md", "pas de titre"),
        ]);
        workspace.assert_in_step();
        assert_eq!(workspace.meaning.notes().len(), 3);
    }

    #[test]
    fn writing_a_note_updates_its_segments() {
        let workspace = workspace(&[("a.md", "# A\n\ntexte")]);
        workspace.store.write(&path("b.md"), "# B\n\nneuf").unwrap();
        workspace.assert_in_step();
        workspace
            .store
            .write(&path("a.md"), "# Alpha\n\n## Deux\n\nautre")
            .unwrap();
        workspace.assert_in_step();
        workspace
            .store
            .write_keeping_date(&path("a.md"), "# Alpha\n\n## Trois\n\nencore")
            .unwrap();
        workspace.assert_in_step();
        assert_eq!(
            workspace.meaning.segments_of(&path("a.md"))[0].heading(),
            "Alpha > Trois"
        );
    }

    #[test]
    fn an_unchanged_segment_keeps_its_vector_when_the_note_is_written() {
        let workspace = workspace(&[("a.md", "# A\n\n## Un\n\ntexte")]);
        let waiting = workspace
            .meaning
            .without_vector(MeaningModel::Small, 10)
            .unwrap();
        let mut values = vec![0.0; MeaningModel::Small.dimensions()];
        values[0] = 1.0;
        let vector = MeaningVector::new(values).unwrap();
        let given: Vec<(SegmentId, MeaningVector)> = waiting
            .iter()
            .map(|PendingSegment { id, .. }| (*id, vector.clone()))
            .collect();
        workspace
            .meaning
            .put_vectors(MeaningModel::Small, &given)
            .unwrap();
        workspace
            .store
            .write(&path("a.md"), "# A\n\n## Un\n\ntexte")
            .unwrap();
        assert!(
            workspace
                .meaning
                .without_vector(MeaningModel::Small, 10)
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn moved_and_renamed_notes_and_folders_keep_their_segments() {
        let workspace = workspace(&[
            ("a.md", "# A\n\nun"),
            ("T/b.md", "# B\n\ndeux"),
            ("T/U/c.md", "# C\n\ntrois"),
        ]);
        workspace
            .store
            .move_note(&path("a.md"), &path("T/a.md"))
            .unwrap();
        workspace.assert_in_step();
        workspace
            .store
            .rename(&path("T/b.md"), &FileName::parse("d.md").unwrap())
            .unwrap();
        workspace.assert_in_step();
        workspace
            .store
            .move_folder(&folder("T"), &folder("P"))
            .unwrap();
        workspace.assert_in_step();
        assert_eq!(
            workspace.meaning.notes(),
            [path("P/a.md"), path("P/d.md"), path("P/U/c.md")]
        );
    }

    #[test]
    fn trashed_and_restored_notes_and_folders_keep_their_segments() {
        let workspace = workspace(&[
            ("a.md", "# A\n\nun"),
            ("T/b.md", "# B\n\ndeux"),
            ("c.md", "# C\n\ntrois"),
        ]);
        workspace
            .store
            .trash_note(&path("a.md"), &path("a.md"))
            .unwrap();
        workspace.assert_in_step();
        workspace
            .store
            .trash_folder(&folder("T"), &folder("T"))
            .unwrap();
        workspace.assert_in_step();
        assert_eq!(workspace.meaning.notes(), [path("c.md")]);
        workspace
            .store
            .restore_note(&path("a.md"), &path("a.md"))
            .unwrap();
        workspace.assert_in_step();
        workspace
            .store
            .restore_folder(&folder("T"), &folder("T"))
            .unwrap();
        workspace.assert_in_step();
        assert_eq!(workspace.meaning.notes().len(), 3);
    }

    #[test]
    fn a_refresh_after_an_outside_change_updates_the_segments() {
        let workspace = workspace(&[("a.md", "# A\n\nun"), ("b.md", "# B\n\ndeux")]);
        workspace
            .files
            .write(&path("a.md"), "# A\n\nautre texte")
            .unwrap();
        workspace
            .files
            .trash_note(&path("b.md"), &path("b.md"))
            .unwrap();
        workspace.files.write(&path("c.md"), "# C\n\nneuf").unwrap();
        RefreshIndex::new(&*workspace.files, &*workspace.index)
            .execute()
            .unwrap();
        workspace.assert_in_step();
        assert_eq!(workspace.meaning.notes(), [path("a.md"), path("c.md")]);
    }

    #[test]
    fn rebuilding_the_index_rebuilds_the_segments() {
        let workspace = workspace(&[("a.md", "# A\n\nun"), ("b.md", "# B\n\ndeux")]);
        workspace
            .files
            .trash_note(&path("b.md"), &path("b.md"))
            .unwrap();
        RebuildIndex::new(&*workspace.files, &*workspace.index)
            .execute()
            .unwrap();
        workspace.assert_in_step();
        assert_eq!(workspace.meaning.notes(), [path("a.md")]);
    }

    #[test]
    fn a_research_notebook_is_segmented_as_a_note_without_its_entries() {
        let notebook = "---\ntype: cahier-de-recherche\n---\n# Levures\n## 2026\n### Novembre\n\
                        #### Lundi 16\n- 09:42 - du pain\n- 10:00 - du levain";
        let workspace = workspace(&[("labo.md", notebook)]);
        workspace.assert_in_step();
        let kept = workspace.meaning.segments_of(&path("labo.md"));
        assert!(!kept.is_empty());
        assert!(kept.iter().all(|s| s.heading().starts_with("Levures")));
        assert_eq!(workspace.meaning.notes(), [path("labo.md")]);
    }

    #[test]
    fn a_fiche_of_the_crm_gives_a_segment_under_the_title_of_its_crm() {
        let workspace = workspace(&[
            (
                "clients/personnes/jean.md",
                "---\ntype: crm-personne\nfonction: Chef\n---\n# Jean\n",
            ),
            ("clients.md", "---\ntype: crm\n---\n# Clients\n"),
            (
                "seule/projets/p.md",
                "---\ntype: crm-projet\n---\n# Refonte\n",
            ),
        ]);
        let headings = |note: &str| {
            workspace
                .meaning
                .segments_of(&path(note))
                .iter()
                .map(|s| (s.heading(), s.text().to_owned()))
                .collect::<Vec<_>>()
        };
        assert_eq!(
            headings("clients/personnes/jean.md"),
            [("Clients > Jean".to_owned(), "Chef".to_owned())]
        );
        assert_eq!(
            headings("seule/projets/p.md"),
            [("Refonte".to_owned(), String::new())]
        );
        assert!(headings("clients.md").is_empty());
    }

    #[test]
    fn reading_goes_through_to_the_word_index() {
        let workspace = workspace(&[("a.md", "---\ntags: [idee]\n---\n# A\n\npain")]);
        let index: &dyn NoteIndex = &*workspace.index;
        assert_eq!(index.stamps().unwrap().len(), 1);
        assert_eq!(index.all_notes().unwrap().len(), 1);
        assert_eq!(index.notes_in(&Folder::root()).unwrap().len(), 1);
        assert_eq!(index.tagged("idee").unwrap().len(), 1);
        assert!(
            index
                .content(&path("a.md"))
                .unwrap()
                .unwrap()
                .contains("pain")
        );
        let found = index
            .search(&SearchQuery::parse("pain").unwrap(), &ContentType::ALL)
            .unwrap();
        assert_eq!(found.len(), 1);
    }

    #[derive(Debug)]
    struct BrokenMeaning;

    impl MeaningIndex for BrokenMeaning {
        fn replace_segments(
            &self,
            _: &NotePath,
            _: &[Segment],
        ) -> Result<usize, MeaningIndexError> {
            Err(MeaningIndexError::Unavailable("disque plein".into()))
        }
        fn remove_note(&self, _: &NotePath) -> Result<(), MeaningIndexError> {
            Err(MeaningIndexError::Unavailable("disque plein".into()))
        }
        fn clear(&self) -> Result<(), MeaningIndexError> {
            Err(MeaningIndexError::Unavailable("disque plein".into()))
        }
        fn clear_vectors(&self, _: MeaningModel) -> Result<(), MeaningIndexError> {
            Err(MeaningIndexError::Unavailable("disque plein".into()))
        }
        fn without_vector(
            &self,
            _: MeaningModel,
            _: usize,
        ) -> Result<Vec<PendingSegment>, MeaningIndexError> {
            Err(MeaningIndexError::Unavailable("disque plein".into()))
        }
        fn put_vectors(
            &self,
            _: MeaningModel,
            _: &[(SegmentId, MeaningVector)],
        ) -> Result<(), MeaningIndexError> {
            Err(MeaningIndexError::Unavailable("disque plein".into()))
        }
    }

    #[test]
    fn a_failing_meaning_index_makes_the_change_fail_with_its_cause() {
        let index = SegmentingIndex::new(Arc::new(MemoryIndex::default()), Arc::new(BrokenMeaning));
        let files = InMemoryNoteStore::with_notes(&[("a.md", "# A")]);
        let note = files.read_indexed(&path("a.md")).unwrap();
        for error in [
            index.put(&[note]).unwrap_err(),
            index.remove(&[path("a.md")]).unwrap_err(),
            index.clear().unwrap_err(),
        ] {
            let StoreError::Unavailable(reason) = error else {
                panic!("{error:?}")
            };
            assert!(reason.contains("disque plein"), "{reason}");
        }
    }
}
