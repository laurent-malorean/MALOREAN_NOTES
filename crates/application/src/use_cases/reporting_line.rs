//! Ajouter une ligne de reporting : retrouver ou créer le reporting de la semaine d'un jour (la même implémentation
//! que la commande de l'interface), puis ajouter `- texte` à la fin de la section de ce jour
//! (spécification `doc/specs/reporting-hebdomadaire.md`, § 8). Rien d'autre n'est réécrit.

use domain::crm::Day;
use domain::reporting::{ReportingLine, ReportingSettings, WeekTexts, with_line};

use crate::use_cases::{KeepVersion, OpenWeeklyReporting, WeeklyReporting};
use crate::{AppError, Clock, History, NoteEdit, NoteStore};

/// Ce qu'a donné l'ajout d'une ligne.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AddedReportingLine {
    /// Le reporting de la semaine ; `created` dit si son fichier vient d'être créé.
    pub reporting: WeeklyReporting,
    /// Vrai si la section du jour n'existait pas et vient d'être ajoutée à la fin du fichier.
    pub section_created: bool,
}

/// Ajouter une ligne au reporting d'une semaine.
#[derive(Debug)]
pub struct AddReportingLine<'a> {
    store: &'a dyn NoteStore,
    opening: OpenWeeklyReporting<'a>,
    keeping: KeepVersion<'a>,
}

impl<'a> AddReportingLine<'a> {
    /// Le cas d'usage, branché sur l'espace de travail, son historique et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, history: &'a dyn History, clock: &'a dyn Clock) -> Self {
        Self {
            store,
            opening: OpenWeeklyReporting::new(store, clock),
            keeping: KeepVersion::new(store, history, clock),
        }
    }

    /// Ajoute `text` comme ligne à la fin de la section du jour `date` (aujourd'hui sans `date`) du reporting de sa
    /// semaine, qui est créé s'il n'existe pas ; la section du jour est ajoutée à la fin du fichier si elle manque.
    /// Le texte d'avant est gardé comme version. Un texte refusé ne crée rien.
    ///
    /// # Errors
    ///
    /// [`AppError::ReportingLineRefused`] si le texte est vide ou ne contient que des blancs ;
    /// [`AppError::CrmDay`] si le jour de l'horloge n'existe pas ; [`AppError::NoteUnreadable`] si le reporting n'est
    /// pas du texte UTF-8 ; [`AppError::StorageUnavailable`] si le stockage ou l'historique ne répond pas.
    pub fn execute(
        &self,
        settings: &ReportingSettings,
        texts: &WeekTexts,
        date: Option<Day>,
        text: &str,
    ) -> Result<AddedReportingLine, AppError> {
        let line = ReportingLine::parse(text)?;
        let reporting = self.opening.execute(settings, texts, date)?;
        let edit = NoteEdit::new(self.store);
        let current = edit.open(&reporting.path)?;
        let added = with_line(&current.content, reporting.day, texts, &line);
        self.keeping.keep(&reporting.path, &current.content)?;
        edit.overwrite(&current, &added.content)?;
        Ok(AddedReportingLine {
            reporting,
            section_created: added.section_created,
        })
    }
}

#[cfg(test)]
mod tests {
    use domain::reporting::{ActiveDays, RefusedReportingLine, Weekday};
    use domain::{Folder, Moment, NotePath};

    use super::*;
    use crate::MemoryHistory;
    use crate::testing::{FixedClock, InMemoryNoteStore};

    const FR: &str = include_str!("../../../../locales/fr/fichiers.ftl");

    struct Workspace {
        store: InMemoryNoteStore,
        history: MemoryHistory,
    }

    fn workspace(notes: &[(&str, &str)]) -> Workspace {
        Workspace {
            store: InMemoryNoteStore::with_notes(notes),
            history: MemoryHistory::default(),
        }
    }

