//! Les situations que le faux ne produit pas de lui-même : un volume qui distingue la casse (deux
//! notes dont les noms ne diffèrent que par la casse) et une autre personne qui écrit pendant un
//! déplacement qui échoue.

use domain::NotePath;

use super::InMemoryNoteStore;

impl InMemoryNoteStore {
    /// Pose `content` sous `name` même si une note du dossier porte déjà ce nom à la casse près,
    /// comme sur un volume qui distingue la casse.
    #[must_use]
    pub fn with_case_twin(self, name: &str, content: &str) -> Self {
        let name = NotePath::parse(name).unwrap_or_else(|e| unreachable!("{e}"));
        {
            let mut state = self.state();
            state.add_folder(name.folder());
            state.tick += 1;
            let modified = domain::Modified(state.tick);
            state.notes.insert(name, (content.to_owned(), modified));
        }
        self
    }

    /// Quand le déplacement de `name` échoue (voir `fail_moves_of`), une autre personne écrit
    /// `content` dans la note, jusqu'à `stop_failing`.
    pub fn edit_when_move_fails(&self, name: &NotePath, content: &str) {
        self.state()
            .edits_on_failed_move
            .insert(name.clone(), content.to_owned());
    }
}
