//! Les textes d'un reporting : les noms des jours et des mois, leurs abréviations, et les modèles de date, de titre et de
//! section, lus dans `locales/<langue>/fichiers.ftl` (voir `default_names` pour le format que Rust lit).

use crate::crm::Day;
use crate::default_names::{catalog_text, working_catalog};

use super::weekday::Weekday;

const WEEKDAYS_KEY: &str = "fichiers-reporting-jours";
const MONTHS_KEY: &str = "fichiers-reporting-mois";
const ABBREVIATIONS_KEY: &str = "fichiers-reporting-mois-abreges";
const FIRST_KEY: &str = "fichiers-reporting-premier";
const DATE_KEY: &str = "fichiers-reporting-date";
const DATE_YEAR_KEY: &str = "fichiers-reporting-date-annee";
const TITLE_KEY: &str = "fichiers-reporting-titre";
const SECTION_KEY: &str = "fichiers-reporting-section";

/// Ce que le catalogue ne donne pas pour un reporting.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TextsError {
    /// La clé manque, ou son texte sort de ce que Rust lit.
    Missing(&'static str),
    /// La liste de cette clé n'a pas le bon nombre de mots.
    WrongCount {
        /// La clé de la liste.
        key: &'static str,
        /// Le nombre de mots attendus.
        expected: usize,
        /// Le nombre de mots trouvés.
        found: usize,
    },
    /// Une abréviation de mois n'a pas trois lettres sans accent.
    BadAbbreviation(String),
}

/// Les textes d'un reporting dans une langue.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WeekTexts {
    weekdays: [String; 7],
    months: [String; 12],
    abbreviations: [String; 12],
    first: String,
    date: String,
    date_year: String,
    title: String,
    section: String,
}

impl WeekTexts {
    /// Les textes lus dans un catalogue `fichiers.ftl`.
    ///
    /// # Errors
    ///
    /// [`TextsError`] si une clé manque, si une liste n'a pas ses 7 ou 12 mots, ou si une abréviation n'a pas trois
    /// lettres sans accent (elle sert dans un nom de fichier).
    pub fn from_catalog(catalog: &str) -> Result<Self, TextsError> {
        let text = |key: &'static str| {
            catalog_text(catalog, key)
                .map(str::to_owned)
                .ok_or(TextsError::Missing(key))
        };
        let abbreviations: [String; 12] = list(catalog, ABBREVIATIONS_KEY)?;
        if let Some(bad) = abbreviations.iter().find(|name| {
            name.chars().count() != 3 || !name.chars().all(|c| c.is_ascii_alphabetic())
        }) {
            return Err(TextsError::BadAbbreviation(bad.clone()));
        }
        Ok(Self {
            weekdays: list(catalog, WEEKDAYS_KEY)?,
            months: list(catalog, MONTHS_KEY)?,
            abbreviations,
            first: text(FIRST_KEY)?,
            date: text(DATE_KEY)?,
            date_year: text(DATE_YEAR_KEY)?,
            title: text(TITLE_KEY)?,
            section: text(SECTION_KEY)?,
        })
    }

    /// Les textes de la langue de travail (`default_names::set_working_language`).
    #[must_use]
    pub fn working() -> Self {
        #[expect(
            clippy::expect_used,
            reason = "le catalogue est embarqué à la compilation, un test lit chaque langue en entier"
        )]
        Self::from_catalog(working_catalog())
            .expect("le catalogue embarqué des textes d'un reporting est lisible")
    }

    /// Le nom d'un jour de la semaine, avec une majuscule : `Lundi`.
    #[must_use]
    pub fn weekday(&self, day: Weekday) -> &str {
        &self.weekdays[day.index()]
    }

    /// Les sept noms de jours, du lundi au dimanche.
    #[must_use]
    pub fn weekdays(&self) -> &[String; 7] {
        &self.weekdays
    }

    /// L'abréviation du mois de `day` pour un nom de fichier : `Nov`.
    pub(super) fn abbreviation(&self, day: Day) -> &str {
        &self.abbreviations[month_index(day)]
    }

    /// La date de `day` sans année : `30 novembre`, `1er décembre`.
    pub(super) fn date(&self, day: Day) -> String {
        let number = if day.day_of_month() == 1 {
            self.first.clone()
        } else {
            day.day_of_month().to_string()
        };
        fill(
            &self.date,
            &[
                ("<jour>", &number),
                ("<mois>", &self.months[month_index(day)]),
            ],
        )
    }

    /// La date de `day` avec son année : `6 décembre 2026`.
    pub(super) fn date_with_year(&self, day: Day) -> String {
        fill(
            &self.date_year,
            &[
                ("<date>", &self.date(day)),
                ("<annee>", &day.year().to_string()),
            ],
        )
    }

    /// Le titre d'un reporting : `Semaine 49 : du 30 novembre au 6 décembre 2026`.
    pub(super) fn title(&self, number: u32, first: Day, last: Day) -> String {
        let start = if first.year() == last.year() {
            self.date(first)
        } else {
            self.date_with_year(first)
        };
        fill(
            &self.title,
            &[
                ("<semaine>", &format!("{number:02}")),
                ("<debut>", &start),
                ("<fin>", &self.date_with_year(last)),
            ],
        )
    }

    /// Le titre de la section d'un jour : `Lundi 30 novembre`.
    pub(super) fn section(&self, day: Day) -> String {
        fill(
            &self.section,
            &[
                ("<jour-semaine>", self.weekday(Weekday::of(day))),
                ("<date>", &self.date(day)),
            ],
        )
    }
}