    impl Workspace {
        fn add_with(
            &self,
            settings: &ReportingSettings,
            date: Option<&str>,
            text: &str,
        ) -> Result<AddedReportingLine, AppError> {
            // L'horloge de test est au lundi 16 novembre 2026, semaine 47.
            let clock = FixedClock::at(Moment::new(2026, 11, 16, 14, 30).unwrap());
            AddReportingLine::new(&self.store, &self.history, &clock).execute(
                settings,
                &WeekTexts::from_catalog(FR).unwrap(),
                date.map(|day| Day::parse(day).unwrap()),
                text,
            )
        }

        fn add(&self, date: Option<&str>, text: &str) -> Result<AddedReportingLine, AppError> {
            self.add_with(&ReportingSettings::default(), date, text)
        }

        fn text(&self, note: &str) -> String {
            self.store
                .read(&NotePath::parse(note).unwrap())
                .unwrap()
                .content
        }

        fn versions(&self, note: &str) -> Vec<String> {
            let note = NotePath::parse(note).unwrap();
            let versions = self.history.versions(&note).unwrap();
            versions
                .iter()
                .map(|version| self.history.read_version(&note, version).unwrap())
                .collect()
        }
    }

    const WEEK_47: &str = "agenda52/2026/47-16Nov-22Nov.md";

    #[test]
    fn a_reporting_that_does_not_exist_is_created_and_the_line_goes_under_today() {
        let workspace = workspace(&[]);
        let added = workspace.add(None, "revue du devis").unwrap();
        assert_eq!(added.reporting.path.to_path(), WEEK_47);
        assert!(added.reporting.created);
        assert!(!added.section_created);
        assert_eq!(added.reporting.day.to_string(), "2026-11-16");
        assert_eq!(
            workspace.text(WEEK_47),
            "---\ntype: reporting\n---\n# Semaine 47 : du 16 novembre au 22 novembre 2026\n\n## Lundi 16 novembre\n- revue du devis\n\n## Mardi 17 novembre\n\n## Mercredi 18 novembre\n\n## Jeudi 19 novembre\n\n## Vendredi 20 novembre\n"
        );
    }

    #[test]
    fn a_date_chooses_the_week_and_the_day() {
        let workspace = workspace(&[]);
        let added = workspace.add(Some("2026-12-02"), "appel").unwrap();
        assert_eq!(
            added.reporting.path.to_path(),
            "agenda52/2026/49-30Nov-06Dec.md"
        );
        assert_eq!(added.reporting.day.to_string(), "2026-12-02");
        assert!(
            workspace
                .text("agenda52/2026/49-30Nov-06Dec.md")
                .contains("## Mercredi 2 décembre\n- appel\n\n## Jeudi 3 décembre\n")
        );
    }

    #[test]
    fn an_existing_reporting_is_found_and_only_the_line_is_inserted() {
        let before = "---\ntype: reporting\n---\n# Titre à moi\n\ntexte libre  \n\n## Lundi 16 novembre\n- déjà là\n\n## Mardi 17 novembre\n- é\n";
        let workspace = workspace(&[(WEEK_47, before)]);
        let added = workspace.add(None, "nouveau").unwrap();
        assert!(!added.reporting.created);
        assert!(!added.section_created);
        assert_eq!(
            workspace.text(WEEK_47),
            before.replace("- déjà là\n", "- déjà là\n- nouveau\n")
        );
        // Aucun second fichier pour la semaine.
        assert_eq!(
            workspace
                .store
                .names(&Folder::parse("agenda52/2026").unwrap())
                .unwrap()
                .len(),
            1
        );
    }

    #[test]
    fn the_text_before_the_change_is_kept_as_a_version() {
        let workspace = workspace(&[(WEEK_47, "# T\n\n## Lundi 16 novembre\n- a\n")]);
        workspace.add(None, "b").unwrap();
        assert_eq!(
            workspace.versions(WEEK_47),
            ["# T\n\n## Lundi 16 novembre\n- a\n"]
        );
    }

