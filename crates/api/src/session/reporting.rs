//! Le reporting de la semaine de l'espace de travail ouvert (ou, pour un outil, de l'espace visé) : ses réglages,
//! et le fichier d'une semaine, retrouvé ou créé (spécification `doc/specs/reporting-hebdomadaire.md`).

use application::use_cases::{AddReportingLine, OpenWeeklyReporting, WeeklyReporting};
use domain::crm::Day;
use domain::reporting::{ActiveDays, ReportingSettings, WeekTexts, Weekday};
use domain::{ErrorText, Folder};

use super::Session;
use crate::{ApiError, ReportingSettingsItem, WeeklyReportingItem};

/// Ce que rend l'ajout d'une ligne de reporting (outil `add_reporting_entry`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct AddedReportingLineItem {
    /// Le reporting de la semaine, dont `created` dit si le fichier vient d'être créé.
    pub reporting: WeeklyReportingItem,
    /// Le jour de la ligne, `AAAA-MM-JJ`.
    pub date: String,
    /// Vrai si la section du jour a été ajoutée à la fin du fichier.
    pub section_created: bool,
}

/// L'erreur d'un réglage que l'interface n'aurait pas dû envoyer.
fn refused(reason: &str) -> ApiError {
    ApiError::said(&ErrorText::detail(reason), reason.to_owned())
}

fn weekday(key: &str) -> Result<Weekday, ApiError> {
    Weekday::from_key(key).ok_or_else(|| refused(&format!("« {key} » is not a day of the week")))
}

impl Session {
    /// Les réglages des reportings de l'espace de travail ouvert ; relus dans les préférences à chaque appel.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; préférences illisibles, aucun espace de travail ouvert.
    pub fn reporting_settings(&self) -> Result<ReportingSettingsItem, ApiError> {
        let settings = self.reporting_settings_of_workspace()?;
        Ok(ReportingSettingsItem {
            folder: settings.folder.to_path(),
            week_start: settings.week_start.key().to_owned(),
            active_days: settings
                .active_days
                .days()
                .into_iter()
                .map(|day| day.key().to_owned())
                .collect(),
        })
    }

    /// Choisit les réglages des reportings de l'espace de travail ouvert. Aucun reporting existant n'est touché.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; dossier ou jour invalide, aucun jour actif, préférences
    /// impossibles à écrire, aucun espace de travail ouvert.
    pub fn set_reporting_settings(&self, item: &ReportingSettingsItem) -> Result<(), ApiError> {
        let days = item
            .active_days
            .iter()
            .map(|key| weekday(key))
            .collect::<Result<Vec<_>, _>>()?;
        let settings = ReportingSettings {
            folder: Folder::parse(&item.folder)?,
            week_start: weekday(&item.week_start)?,
            active_days: ActiveDays::from_days(&days)
                .ok_or_else(|| refused("at least one active day is needed"))?,
        };
        let opened = self.opened()?;
        Ok(self
            .manage()
            .choose_reporting_settings(&opened.name, settings)?)
    }

    /// Le reporting de la semaine qui contient `date` (`AAAA-MM-JJ`) ou, sans `date`, aujourd'hui : retrouvé s'il
    /// existe, créé sinon, avec les réglages de l'espace de travail et dans la langue de travail.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; date invalide, stockage indisponible, aucun espace de
    /// travail ouvert.
    pub fn open_weekly_reporting(
        &self,
        date: Option<&str>,
    ) -> Result<WeeklyReportingItem, ApiError> {
        let date = day_of(date)?;
        let settings = self.reporting_settings_of_workspace()?;
        let store = self.store()?;
        let reporting = OpenWeeklyReporting::new(&*store, &*self.clock).execute(
            &settings,
            &WeekTexts::working(),
            date,
        )?;
        Ok(item(&reporting))
    }

    /// Ajoute `text` comme ligne à la fin de la section du jour `date` (`AAAA-MM-JJ`, aujourd'hui sans `date`) du
    /// reporting de sa semaine, retrouvé ou créé comme par [`Session::open_weekly_reporting`] ; la section du jour est
    /// ajoutée à la fin du fichier si elle manque. Le texte d'avant est gardé comme version, comme pour tout
    /// changement de note. Rien d'autre que l'insertion n'est réécrit.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; texte vide, date invalide, stockage indisponible, aucun
    /// espace de travail ouvert. Rien n'est créé si le texte ou la date est refusé.
    pub(super) fn add_reporting_line(
        &self,
        date: Option<&str>,
        text: &str,
    ) -> Result<AddedReportingLineItem, ApiError> {
        let date = day_of(date)?;
        let settings = self.reporting_settings_of_workspace()?;
        let opened = self.opened()?;
        let added = AddReportingLine::new(&*opened.store, &*opened.history, &*self.clock).execute(
            &settings,
            &WeekTexts::working(),
            date,
            text,
        )?;
        self.saved_since_version(&added.reporting.path, &added.reporting.path)?;
        self.worker.request();
        Ok(AddedReportingLineItem {
            date: added.reporting.day.to_string(),
            reporting: item(&added.reporting),
            section_created: added.section_created,
        })
    }

