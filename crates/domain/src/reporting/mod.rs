//! Le reporting de la semaine : un fichier par semaine, rangé par année dans le dossier des reportings
//! (spécification `doc/specs/reporting-hebdomadaire.md`, format `doc/format/reporting.md`).
//!
//! Ici, tout ce qui est pur : la semaine d'un jour, le nom du fichier, le sous-dossier de l'année, ce qui fait que
//! la semaine existe déjà, et le texte d'un reporting neuf. Lire et écrire les fichiers revient à l'application.

mod line;
mod settings;
mod texts;
mod week;
mod weekday;

pub use line::{RefusedReportingLine, ReportingLine, WithLine, with_line};
pub use settings::{ActiveDays, DEFAULT_FOLDER, ReportingSettings};
pub use texts::{TextsError, WeekTexts};
pub use week::ReportingWeek;
pub use weekday::Weekday;

use crate::{FileName, Folder, FolderName};

/// La valeur de la propriété `type:` d'un reporting.
pub const TYPE: &str = "reporting";

/// Le nom du fichier d'une semaine : `49-30Nov-06Dec.md`, le numéro sur deux chiffres, le premier et le dernier jour
/// (jour sur deux chiffres, mois sur trois lettres). Les jours actifs ne le changent pas.
#[must_use]
pub fn file_name(week: &ReportingWeek, texts: &WeekTexts) -> FileName {
    let (first, last) = (week.first(), week.last());
    let name = format!(
        "{:02}-{:02}{}-{:02}{}.md",
        week.number(),
        first.day_of_month(),
        texts.abbreviation(first),
        last.day_of_month(),
        texts.abbreviation(last)
    );
    FileName::parse(&name)
        .unwrap_or_else(|_| unreachable!("un nom de reporting est un nom de fichier"))
}

/// Le dossier de l'année de la semaine, dans le dossier des reportings : `agenda52/2026`.
#[must_use]
pub fn year_folder(week: &ReportingWeek, settings: &ReportingSettings) -> Folder {
    let year = FolderName::parse(&format!("{:04}", week.year()))
        .unwrap_or_else(|_| unreachable!("une année sur quatre chiffres est un nom de dossier"));
    settings.folder.join(year)
}

/// Ce fichier est-il le reporting de cette semaine ? Oui si son nom commence par le numéro de la semaine et un tiret
/// (`49-`) : le nom a pu être écrit dans une autre langue, ou avec un autre premier jour de la semaine.
#[must_use]
pub fn is_file_of(name: &FileName, week: &ReportingWeek) -> bool {
    name.as_str().starts_with(&format!("{:02}-", week.number()))
}