fn month_index(day: Day) -> usize {
    usize::try_from(day.month() - 1).unwrap_or(0)
}

/// `pattern` où chaque morceau `<nom>` est remplacé par sa valeur.
fn fill(pattern: &str, values: &[(&str, &str)]) -> String {
    values
        .iter()
        .fold(pattern.to_owned(), |text, (name, value)| {
            text.replace(name, value)
        })
}

/// La liste de `N` mots de la clé `key`.
fn list<const N: usize>(catalog: &str, key: &'static str) -> Result<[String; N], TextsError> {
    let text = catalog_text(catalog, key).ok_or(TextsError::Missing(key))?;
    let words: Vec<String> = text.split_whitespace().map(str::to_owned).collect();
    let found = words.len();
    words.try_into().map_err(|_| TextsError::WrongCount {
        key,
        expected: N,
        found,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const FR: &str = "\
fichiers-reporting-jours = Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche
fichiers-reporting-mois = janvier février mars avril mai juin juillet août septembre octobre novembre décembre
fichiers-reporting-mois-abreges = Jan Fev Mar Avr Mai Jun Jul Aou Sep Oct Nov Dec
fichiers-reporting-premier = 1er
fichiers-reporting-date = <jour> <mois>
fichiers-reporting-date-annee = <date> <annee>
fichiers-reporting-titre = Semaine <semaine> : du <debut> au <fin>
fichiers-reporting-section = <jour-semaine> <date>
";

    fn day(text: &str) -> Day {
        Day::parse(text).unwrap()
    }

    fn french() -> WeekTexts {
        WeekTexts::from_catalog(FR).unwrap()
    }

    #[test]
    fn the_names_of_the_days_come_from_the_catalog() {
        let texts = french();
        assert_eq!(texts.weekday(Weekday::Monday), "Lundi");
        assert_eq!(texts.weekday(Weekday::Sunday), "Dimanche");
        assert_eq!(texts.weekdays()[2], "Mercredi");
    }

    #[test]
    fn a_date_is_written_without_year_and_the_first_of_the_month_has_its_own_word() {
        let texts = french();
        assert_eq!(texts.date(day("2026-11-30")), "30 novembre");
        assert_eq!(texts.date(day("2026-12-01")), "1er décembre");
        assert_eq!(texts.date(day("2026-12-06")), "6 décembre");
        assert_eq!(texts.date(day("2026-01-31")), "31 janvier");
        assert_eq!(texts.date_with_year(day("2026-12-06")), "6 décembre 2026");
    }

    #[test]
    fn the_title_says_the_first_and_the_last_day_with_the_year_of_the_last() {
        let texts = french();
        assert_eq!(
            texts.title(49, day("2026-11-30"), day("2026-12-06")),
            "Semaine 49 : du 30 novembre au 6 décembre 2026"
        );
        assert_eq!(
            texts.title(9, day("2026-02-23"), day("2026-03-01")),
            "Semaine 09 : du 23 février au 1er mars 2026"
        );
    }

    #[test]
    fn a_week_across_two_years_says_the_year_of_its_first_day_too() {
        assert_eq!(
            french().title(1, day("2025-12-29"), day("2026-01-04")),
            "Semaine 01 : du 29 décembre 2025 au 4 janvier 2026"
        );
    }

    #[test]
    fn a_section_title_is_the_weekday_then_the_date() {
        let texts = french();
        assert_eq!(texts.section(day("2026-11-30")), "Lundi 30 novembre");
        assert_eq!(texts.section(day("2026-12-01")), "Mardi 1er décembre");
        assert_eq!(texts.section(day("2026-12-06")), "Dimanche 6 décembre");
    }

    #[test]
    fn a_month_abbreviation_has_three_letters_without_accent() {
        let texts = french();
        assert_eq!(texts.abbreviation(day("2026-11-30")), "Nov");
        assert_eq!(texts.abbreviation(day("2026-02-01")), "Fev");
        assert_eq!(texts.abbreviation(day("2026-08-01")), "Aou");
        assert_eq!(texts.abbreviation(day("2026-12-01")), "Dec");
    }

    #[test]
    fn a_catalog_without_a_key_is_refused() {
        for key in [
            WEEKDAYS_KEY,
            MONTHS_KEY,
            ABBREVIATIONS_KEY,
            FIRST_KEY,
            DATE_KEY,
            DATE_YEAR_KEY,
            TITLE_KEY,
            SECTION_KEY,
        ] {
            let without: String = FR
                .lines()
                .filter(|line| !line.starts_with(key) || line.starts_with(&format!("{key}-")))
                .map(|line| format!("{line}\n"))
                .collect();
            assert_eq!(
                WeekTexts::from_catalog(&without),
                Err(TextsError::Missing(key)),
                "{key}"
            );
        }
    }

    #[test]
    fn a_list_with_the_wrong_number_of_words_is_refused() {
        let short = FR.replace(
            "Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche",
            "Lundi Mardi",
        );
        assert_eq!(
            WeekTexts::from_catalog(&short),
            Err(TextsError::WrongCount {
                key: WEEKDAYS_KEY,
                expected: 7,
                found: 2
            })
        );
        let long = FR.replace("décembre", "décembre treizième");
        assert_eq!(
            WeekTexts::from_catalog(&long),
            Err(TextsError::WrongCount {
                key: MONTHS_KEY,
                expected: 12,
                found: 13
            })
        );
    }

    #[test]
    fn an_abbreviation_that_is_not_three_plain_letters_is_refused() {
        for bad in ["Févr", "Fé", "F1v", "Fév"] {
            let catalog = FR.replace(" Fev ", &format!(" {bad} "));
            assert_eq!(
                WeekTexts::from_catalog(&catalog),
                Err(TextsError::BadAbbreviation(bad.to_owned())),
                "{bad}"
            );
        }
    }

    #[test]
    fn a_text_with_a_parameter_the_reader_cannot_read_is_refused() {
        let catalog = FR.replace("<jour> <mois>", "{ $jour } <mois>");
        assert_eq!(
            WeekTexts::from_catalog(&catalog),
            Err(TextsError::Missing(DATE_KEY))
        );
    }

    #[test]
    fn every_embedded_language_has_all_its_reporting_texts() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../locales");
        for language in crate::default_names::language_codes() {
            let catalog =
                std::fs::read_to_string(root.join(language).join("fichiers.ftl")).unwrap();
            let texts = WeekTexts::from_catalog(&catalog)
                .unwrap_or_else(|error| panic!("{language} : {error:?}"));
            // Le titre d'une semaine ordinaire remplit tous ses morceaux.
            let title = texts.title(49, day("2026-11-30"), day("2026-12-06"));
            assert!(!title.contains('<'), "{language} : {title}");
            let section = texts.section(day("2026-12-01"));
            assert!(!section.contains('<'), "{language} : {section}");
        }
    }
}