    fn reporting_settings_of_workspace(&self) -> Result<ReportingSettings, ApiError> {
        let opened = self.opened()?;
        Ok(self.manage().reporting_settings(&opened.name)?)
    }
}

/// Le jour écrit `AAAA-MM-JJ` ; aucun jour sans date.
fn day_of(date: Option<&str>) -> Result<Option<Day>, ApiError> {
    Ok(date
        .map(Day::parse)
        .transpose()
        .map_err(application::AppError::from)?)
}

fn item(reporting: &WeeklyReporting) -> WeeklyReportingItem {
    WeeklyReportingItem {
        path: reporting.path.to_path(),
        year: reporting.year,
        number: reporting.number,
        first_day: reporting.first_day.to_string(),
        last_day: reporting.last_day.to_string(),
        created: reporting.created,
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

    use super::*;

    fn session() -> Session {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::default()));
        Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        )
    }

    fn opened() -> Session {
        let session = session();
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        session
    }

    fn settings(folder: &str, start: &str, days: &[&str]) -> ReportingSettingsItem {
        ReportingSettingsItem {
            folder: folder.to_owned(),
            week_start: start.to_owned(),
            active_days: days.iter().map(|day| (*day).to_owned()).collect(),
        }
    }

    #[test]
    fn nothing_works_before_a_workspace_is_open() {
        let session = session();
        assert!(session.reporting_settings().is_err());
        assert!(session.open_weekly_reporting(None).is_err());
        assert!(
            session
                .set_reporting_settings(&settings("A", "monday", &["monday"]))
                .is_err()
        );
    }

    #[test]
    fn by_default_the_reportings_go_in_agenda52_from_monday_to_friday() {
        assert_eq!(
            opened().reporting_settings().unwrap(),
            settings(
                "agenda52",
                "monday",
                &["monday", "tuesday", "wednesday", "thursday", "friday"]
            )
        );
    }

    #[test]
    fn the_settings_chosen_are_read_back_and_the_reporting_follows_them() {
        let session = opened();
        let chosen = settings("Perso/Suivi", "sunday", &["wednesday", "saturday"]);
        session.set_reporting_settings(&chosen).unwrap();
        assert_eq!(session.reporting_settings().unwrap(), chosen);

        let reporting = session.open_weekly_reporting(Some("2026-11-30")).unwrap();
        assert_eq!(reporting.path, "Perso/Suivi/2026/48-29Nov-05Dec.md");
        assert!(reporting.created);
        assert_eq!(
            session.read_note(&reporting.path).unwrap().content,
            "---\ntype: reporting\n---\n# Semaine 48 : du 29 novembre au 5 décembre 2026\n\n## Mercredi 2 décembre\n\n## Samedi 5 décembre\n"
        );
    }

    #[test]
    fn the_root_can_be_the_reportings_folder() {
        let session = opened();
        session
            .set_reporting_settings(&settings("", "monday", &["monday"]))
            .unwrap();
        assert_eq!(session.reporting_settings().unwrap().folder, "");
        let reporting = session.open_weekly_reporting(None).unwrap();
        assert_eq!(reporting.path, "2026/47-16Nov-22Nov.md");
    }

    #[test]
    fn today_opens_the_week_of_today_and_a_second_opening_does_not_create_again() {
        let session = opened();
        let first = session.open_weekly_reporting(None).unwrap();
        assert_eq!(
            first,
            WeeklyReportingItem {
                path: "agenda52/2026/47-16Nov-22Nov.md".to_owned(),
                year: 2026,
                number: 47,
                first_day: "2026-11-16".to_owned(),
                last_day: "2026-11-22".to_owned(),
                created: true,
            }
        );
        let again = session.open_weekly_reporting(None).unwrap();
        assert_eq!(
            again,
            WeeklyReportingItem {
                created: false,
                ..first
            }
        );
    }

    #[test]
    fn a_setting_the_interface_should_not_send_is_refused_and_nothing_is_kept() {
        let session = opened();
        let before = session.reporting_settings().unwrap();
        for refused_settings in [
            settings("A", "monday", &[]),
            settings("A", "noday", &["monday"]),
            settings("A", "monday", &["monday", "noday"]),
            settings("../dehors", "monday", &["monday"]),
            settings(".caché", "monday", &["monday"]),
        ] {
            assert!(
                session.set_reporting_settings(&refused_settings).is_err(),
                "{refused_settings:?}"
            );
        }
        assert_eq!(session.reporting_settings().unwrap(), before);
    }

    #[test]
    fn a_date_that_does_not_exist_is_refused() {
        let session = opened();
        let error = session
            .open_weekly_reporting(Some("2026-02-30"))
            .unwrap_err();
        assert!(error.message.contains("jour invalide"), "{}", error.message);
        assert_eq!(error.key, "erreurs-jour-invalide");
    }
}
