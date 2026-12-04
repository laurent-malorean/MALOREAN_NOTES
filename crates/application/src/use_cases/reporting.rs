//! Le reporting de la semaine : retrouver le fichier de la semaine d'un jour, ou le créer s'il n'existe pas
//! (spécification `doc/specs/reporting-hebdomadaire.md`). Une seule implémentation, pour la commande de l'interface et
//! pour l'outil des IA.

use domain::NotePath;
use domain::crm::Day;
use domain::reporting::{
    ReportingSettings, ReportingWeek, WeekTexts, file_name, is_file_of, new_reporting, year_folder,
};

use super::folders::EnsureFolder;
use crate::{AppError, Clock, NoteEdit, NoteStore};

/// Le reporting d'une semaine, tel que le cas d'usage le rend.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WeeklyReporting {
    /// Le chemin du fichier.
    pub path: NotePath,
    /// Le jour demandé (aujourd'hui sans date) : un jour de la semaine.
    pub day: Day,
    /// L'année de la semaine : celle de son quatrième jour, celle de son sous-dossier.
    pub year: i32,
    /// Le numéro de la semaine dans son année.
    pub number: u32,
    /// Le premier jour de la semaine.
    pub first_day: Day,
    /// Le dernier jour de la semaine.
    pub last_day: Day,
    /// Vrai si le fichier vient d'être créé, faux s'il existait déjà.
    pub created: bool,
}

/// Retrouver ou créer le reporting d'une semaine.
#[derive(Debug)]
pub struct OpenWeeklyReporting<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> OpenWeeklyReporting<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// Le reporting de la semaine qui contient `date` (aujourd'hui sans `date`), selon `settings`. Le fichier est
    /// créé, avec le dossier des reportings et celui de l'année qui manquent, seulement si la semaine n'a pas déjà un
    /// fichier dans le dossier de son année (un nom qui commence par son numéro et un tiret) ; un fichier qui existe
    /// n'est ni lu ni réécrit.
    ///
    /// # Errors
    ///
    /// [`AppError::CrmDay`] si le jour de l'horloge n'existe pas ;
    /// [`AppError::StorageUnavailable`] si un dossier ne peut pas être créé, lu ou écrit.
    pub fn execute(
        &self,
        settings: &ReportingSettings,
        texts: &WeekTexts,
        date: Option<Day>,
    ) -> Result<WeeklyReporting, AppError> {
        let day = match date {
            Some(day) => day,
            None => Day::from_moment(self.clock.now())?,
        };
        let week = ReportingWeek::containing(day, settings.week_start);
        let folder = year_folder(&week, settings);
        let describe = |path: NotePath, created: bool| WeeklyReporting {
            path,
            day,
            year: week.year(),
            number: week.number(),
            first_day: week.first(),
            last_day: week.last(),
            created,
        };
        // Deux ouvertures simultanées d'une semaine sans reporting n'écrivent pas chacune le leur :
        // la seconde trouve celui de la première.
        let note = NotePath::new(folder.clone(), file_name(&week, texts));
        let edit = NoteEdit::new(self.store);
        edit.hold(&[&note]);
        let folders = self.store.folders()?;
        // Le dossier des reportings réglé `Suivi` quand `suivi` existe est ce dossier-là (fiche 0172).
        let folder = folder.spelled_like(&folders);
        if folder.is_among(&folders) {
            let mut names = self.store.names(&folder)?;
            names.sort_by(|a, b| a.as_str().cmp(b.as_str()));
            if let Some(existing) = names.into_iter().find(|name| is_file_of(name, &week)) {
                return Ok(describe(NotePath::new(folder, existing), false));
            }
        }
        let folder = EnsureFolder::new(self.store).execute(&folder)?;
        let note = NotePath::new(folder, file_name(&week, texts));
        edit.create(&note, &new_reporting(&week, settings, texts))?;
        Ok(describe(note, true))
    }
}

#[cfg(test)]
mod tests {
    use domain::Folder;
    use domain::reporting::{ActiveDays, TYPE, Weekday};

    use super::*;
    use crate::testing::{FixedClock, InMemoryNoteStore};

    const FR: &str = include_str!("../../../../locales/fr/fichiers.ftl");

    fn texts() -> WeekTexts {
        WeekTexts::from_catalog(FR).unwrap()
    }