/// Le texte d'un reporting neuf : l'en-tête `type: reporting`, le titre de la semaine, puis une section `##` par jour
/// actif, dans l'ordre à partir du premier jour de la semaine.
#[must_use]
pub fn new_reporting(
    week: &ReportingWeek,
    settings: &ReportingSettings,
    texts: &WeekTexts,
) -> String {
    let mut content = format!(
        "---\ntype: {TYPE}\n---\n# {}\n",
        texts.title(week.number(), week.first(), week.last())
    );
    for day in week.days() {
        if settings.active_days.contains(Weekday::of(day)) {
            content.push_str(&format!("\n## {}\n", texts.section(day)));
        }
    }
    content
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::crm::Day;

    const FR: &str = include_str!("../../../../locales/fr/fichiers.ftl");
    const EN: &str = include_str!("../../../../locales/en/fichiers.ftl");

    fn texts() -> WeekTexts {
        WeekTexts::from_catalog(FR).unwrap()
    }

    fn week(day: &str, start: Weekday) -> ReportingWeek {
        ReportingWeek::containing(Day::parse(day).unwrap(), start)
    }

    #[test]
    fn a_week_file_is_named_after_its_number_and_its_first_and_last_day() {
        let name = file_name(&week("2026-11-30", Weekday::Monday), &texts());
        assert_eq!(name.as_str(), "49-30Nov-06Dec.md");
    }

    #[test]
    fn a_week_across_two_years_is_named_with_the_months_of_both() {
        let name = file_name(&week("2026-01-02", Weekday::Monday), &texts());
        assert_eq!(name.as_str(), "01-29Dec-04Jan.md");
        let name = file_name(&week("2025-12-25", Weekday::Monday), &texts());
        assert_eq!(name.as_str(), "52-22Dec-28Dec.md");
    }

    #[test]
    fn the_day_has_two_digits_and_the_number_has_two_digits() {
        let name = file_name(&week("2026-03-04", Weekday::Monday), &texts());
        assert_eq!(name.as_str(), "10-02Mar-08Mar.md");
        let name = file_name(&week("2026-01-07", Weekday::Monday), &texts());
        assert_eq!(name.as_str(), "02-05Jan-11Jan.md");
    }

    #[test]
    fn the_month_abbreviations_follow_the_language() {
        let english = WeekTexts::from_catalog(EN).unwrap();
        let name = file_name(&week("2026-02-18", Weekday::Monday), &english);
        assert_eq!(name.as_str(), "08-16Feb-22Feb.md");
        let name = file_name(&week("2026-08-18", Weekday::Monday), &english);
        assert_eq!(name.as_str(), "34-17Aug-23Aug.md");
        let name = file_name(&week("2026-08-18", Weekday::Monday), &texts());
        assert_eq!(name.as_str(), "34-17Aou-23Aou.md");
    }

    #[test]
    fn the_file_name_does_not_depend_on_the_active_days() {
        let week = week("2026-11-30", Weekday::Monday);
        assert_eq!(file_name(&week, &texts()).as_str(), "49-30Nov-06Dec.md");
    }

    #[test]
    fn a_week_is_kept_in_the_folder_of_its_year_inside_the_reportings_folder() {
        let settings = ReportingSettings::default();
        let folder = year_folder(&week("2026-11-30", Weekday::Monday), &settings);
        assert_eq!(folder.to_path(), "agenda52/2026");
        let folder = year_folder(&week("2026-01-01", Weekday::Monday), &settings);
        assert_eq!(folder.to_path(), "agenda52/2026");
        let folder = year_folder(&week("2027-01-01", Weekday::Monday), &settings);
        assert_eq!(folder.to_path(), "agenda52/2026");
        let settings = ReportingSettings {
            folder: Folder::parse("Perso/Suivi").unwrap(),
            ..ReportingSettings::default()
        };
        let folder = year_folder(&week("0900-05-05", Weekday::Monday), &settings);
        assert_eq!(folder.to_path(), "Perso/Suivi/0900");
    }

    #[test]
    fn a_week_exists_when_a_file_name_starts_with_its_number_and_a_dash() {
        let week = week("2026-11-30", Weekday::Monday);
        let is = |name: &str| is_file_of(&FileName::parse(name).unwrap(), &week);
        assert!(is("49-30Nov-06Dec.md"));
        assert!(is("49-29Nov-05Dec.md"));
        assert!(is("49-Nov30-Dec06.md"));
        assert!(is("49-.md"));
        assert!(!is("48-23Nov-29Nov.md"));
        assert!(!is("490-30Nov-06Dec.md"));
        assert!(!is("49.md"));
        assert!(!is("x49-30Nov-06Dec.md"));
        assert!(!is("9-30Nov-06Dec.md"));
    }

    #[test]
    fn a_new_reporting_has_its_header_its_title_and_a_section_per_active_day() {
        let week = week("2026-11-30", Weekday::Monday);
        assert_eq!(
            new_reporting(&week, &ReportingSettings::default(), &texts()),
            "---\ntype: reporting\n---\n# Semaine 49 : du 30 novembre au 6 décembre 2026\n\
             \n## Lundi 30 novembre\n\
             \n## Mardi 1er décembre\n\
             \n## Mercredi 2 décembre\n\
             \n## Jeudi 3 décembre\n\
             \n## Vendredi 4 décembre\n"
        );
    }

    #[test]
    fn the_inactive_days_have_no_section() {
        let week = week("2026-11-30", Weekday::Monday);
        let settings = ReportingSettings {
            active_days: ActiveDays::from_days(&[Weekday::Wednesday, Weekday::Sunday]).unwrap(),
            ..ReportingSettings::default()
        };
        assert_eq!(
            new_reporting(&week, &settings, &texts()),
            "---\ntype: reporting\n---\n# Semaine 49 : du 30 novembre au 6 décembre 2026\n\
             \n## Mercredi 2 décembre\n\
             \n## Dimanche 6 décembre\n"
        );
    }

    #[test]
    fn the_sections_follow_the_first_day_of_the_week() {
        let week = week("2026-11-30", Weekday::Sunday);
        let settings = ReportingSettings {
            active_days: ActiveDays::from_days(&Weekday::ALL).unwrap(),
            week_start: Weekday::Sunday,
            ..ReportingSettings::default()
        };
        let content = new_reporting(&week, &settings, &texts());
        let sections: Vec<&str> = content
            .lines()
            .filter(|line| line.starts_with("## "))
            .collect();
        assert_eq!(
            sections,
            [
                "## Dimanche 29 novembre",
                "## Lundi 30 novembre",
                "## Mardi 1er décembre",
                "## Mercredi 2 décembre",
                "## Jeudi 3 décembre",
                "## Vendredi 4 décembre",
                "## Samedi 5 décembre"
            ]
        );
        assert!(content.contains("# Semaine 48 : du 29 novembre au 5 décembre 2026"));
    }

    #[test]
    fn a_new_reporting_is_a_reporting_for_the_note_type_reader() {
        let week = week("2026-11-30", Weekday::Monday);
        let content = new_reporting(&week, &ReportingSettings::default(), &texts());
        assert_eq!(crate::front_matter::declared_type(&content), Some(TYPE));
    }

    #[test]
    fn each_language_writes_its_own_title_and_first_section_and_file_name() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../locales");
        let week = week("2026-11-30", Weekday::Monday);
        let settings = ReportingSettings::default();
        let expected = [
            (
                "fr",
                "49-30Nov-06Dec.md",
                "# Semaine 49 : du 30 novembre au 6 décembre 2026",
                "## Mardi 1er décembre",
            ),
            (
                "en",
                "49-30Nov-06Dec.md",
                "# Week 49: from November 30 to December 6, 2026",
                "## Tuesday, December 1",
            ),
            (
                "pt-BR",
                "49-30Nov-06Dez.md",
                "# Semana 49: de 30 de novembro a 6 de dezembro de 2026",
                "## Terça-feira, 1º de dezembro",
            ),
            (
                "it",
                "49-30Nov-06Dic.md",
                "# Settimana 49: dal 30 novembre al 6 dicembre 2026",
                "## Martedì 1º dicembre",
            ),
            (
                "es",
                "49-30Nov-06Dic.md",
                "# Semana 49: del 30 de noviembre al 6 de diciembre de 2026",
                "## Martes, 1 de diciembre",
            ),
            (
                "de",
                "49-30Nov-06Dez.md",
                "# Woche 49: vom 30. November bis 6. Dezember 2026",
                "## Dienstag, 1. Dezember",
            ),
        ];
        for (language, file, title, section) in expected {
            let catalog =
                std::fs::read_to_string(root.join(language).join("fichiers.ftl")).unwrap();
            let texts = WeekTexts::from_catalog(&catalog).unwrap();
            assert_eq!(file_name(&week, &texts).as_str(), file, "{language}");
            let content = new_reporting(&week, &settings, &texts);
            assert!(
                content.starts_with(&format!("---\ntype: reporting\n---\n{title}\n\n")),
                "{language} : {content}"
            );
            assert!(
                content.contains(&format!("\n{section}\n")),
                "{language} : {content}"
            );
        }
    }
}