    #[test]
    fn a_day_without_a_section_gets_one_at_the_end_of_the_file() {
        // Le samedi 21 est un jour inactif (réglages par défaut).
        let workspace = workspace(&[]);
        workspace.add(None, "lundi").unwrap();
        let added = workspace.add(Some("2026-11-21"), "samedi").unwrap();
        assert!(added.section_created);
        assert!(!added.reporting.created);
        assert!(
            workspace
                .text(WEEK_47)
                .ends_with("## Vendredi 20 novembre\n\n## Samedi 21 novembre\n- samedi\n")
        );
    }

    #[test]
    fn a_day_of_an_inactive_week_day_is_added_when_the_section_is_not_there() {
        let workspace = workspace(&[]);
        let settings = ReportingSettings {
            active_days: ActiveDays::from_days(&[Weekday::Wednesday]).unwrap(),
            ..ReportingSettings::default()
        };
        let added = workspace
            .add_with(&settings, Some("2026-11-30"), "x")
            .unwrap();
        assert!(added.section_created);
        assert!(added.reporting.created);
        assert_eq!(
            workspace.text("agenda52/2026/49-30Nov-06Dec.md"),
            "---\ntype: reporting\n---\n# Semaine 49 : du 30 novembre au 6 décembre 2026\n\n## Mercredi 2 décembre\n\n## Lundi 30 novembre\n- x\n"
        );
    }

    #[test]
    fn a_week_across_two_years_is_found_by_either_year() {
        let workspace = workspace(&[]);
        let first = workspace.add(Some("2025-12-31"), "veille").unwrap();
        assert_eq!(
            first.reporting.path.to_path(),
            "agenda52/2026/01-29Dec-04Jan.md"
        );
        let second = workspace.add(Some("2026-01-01"), "jour").unwrap();
        assert_eq!(second.reporting.path, first.reporting.path);
        assert!(!second.reporting.created);
        let text = workspace.text("agenda52/2026/01-29Dec-04Jan.md");
        assert!(
            text.contains("## Mercredi 31 décembre\n- veille\n\n## Jeudi 1er janvier\n- jour\n")
        );
        let last = workspace.add(Some("2027-01-01"), "fin").unwrap();
        assert_eq!(
            last.reporting.path.to_path(),
            "agenda52/2026/53-28Dec-03Jan.md"
        );
    }

    #[test]
    fn a_repeated_call_adds_each_line_in_order() {
        let workspace = workspace(&[]);
        for text in ["un", "deux", "trois"] {
            workspace.add(Some("2026-11-17"), text).unwrap();
        }
        assert!(
            workspace
                .text(WEEK_47)
                .contains("## Mardi 17 novembre\n- un\n- deux\n- trois\n\n## Mercredi")
        );
        assert_eq!(workspace.versions(WEEK_47).len(), 3);
    }

    #[test]
    fn a_text_on_several_lines_is_one_item() {
        let workspace = workspace(&[]);
        workspace.add(None, "appel\nsuite : devis").unwrap();
        assert!(
            workspace
                .text(WEEK_47)
                .contains("## Lundi 16 novembre\n- appel\n  suite : devis\n\n## Mardi")
        );
    }

    #[test]
    fn an_empty_text_is_refused_and_nothing_is_created() {
        let workspace = workspace(&[]);
        for text in ["", "  \n\t"] {
            assert_eq!(
                workspace.add(None, text).unwrap_err(),
                AppError::ReportingLineRefused(RefusedReportingLine::Empty)
            );
        }
        assert!(workspace.store.folders().unwrap().is_empty());
    }

    #[test]
    fn an_empty_text_leaves_an_existing_reporting_and_its_history_alone() {
        let workspace = workspace(&[(WEEK_47, "# T\n")]);
        assert!(workspace.add(None, " ").is_err());
        assert_eq!(workspace.text(WEEK_47), "# T\n");
        assert!(workspace.versions(WEEK_47).is_empty());
    }
}