    fn open(
        store: &InMemoryNoteStore,
        settings: &ReportingSettings,
        date: Option<&str>,
    ) -> WeeklyReporting {
        OpenWeeklyReporting::new(store, &FixedClock::default())
            .execute(settings, &texts(), date.map(|d| Day::parse(d).unwrap()))
            .unwrap()
    }

    fn settings() -> ReportingSettings {
        ReportingSettings::default()
    }

    #[test]
    fn the_reporting_of_the_week_of_today_is_created_with_its_folders_and_its_sections() {
        // L'horloge de test est au lundi 16 novembre 2026, semaine 47.
        let store = InMemoryNoteStore::default();
        let reporting = open(&store, &settings(), None);
        assert_eq!(reporting.path.to_path(), "agenda52/2026/47-16Nov-22Nov.md");
        assert!(reporting.created);
        assert_eq!((reporting.year, reporting.number), (2026, 47));
        assert_eq!(reporting.first_day.to_string(), "2026-11-16");
        assert_eq!(reporting.last_day.to_string(), "2026-11-22");
        let content = store.read(&reporting.path).unwrap().content;
        assert!(content.starts_with(&format!(
            "---\ntype: {TYPE}\n---\n# Semaine 47 : du 16 novembre au 22 novembre 2026\n\n## Lundi 16 novembre\n"
        )));
        assert!(content.ends_with("## Vendredi 20 novembre\n"));
        let folders = store.folders().unwrap();
        assert!(folders.contains(&Folder::parse("agenda52").unwrap()));
        assert!(folders.contains(&Folder::parse("agenda52/2026").unwrap()));
    }

    #[test]
    fn the_folders_are_created_before_the_note_is_written() {
        // Un stockage qui refuse d'écrire dans un dossier absent, comme le disque.
        let store = InMemoryNoteStore::default().requiring_folders();
        let settings = ReportingSettings {
            folder: Folder::parse("Perso/Suivi").unwrap(),
            ..ReportingSettings::default()
        };
        let reporting = open(&store, &settings, None);
        assert!(reporting.created);
        assert!(store.read(&reporting.path).is_ok());
        let folders = store.folders().unwrap();
        assert!(folders.contains(&Folder::parse("Perso/Suivi/2026").unwrap()));
    }

    #[test]
    fn a_reporting_folder_inside_the_folder_of_fiches_of_a_crm_creates_no_folder() {
        // Un dossier créé dans le dossier des fiches serait caché et protégé : impossible à retirer
        // (fiche 0158). Le reporting passe par la règle de la création d'un dossier, comme l'écran.
        let store = InMemoryNoteStore::with_notes(&[
            ("toto/crm1.md", "---\ntype: crm\n---\n# CRM1\n"),
            (
                "toto/crm1/personnes/jean.md",
                "---\ntype: crm-personne\n---\n# Jean\n",
            ),
        ]);
        let settings = ReportingSettings {
            folder: Folder::parse("toto/crm1/personnes/Suivi").unwrap(),
            ..ReportingSettings::default()
        };
        let folders = store.folders().unwrap();
        let result = OpenWeeklyReporting::new(&store, &FixedClock::default()).execute(
            &settings,
            &texts(),
            None,
        );
        assert_eq!(
            result,
            Err(AppError::OnlyFichesInTheirFolder(
                Folder::parse("toto/crm1/personnes").unwrap()
            ))
        );
        assert_eq!(store.folders().unwrap(), folders);
    }

    #[test]
    fn an_existing_reporting_is_opened_without_being_read_or_rewritten() {
        let store = InMemoryNoteStore::with_notes(&[(
            "agenda52/2026/47-16Nov-22Nov.md",
            "écrit à la main",
        )]);
        let reporting = open(&store, &settings(), None);
        assert_eq!(reporting.path.to_path(), "agenda52/2026/47-16Nov-22Nov.md");
        assert!(!reporting.created);
        assert_eq!(
            store.read(&reporting.path).unwrap().content,
            "écrit à la main"
        );
    }

    #[test]
    fn a_week_exists_whatever_the_dates_in_the_name_of_its_file() {
        let store = InMemoryNoteStore::with_notes(&[
            ("agenda52/2026/47-Nov16-Nov22.md", "autre langue"),
            ("agenda52/2026/46-09Nov-15Nov.md", "autre semaine"),
        ]);
        let reporting = open(&store, &settings(), None);
        assert_eq!(reporting.path.to_path(), "agenda52/2026/47-Nov16-Nov22.md");
        assert!(!reporting.created);
        assert_eq!(
            store
                .names(&Folder::parse("agenda52/2026").unwrap())
                .unwrap()
                .len(),
            2
        );
    }

