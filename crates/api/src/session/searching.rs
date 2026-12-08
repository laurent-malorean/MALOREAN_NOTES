//! La recherche par les mots dans l'espace de travail ouvert, vue depuis l'interface.

use application::SlowOperation;
use application::use_cases::SearchNotes;
use domain::search::SearchQuery;

use super::Session;
use super::items::search_result_item;
use crate::{ApiError, NoteOrderItem, SearchResultItem};

impl Session {
    /// Les notes de tout l'espace de travail qui contiennent tous les mots de `query` ;
    /// aucune si `query` n'a pas de mot.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; aucun espace de travail
    /// ouvert, espace de travail illisible.
    pub fn search_notes(
        &self,
        query: &str,
        order: NoteOrderItem,
    ) -> Result<Vec<SearchResultItem>, ApiError> {
        self.timer.measure(SlowOperation::SearchNotes, || {
            let index = self.index()?;
            let Some(query) = SearchQuery::parse(query) else {
                return Ok(Vec::new());
            };
            let found = SearchNotes::new(&*index).execute(&query, order.into())?;
            Ok(found.into_iter().map(search_result_item).collect())
        })
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

    use super::*;
    use crate::{ContentTypeItem, ExcerptPartItem};

    const RECENT: NoteOrderItem = NoteOrderItem::Modified;

    fn session_with(notes: &[(&str, &str)]) -> Session {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(notes)));
        Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        )
    }

    fn opened(notes: &[(&str, &str)]) -> Session {
        let session = session_with(notes);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        session
    }

    #[test]
    fn notes_are_searched_in_every_folder_with_an_excerpt() {
        let session = opened(&[
            ("a.md", "# Alpha\ndu pain"),
            ("Travail/b.md", "# Bêta\nlait"),
        ]);
        let results = session.search_notes("PAIN", RECENT).unwrap();
        assert_eq!(
            results,
            [SearchResultItem {
                path: "a.md".into(),
                title: "Alpha".into(),
                folder: String::new(),
                content_type: ContentTypeItem::Note,
                container: None,
                container_title: None,
                node: None,
                modified: results[0].modified,
                excerpt: vec![
                    ExcerptPartItem {
                        text: "Alpha du ".into(),
                        matched: false
                    },
                    ExcerptPartItem {
                        text: "pain".into(),
                        matched: true
                    },
                ],
                preview: "du pain".into(),
            }]
        );
        assert_eq!(
            session.search_notes("lait", RECENT).unwrap()[0].folder,
            "Travail"
        );
    }

    #[test]
    fn a_search_without_words_finds_nothing() {
        let session = opened(&[("a.md", "# Alpha")]);
        assert!(session.search_notes("   ", RECENT).unwrap().is_empty());
    }

    #[test]
    fn searching_needs_an_open_workspace() {
        let session = session_with(&[]);
        assert!(session.search_notes("pain", RECENT).is_err());
    }
}
