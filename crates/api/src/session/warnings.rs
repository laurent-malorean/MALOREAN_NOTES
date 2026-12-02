//! Les avertissements de l'application (fiche 0153) : ce que l'interface doit dire à l'utilisateur
//! parce que l'application l'a décidé seule (une reconstruction de l'index à faire, des préférences
//! illisibles mises de côté), sans que rien d'enregistré ne soit en cause.

use crate::AppWarningsItem;

use super::Session;

impl Session {
    /// Les avertissements du moment : l'index de l'espace de travail ouvert est à reconstruire (un
    /// changement de fichier qu'il n'a pas pu suivre ; les notes, elles, sont enregistrées), et un
    /// fichier de préférences illisible a été mis de côté depuis le lancement. Sans espace de
    /// travail ouvert, il n'y a pas d'index à reconstruire.
    #[must_use]
    pub fn app_warnings(&self) -> AppWarningsItem {
        AppWarningsItem {
            index_to_rebuild: self
                .opened()
                .is_ok_and(|opened| opened.indexed.index_to_rebuild()),
            preferences_set_aside: self.preferences.was_set_aside(),
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{
        FakeOpener, FakePreferences, FixedClock, FlakyIndex, InMemoryNoteStore,
    };
    use application::{IndexOpener, NoteIndex, StoreError, WorkspaceLocation};

    use super::*;

    /// Ouvre toujours le même index, que le test peut mettre en panne.
    #[derive(Debug)]
    struct Shared(Arc<FlakyIndex>);

    impl IndexOpener for Shared {
        fn open(&self, _: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
            Ok(self.0.clone())
        }
    }

    fn session(preferences: FakePreferences, index: &Arc<FlakyIndex>) -> Session {
        let notes = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", "# A")]));
        Session::new(
            Arc::new(FakeOpener::new(notes)),
            Arc::new(preferences),
            Arc::new(FixedClock::default()),
        )
        .with_indexes(Arc::new(Shared(Arc::clone(index))))
    }

    /// Enregistre la note `a.md` avec un texte de plus ; rend ce qu'elle dit ensuite.
    fn save_again(session: &Session) -> String {
        let read = session.read_note("a.md").unwrap();
        let text = format!("{}\n\nnouveau texte", read.content);
        session.save_note("a.md", &text, &read.fingerprint).unwrap();
        text
    }

    #[test]
    fn nothing_is_said_when_nothing_is_wrong() {
        let session = session(FakePreferences::default(), &Arc::default());
        assert_eq!(session.app_warnings(), AppWarningsItem::default());
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        save_again(&session);
        assert_eq!(session.app_warnings(), AppWarningsItem::default());
    }

    #[test]
    fn preferences_set_aside_are_said_even_before_a_workspace_is_open() {
        let session = session(FakePreferences::default().with_set_aside(), &Arc::default());
        let warnings = session.app_warnings();
        assert!(warnings.preferences_set_aside);
        assert!(!warnings.index_to_rebuild);
    }

    #[test]
    fn an_index_that_cannot_follow_a_saved_note_is_said_while_the_note_stays_saved() {
        let index = Arc::new(FlakyIndex::default());
        let session = session(FakePreferences::default(), &index);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        index.break_down(true);
        let text = save_again(&session);
        let warnings = session.app_warnings();
        assert!(warnings.index_to_rebuild);
        assert!(!warnings.preferences_set_aside);
        assert_eq!(session.read_note("a.md").unwrap().content, text);
    }

    #[test]
    fn a_rebuilt_index_is_not_to_rebuild_anymore() {
        let index = Arc::new(FlakyIndex::default());
        let session = session(FakePreferences::default(), &index);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        index.break_down(true);
        save_again(&session);
        assert!(session.app_warnings().index_to_rebuild);
        index.break_down(false);
        session.rebuild_index().unwrap();
        assert!(!session.app_warnings().index_to_rebuild);
    }
}