    #[test]
    fn a_week_with_a_number_only_in_another_year_is_created() {
        let store = InMemoryNoteStore::with_notes(&[("agenda52/2025/47-17Nov-23Nov.md", "2025")]);
        let reporting = open(&store, &settings(), None);
        assert!(reporting.created);
        assert_eq!(reporting.path.to_path(), "agenda52/2026/47-16Nov-22Nov.md");
        assert_eq!(
            store
                .read(&NotePath::parse("agenda52/2025/47-17Nov-23Nov.md").unwrap())
                .unwrap()
                .content,
            "2025"
        );
    }

    #[test]
    fn a_date_gives_the_week_that_contains_it_and_a_second_call_finds_the_file() {
        let store = InMemoryNoteStore::default();
        let first = open(&store, &settings(), Some("2026-12-02"));
        assert_eq!(first.path.to_path(), "agenda52/2026/49-30Nov-06Dec.md");
        assert_eq!(first.day.to_string(), "2026-12-02");
        assert!(first.created);
        let again = open(&store, &settings(), Some("2026-12-06"));
        assert_eq!(again.path, first.path);
        assert!(!again.created);
        let other = open(&store, &settings(), Some("2026-12-07"));
        assert_eq!(other.path.to_path(), "agenda52/2026/50-07Dec-13Dec.md");
        assert!(other.created);
    }

    #[test]
    fn a_week_across_two_years_goes_in_the_folder_of_its_fourth_day() {
        let store = InMemoryNoteStore::default();
        let reporting = open(&store, &settings(), Some("2026-01-01"));
        assert_eq!(reporting.path.to_path(), "agenda52/2026/01-29Dec-04Jan.md");
        assert_eq!(reporting.year, 2026);
        let content = store.read(&reporting.path).unwrap().content;
        assert!(content.contains("# Semaine 01 : du 29 décembre 2025 au 4 janvier 2026\n"));
        let end = open(&store, &settings(), Some("2027-01-02"));
        assert_eq!(end.path.to_path(), "agenda52/2026/53-28Dec-03Jan.md");
        assert_eq!((end.year, end.number), (2026, 53));
    }

    #[test]
    fn the_settings_of_the_workspace_decide_the_folder_the_first_day_and_the_sections() {
        let store = InMemoryNoteStore::default();
        let settings = ReportingSettings {
            folder: Folder::parse("Perso/Suivi").unwrap(),
            week_start: Weekday::Sunday,
            active_days: ActiveDays::from_days(&[Weekday::Saturday]).unwrap(),
        };
        let reporting = open(&store, &settings, Some("2026-11-30"));
        assert_eq!(
            reporting.path.to_path(),
            "Perso/Suivi/2026/48-29Nov-05Dec.md"
        );
        assert_eq!(
            store.read(&reporting.path).unwrap().content,
            format!(
                "---\ntype: {TYPE}\n---\n# Semaine 48 : du 29 novembre au 5 décembre 2026\n\n## Samedi 5 décembre\n"
            )
        );
        let folders = store.folders().unwrap();
        for folder in ["Perso", "Perso/Suivi", "Perso/Suivi/2026"] {
            assert!(
                folders.contains(&Folder::parse(folder).unwrap()),
                "{folder}"
            );
        }
    }

    #[test]
    fn the_root_can_hold_the_reportings() {
        let store = InMemoryNoteStore::default();
        let settings = ReportingSettings {
            folder: Folder::root(),
            ..ReportingSettings::default()
        };
        let reporting = open(&store, &settings, Some("2026-11-30"));
        assert_eq!(reporting.path.to_path(), "2026/49-30Nov-06Dec.md");
    }

    #[test]
    fn existing_folders_are_not_created_again() {
        let store = InMemoryNoteStore::with_notes(&[("agenda52/2026/01-29Dec-04Jan.md", "x")]);
        let folders_before = store.folders().unwrap();
        let reporting = open(&store, &settings(), None);
        assert!(reporting.created);
        assert_eq!(store.folders().unwrap(), folders_before);
    }

    #[test]
    fn a_week_never_gets_a_second_file() {
        let store = InMemoryNoteStore::default();
        for _ in 0..3 {
            open(&store, &settings(), None);
        }
        let names = store
            .names(&Folder::parse("agenda52/2026").unwrap())
            .unwrap();
        assert_eq!(names.len(), 1);
    }
}
