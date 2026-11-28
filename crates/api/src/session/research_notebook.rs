//! Les cahiers de recherche de l'espace de travail ouvert, vus depuis l'interface et depuis
//! Claude : en créer un, y ajouter une entrée, lister ses entrées (fiche 0041).

use application::use_cases::{AddEntry, CreateResearchNotebook, ListEntries};
use domain::research_notebook::entries;
use domain::{ContentType, Folder, NotePath};

use super::Session;
use crate::{ApiError, EntryItem, SavedNote};

impl Session {
    /// Crée dans `folder` un cahier de recherche titré `title` ; rend son chemin.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; dossier invalide, stockage
    /// indisponible, aucun espace de travail ouvert.
    pub fn create_research_notebook(
        &self,
        folder: &str,
        title: &str,
    ) -> Result<SavedNote, ApiError> {
        let store = self.store()?;
        let created =
            CreateResearchNotebook::new(&*store).execute(&Folder::parse(folder)?, title)?;
        Ok(SavedNote {
            path: created.to_path(),
        })
    }

    /// Ajoute à la fin du cahier `path` l'entrée `text`, à l'heure qu'il est. Rend l'entrée ajoutée.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas un cahier,
    /// entrée vide, chemin invalide, stockage indisponible, aucun
    /// espace de travail ouvert.
    pub fn add_entry(&self, path: &str, text: &str) -> Result<EntryItem, ApiError> {
        let store = self.store()?;
        let entry = AddEntry::new(&*store, &*self.clock).execute(&NotePath::parse(path)?, text)?;
        Ok(entry.into())
    }

    /// Les entrées que Rust reconnaît dans `text`, de la plus ancienne à la plus récente, chacune
    /// avec son numéro d'entrée et sa première ligne : ce que l'écran montre d'un cahier, pour
    /// que son numéro soit celui que rendent les outils des IA. Aucune si `text` n'est pas un
    /// cahier de recherche.
    #[must_use]
    pub fn entries_in_text(&self, text: &str) -> Vec<EntryItem> {
        if ContentType::of(text) != ContentType::ResearchNotebook {
            return Vec::new();
        }
        entries(text).into_iter().map(EntryItem::from).collect()
    }

    /// Les entrées du cahier `path`, de la plus ancienne à la plus récente.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; note qui n'est pas un cahier,
    /// chemin invalide, stockage indisponible, aucun espace de travail ouvert.
    pub fn list_entries(&self, path: &str) -> Result<Vec<EntryItem>, ApiError> {
        let store = self.store()?;
        Ok(ListEntries::new(&*store)
            .execute(&NotePath::parse(path)?)?
            .into_iter()
            .map(EntryItem::from)
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

    use super::*;

    fn session(notes: &[(&str, &str)]) -> Session {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(notes)));
        Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        )
    }

    #[test]
    fn a_notebook_is_created_then_receives_entries_listed_oldest_first() {
        let session = session(&[("Labo/note.md", "# Note")]);
        assert!(session.create_research_notebook("", "Levures").is_err());
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let created = session.create_research_notebook("Labo", "Levures").unwrap();
        assert_eq!(created.path, "Labo/levures.md");
        let added = session.add_entry(&created.path, "un\ndeux").unwrap();
        assert_eq!(
            added,
            EntryItem {
                anchor: "2026-11-16-18h30".into(),
                label: "16 novembre 2026 à 18:30".into(),
                text: "un\ndeux".into(),
                line: 11,
                number: 1,
            }
        );
        let second = session.add_entry(&created.path, "trois").unwrap();
        assert_eq!(second.anchor, "2026-11-16-18h30-2");
        assert_eq!(second.number, 2);
        assert_eq!(
            session.list_entries(&created.path).unwrap(),
            [added, second]
        );
    }

    /// Le cahier que partagent ce test et celui de l'écran (`ui/src/editor/`) : une puce ordinaire,
    /// une entrée mal formée et une entrée sous un jour incomplet n'ont pas de numéro d'entrée.
    const NUMBERING: &str = include_str!("../../../../ui/test-support/notebook-numbering.json");

    fn numbering() -> (String, Vec<(usize, usize, String)>) {
        let shared: serde_json::Value = serde_json::from_str(NUMBERING).unwrap();
        let text = shared["lines"]
            .as_array()
            .unwrap()
            .iter()
            .map(|line| line.as_str().unwrap())
            .collect::<Vec<_>>()
            .join("\n");
        let entries = shared["entries"]
            .as_array()
            .unwrap()
            .iter()
            .map(|entry| {
                (
                    usize::try_from(entry["number"].as_u64().unwrap()).unwrap(),
                    usize::try_from(entry["line"].as_u64().unwrap()).unwrap(),
                    entry["text"].as_str().unwrap().to_owned(),
                )
            })
            .collect();
        (text, entries)
    }

    fn seen(entries: &[EntryItem]) -> Vec<(usize, usize, String)> {
        entries
            .iter()
            .map(|entry| (entry.number, entry.line, entry.text.clone()))
            .collect()
    }

    #[test]
    fn the_screen_numbers_the_entries_of_a_text_as_the_tools_do() {
        let (text, expected) = numbering();
        let session = session(&[
            ("levures.md", text.as_str()),
            ("note.md", "# Note\n- 09:00 - x"),
        ]);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let on_screen = session.entries_in_text(&text);
        assert_eq!(seen(&on_screen), expected);
        assert_eq!(on_screen, session.list_entries("levures.md").unwrap());
        assert!(session.entries_in_text("# Note\n- 09:00 - x").is_empty());
    }

    #[test]
    fn an_entry_is_refused_with_a_readable_message() {
        let session = session(&[("note.md", "# Note")]);
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let refused = |result: Result<EntryItem, ApiError>| result.unwrap_err().message;
        assert_eq!(
            refused(session.add_entry("note.md", "texte")),
            "cette note n'est pas un cahier de recherche"
        );
        assert_eq!(
            session.list_entries("note.md").unwrap_err().message,
            "cette note n'est pas un cahier de recherche"
        );
        assert!(session.add_entry("../x.md", "texte").is_err());
        assert!(session.list_entries("../x.md").is_err());
        assert!(session.create_research_notebook("../x", "T").is_err());
    }
}
