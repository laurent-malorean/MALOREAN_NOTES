//! Les catalogues de `locales/` sur le disque et ceux que le domaine embarque : le domaine n'a aucune
//! entrée ni sortie, c'est donc ici qu'on lit le disque pour prouver qu'ils concordent (les six langues
//! sont embarquées, chacune a ses textes du reporting).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::path::{Path, PathBuf};

use domain::crm::Day;
use domain::default_names::language_codes;
use domain::reporting::{
    ReportingSettings, ReportingWeek, WeekTexts, Weekday, file_name, new_reporting,
};

fn locales() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../locales")
}

fn catalog_of(language: &str) -> String {
    fs::read_to_string(locales().join(language).join("fichiers.ftl")).unwrap()
}

#[test]
fn every_catalog_on_disk_is_embedded_and_readable() {
    let mut found: Vec<String> = fs::read_dir(locales())
        .unwrap()
        .map(|entry| entry.unwrap())
        .filter(|entry| entry.path().join("fichiers.ftl").is_file())
        .map(|entry| entry.file_name().into_string().unwrap())
        .collect();
    found.sort();
    let mut embedded = language_codes();
    embedded.sort_unstable();
    // Lire la liste des langues lit aussi les catalogues embarqués : l'un illisible la ferait échouer.
    assert_eq!(found, embedded);
}

#[test]
fn each_language_writes_its_own_title_and_first_section_and_file_name() {
    let week = ReportingWeek::containing(Day::parse("2026-11-30").unwrap(), Weekday::Monday);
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
        let texts = WeekTexts::from_catalog(&catalog_of(language)).unwrap();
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

#[test]
fn every_embedded_language_has_all_its_reporting_texts() {
    let week = ReportingWeek::containing(Day::parse("2026-11-30").unwrap(), Weekday::Monday);
    for language in language_codes() {
        let texts = WeekTexts::from_catalog(&catalog_of(language))
            .unwrap_or_else(|error| panic!("{language} : {error:?}"));
        // Le titre et chaque section d'une semaine ordinaire remplissent tous leurs morceaux.
        let content = new_reporting(&week, &ReportingSettings::default(), &texts);
        assert!(!content.contains('<'), "{language} : {content}");
    }
}
