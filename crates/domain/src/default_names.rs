//! Les noms par défaut que l'application écrit dans les fichiers de l'utilisateur (fiche 0119) :
//! le titre d'une note sans titre (« Sans titre »), le nom de son fichier (`sans-titre.md`), le nom
//! proposé à un export, le titre d'un événement créé d'un « + », le nom du dossier du journal et
//! celui de son modèle (« Journal »).
//!
//! Ils sont lus au catalogue de textes (`locales/<langue>/fichiers.ftl`, fiche 0110), embarqué à la
//! compilation : aucun accès au disque au lancement. La langue de travail est fixée une fois par
//! l'interface au démarrage ([`set_working_language`]) ; c'est le seul état partagé du domaine : les
//! noms par défaut sont demandés par une soixantaine d'appels, dans le domaine comme dans les cas
//! d'usage, qui n'ont pas à porter la langue. Sans langue fixée, ou pour une langue inconnue, c'est le
//! français, la langue de référence.
//!
//! Une note neuve est reconnue à son nom (`sans-titre`, `untitled`, `sem-titulo`, `senza-titolo`, `sin-titulo`, `ohne-titel`, avec ou sans numéro) dans
//! **toutes** les langues du catalogue, pas seulement dans la langue de travail : une note créée en
//! français reste neuve quand la langue passe à l'anglais.

use std::sync::LazyLock;
use std::sync::atomic::{AtomicUsize, Ordering};

use crate::file_name::kebab_case;

/// Le catalogue `fichiers.ftl` de chaque langue embarquée, la langue de référence en premier. Une langue
/// de plus s'ajoute ici et dans `locales/` ; le test de ce module refuse un dossier de langue oublié.
const CATALOGS: [(&str, &str); 6] = [
    ("fr", include_str!("../../../locales/fr/fichiers.ftl")),
    ("en", include_str!("../../../locales/en/fichiers.ftl")),
    ("pt-BR", include_str!("../../../locales/pt-BR/fichiers.ftl")),
    ("it", include_str!("../../../locales/it/fichiers.ftl")),
    ("es", include_str!("../../../locales/es/fichiers.ftl")),
    ("de", include_str!("../../../locales/de/fichiers.ftl")),
];
const UNTITLED_KEY: &str = "fichiers-sans-titre";
const JOURNAL_KEY: &str = "fichiers-journal";
const NUMBER_SEPARATOR: char = '-';

static EMBEDDED: LazyLock<Selection> = LazyLock::new(|| {
    #[expect(
        clippy::expect_used,
        reason = "le catalogue est embarqué à la compilation, un test le lit en entier"
    )]
    Selection::read(&CATALOGS).expect("le catalogue embarqué des noms par défaut est lisible")
});

/// Un nom de fichier de note neuve : le nom par défaut seul, ou suivi de son numéro (`-2`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum UntitledStem<'a> {
    /// `sans-titre`.
    Bare,
    /// `sans-titre-2` : le numéro, des chiffres.
    Numbered(&'a str),
}

/// Le catalogue ne donne pas les noms par défaut d'une langue.
#[derive(Debug, Clone, PartialEq, Eq)]
enum CatalogError {
    /// Aucune langue.
    NoLanguage,
    /// Le fichier de cette langue n'a pas la clé d'un nom par défaut.
    Missing(String),
    /// Le texte de cette langue sort de ce que Rust lit : une ligne, sans paramètre, non vide.
    Unsupported(String),
    /// Le texte de cette langue n'a ni lettre ni chiffre : il ne donne pas de nom de fichier.
    NoStem(String),
}

/// Les noms par défaut d'une langue.
#[derive(Debug)]
struct Names {
    code: String,
    untitled: String,
    stem: String,
    journal: String,
}

/// Les noms par défaut de toutes les langues, et celle qui est la langue de travail.
#[derive(Debug)]
struct Selection {
    /// La langue de référence d'abord ; jamais vide.
    languages: Vec<Names>,
    working: AtomicUsize,
}

impl Selection {
    /// Lit le nom « sans titre » de chaque langue ; la première est la langue de travail.
    fn read(catalogs: &[(&str, &str)]) -> Result<Self, CatalogError> {
        let languages = catalogs
            .iter()
            .map(|(code, catalog)| names_of(code, catalog))
            .collect::<Result<Vec<_>, _>>()?;
        if languages.is_empty() {
            return Err(CatalogError::NoLanguage);
        }
        Ok(Self {
            languages,
            working: AtomicUsize::new(0),
        })
    }

    /// Prend cette langue pour langue de travail ; une langue inconnue donne la langue de référence.
    /// Rend le code de la langue prise.
    fn select(&self, code: &str) -> &str {
        let position = self
            .languages
            .iter()
            .position(|names| names.code.eq_ignore_ascii_case(code))
            .unwrap_or(0);
        self.working.store(position, Ordering::Relaxed);
        &self.working().code
    }

    fn codes(&self) -> Vec<&str> {
        self.languages
            .iter()
            .map(|names| names.code.as_str())
            .collect()
    }

    fn working(&self) -> &Names {
        &self.languages[self.working_position()]
    }

    /// Le rang de la langue de travail dans la liste des langues, donc dans `CATALOGS`.
    fn working_position(&self) -> usize {
        self.working.load(Ordering::Relaxed)
    }

    fn untitled(&self) -> &str {
        &self.working().untitled
    }

    fn untitled_stem(&self) -> &str {
        &self.working().stem
    }

    fn journal(&self) -> &str {
        &self.working().journal
    }

    /// Le nom du journal dans chaque langue, sans doublon, la langue de travail d'abord.
    fn journal_names(&self) -> Vec<&str> {
        let working = self.working();
        let mut names = vec![working.journal.as_str()];
        for language in &self.languages {
            if !names.contains(&language.journal.as_str()) {
                names.push(&language.journal);
            }
        }
        names
    }

    /// Le nom d'une note neuve dans l'une des langues, avec son numéro s'il en a un.
    fn recognize<'a>(&self, stem: &'a str) -> Option<UntitledStem<'a>> {
        self.languages
            .iter()
            .find_map(|names| numbered_after(stem, &names.stem))
    }
}

fn names_of(code: &str, catalog: &str) -> Result<Names, CatalogError> {
    let untitled = text_of(catalog, UNTITLED_KEY).map_err(|error| error.of(code))?;
    let stem = kebab_case(untitled);
    if stem.is_empty() {
        return Err(CatalogError::NoStem(code.to_owned()));
    }
    let journal = text_of(catalog, JOURNAL_KEY).map_err(|error| error.of(code))?;
    Ok(Names {
        code: code.to_owned(),
        untitled: untitled.to_owned(),
        stem,
        journal: journal.to_owned(),
    })
}

/// Ce que `text_of` ne trouve pas, avant de savoir de quelle langue il parle.
enum ReadError {
    Missing,
    Unsupported,
}

impl ReadError {
    fn of(self, code: &str) -> CatalogError {
        match self {
            Self::Missing => CatalogError::Missing(code.to_owned()),
            Self::Unsupported => CatalogError::Unsupported(code.to_owned()),
        }
    }
}

/// Le texte de la clé `key` dans un fichier Fluent. Rust ne lit que `clé = texte` sur une ligne : un
/// paramètre `{ … }`, un texte sur plusieurs lignes ou un attribut ne se devinent pas, ils sont refusés.
fn text_of<'a>(catalog: &'a str, key: &str) -> Result<&'a str, ReadError> {
    let mut lines = catalog.lines();
    while let Some(line) = lines.next() {
        let Some((name, value)) = line.split_once('=') else {
            continue;
        };
        if name.trim() != key {
            continue;
        }
        let value = value.trim();
        let continued = lines
            .next()
            .is_some_and(|next| next.starts_with([' ', '\t']) && !next.trim().is_empty());
        return if value.is_empty() || value.contains(['{', '}']) || continued {
            Err(ReadError::Unsupported)
        } else {
            Ok(value)
        };
    }
    Err(ReadError::Missing)
}

/// Le numéro qui suit `name` dans `stem` (`sans-titre-2`), ou rien si `stem` est `name` seul ; `None` si
/// `stem` n'est ni l'un ni l'autre.
fn numbered_after<'a>(stem: &'a str, name: &str) -> Option<UntitledStem<'a>> {
    let rest = stem.strip_prefix(name)?;
    if rest.is_empty() {
        return Some(UntitledStem::Bare);
    }
    let number = rest.strip_prefix(NUMBER_SEPARATOR)?;
    (!number.is_empty() && number.chars().all(|c| c.is_ascii_digit()))
        .then_some(UntitledStem::Numbered(number))
}

/// Fixe la langue de travail (`fr`, `en`, `pt-BR`, `it`, `es`, `de`), celle des noms par défaut écrits à partir de
/// maintenant, et rend son code. Une langue que le catalogue n'a pas donne le français.
pub fn set_working_language(code: &str) -> &'static str {
    EMBEDDED.select(code)
}

/// Les codes des langues du catalogue (`fr`, `en`…), la langue de référence en premier : les langues que
/// l'application sait parler.
#[must_use]
pub fn language_codes() -> Vec<&'static str> {
    EMBEDDED.codes()
}

/// Le titre d'une note sans titre, dans la langue de travail : « Sans titre ».
#[must_use]
pub fn untitled() -> &'static str {
    EMBEDDED.untitled()
}

/// Le nom de fichier (sans extension) d'une note sans titre, dans la langue de travail : `sans-titre`.
#[must_use]
pub fn untitled_stem() -> &'static str {
    EMBEDDED.untitled_stem()
}

/// Le nom du dossier du journal, et du modèle dont part sa note du jour, dans la langue de travail : « Journal ».
#[must_use]
pub fn journal() -> &'static str {
    EMBEDDED.journal()
}

/// Le nom du journal dans chaque langue du catalogue, la langue de travail d'abord : un modèle de journal écrit
/// dans une autre langue que la langue de travail se reconnaît encore.
#[must_use]
pub fn journal_names() -> Vec<&'static str> {
    EMBEDDED.journal_names()
}

/// Le catalogue `fichiers.ftl` entier de la langue de travail : Rust y lit d'autres textes qu'il écrit dans
/// les fichiers (les noms de jours et de mois d'un reporting, `reporting::WeekTexts`).
pub(crate) fn working_catalog() -> &'static str {
    CATALOGS[EMBEDDED.working_position()].1
}

/// Le texte de la clé `key` dans un catalogue `fichiers.ftl` : rien si la clé manque ou si son texte sort de
/// ce que Rust lit (une ligne, sans paramètre `{ … }`).
pub(crate) fn catalog_text<'a>(catalog: &'a str, key: &str) -> Option<&'a str> {
    text_of(catalog, key).ok()
}

/// `stem` est-il le nom d'une note neuve, dans une langue du catalogue, et quel numéro porte-t-il ?
pub(crate) fn recognize_untitled(stem: &str) -> Option<UntitledStem<'_>> {
    EMBEDDED.recognize(stem)
}

#[cfg(test)]
mod tests {
    use super::*;

    const FR: &str = "# commentaire = piège\nfichiers-autre = Autre\nfichiers-sans-titre = Sans titre\nfichiers-journal = Journal\n";
    const EN: &str = "fichiers-sans-titre = Untitled\nfichiers-journal = Journal\n";
    const PT: &str = "fichiers-sans-titre = Sem título\nfichiers-journal = Diário\n";

    fn all() -> Selection {
        Selection::read(&[("fr", FR), ("en", EN), ("pt-BR", PT)]).unwrap()
    }

    #[test]
    fn the_untitled_name_is_read_from_the_catalog_of_the_first_language() {
        let names = all();
        assert_eq!(names.untitled(), "Sans titre");
        assert_eq!(names.untitled_stem(), "sans-titre");
    }

    #[test]
    fn a_language_gives_its_own_untitled_name_and_stem() {
        let names = all();
        names.select("en");
        assert_eq!(
            (names.untitled(), names.untitled_stem()),
            ("Untitled", "untitled")
        );
        names.select("pt-BR");
        assert_eq!(
            (names.untitled(), names.untitled_stem()),
            ("Sem título", "sem-titulo")
        );
    }

    #[test]
    fn a_language_code_is_compared_without_case_and_the_code_taken_is_the_catalog_one() {
        let names = all();
        assert_eq!(names.select("PT-br"), "pt-BR");
        assert_eq!(names.untitled(), "Sem título");
    }

    #[test]
    fn an_unknown_language_falls_back_to_the_first_one() {
        let names = all();
        names.select("en");
        assert_eq!(names.select("de"), "fr");
        assert_eq!(names.untitled(), "Sans titre");
    }

    #[test]
    fn the_journal_name_follows_the_working_language() {
        let names = all();
        assert_eq!(names.journal(), "Journal");
        names.select("pt-BR");
        assert_eq!(names.journal(), "Diário");
    }

    #[test]
    fn the_journal_names_of_all_languages_come_working_language_first_without_repeats() {
        let names = all();
        assert_eq!(names.journal_names(), ["Journal", "Diário"]);
        names.select("pt-BR");
        assert_eq!(names.journal_names(), ["Diário", "Journal"]);
    }

    #[test]
    fn a_new_note_is_recognized_whatever_the_language_that_named_it() {
        let names = all();
        names.select("en");
        assert_eq!(names.recognize("sans-titre"), Some(UntitledStem::Bare));
        assert_eq!(names.recognize("untitled"), Some(UntitledStem::Bare));
        assert_eq!(names.recognize("sem-titulo"), Some(UntitledStem::Bare));
        assert_eq!(
            names.recognize("sem-titulo-12"),
            Some(UntitledStem::Numbered("12"))
        );
        assert_eq!(
            names.recognize("sans-titre-2"),
            Some(UntitledStem::Numbered("2"))
        );
    }

    #[test]
    fn only_the_name_and_its_number_are_recognized() {
        let names = all();
        for stem in [
            "",
            "sans-titre-",
            "sans-titre-x",
            "sans-titre-2-3",
            "sans-titres",
            "ma-sans-titre",
            "untitled2",
        ] {
            assert_eq!(names.recognize(stem), None, "{stem}");
        }
    }

    #[test]
    fn a_catalog_without_the_key_is_refused() {
        assert_eq!(
            Selection::read(&[("fr", FR), ("en", "fichiers-autre = Other\n")]).unwrap_err(),
            CatalogError::Missing("en".to_owned())
        );
        assert_eq!(
            Selection::read(&[("fr", "fichiers-sans-titre = Sans titre\n")]).unwrap_err(),
            CatalogError::Missing("fr".to_owned())
        );
    }

    #[test]
    fn a_text_the_reader_would_misread_is_refused() {
        let refused = |catalog: &str| Selection::read(&[("fr", catalog)]).unwrap_err();
        let unsupported = CatalogError::Unsupported("fr".to_owned());
        assert_eq!(
            refused("fichiers-sans-titre = Sans { $nom }\n"),
            unsupported
        );
        assert_eq!(refused("fichiers-sans-titre = Sans }\n"), unsupported);
        assert_eq!(refused("fichiers-sans-titre =\n"), unsupported);
        assert_eq!(
            refused("fichiers-sans-titre = Sans\n    titre\n"),
            unsupported
        );
        assert_eq!(
            refused("fichiers-sans-titre = Sans\n\t.attribut = x\n"),
            unsupported
        );
    }

    #[test]
    fn a_name_without_a_letter_or_a_digit_gives_no_file_name_and_is_refused() {
        assert_eq!(
            Selection::read(&[("fr", "fichiers-sans-titre = …\n")]).unwrap_err(),
            CatalogError::NoStem("fr".to_owned())
        );
    }

    #[test]
    fn a_catalog_without_any_language_is_refused() {
        assert_eq!(Selection::read(&[]).unwrap_err(), CatalogError::NoLanguage);
    }

    #[test]
    fn a_text_followed_by_a_blank_line_is_read_whole() {
        let names = Selection::read(&[(
            "fr",
            "fichiers-sans-titre = Sans titre\n\nfichiers-journal = Journal\nfichiers-autre = x\n",
        )])
        .unwrap();
        assert_eq!(names.untitled(), "Sans titre");
    }

    #[test]
    fn the_embedded_catalog_speaks_french_english_portuguese_italian_spanish_then_german() {
        assert_eq!(language_codes(), ["fr", "en", "pt-BR", "it", "es", "de"]);
        let english = Selection::read(&CATALOGS).unwrap();
        assert_eq!(english.select("en"), "en");
        assert_eq!(
            (
                english.untitled(),
                english.untitled_stem(),
                english.journal()
            ),
            ("Untitled", "untitled", "Journal")
        );
        assert_eq!(
            english.recognize("sans-titre-3"),
            Some(UntitledStem::Numbered("3"))
        );
        assert_eq!(
            english.recognize("untitled-3"),
            Some(UntitledStem::Numbered("3"))
        );
    }

    #[test]
    fn brazilian_portuguese_names_and_recognizes_an_untitled_note() {
        let portuguese = Selection::read(&CATALOGS).unwrap();
        assert_eq!(portuguese.select("pt-BR"), "pt-BR");
        assert_eq!(
            (
                portuguese.untitled(),
                portuguese.untitled_stem(),
                portuguese.journal()
            ),
            ("Sem título", "sem-titulo", "Diário")
        );
        for stem in ["sans-titre-3", "untitled-3", "sem-titulo-3"] {
            assert_eq!(
                portuguese.recognize(stem),
                Some(UntitledStem::Numbered("3"))
            );
        }
        assert_eq!(portuguese.recognize("sem-titulo"), Some(UntitledStem::Bare));
        assert_eq!(portuguese.select("PT-br"), "pt-BR");
        assert_eq!(portuguese.select("pt-PT"), "fr");
    }

    #[test]
    fn italian_names_and_recognizes_an_untitled_note() {
        let italian = Selection::read(&CATALOGS).unwrap();
        assert_eq!(italian.select("it"), "it");
        assert_eq!(
            (
                italian.untitled(),
                italian.untitled_stem(),
                italian.journal()
            ),
            ("Senza titolo", "senza-titolo", "Diario")
        );
        for stem in [
            "sans-titre-3",
            "untitled-3",
            "sem-titulo-3",
            "senza-titolo-3",
        ] {
            assert_eq!(italian.recognize(stem), Some(UntitledStem::Numbered("3")));
        }
        assert_eq!(italian.recognize("senza-titolo"), Some(UntitledStem::Bare));
        assert_eq!(italian.select("IT"), "it");
        assert_eq!(italian.select("it-CH"), "fr");
    }

    #[test]
    fn spanish_names_and_recognizes_an_untitled_note() {
        let spanish = Selection::read(&CATALOGS).unwrap();
        assert_eq!(spanish.select("es"), "es");
        assert_eq!(
            (
                spanish.untitled(),
                spanish.untitled_stem(),
                spanish.journal()
            ),
            ("Sin título", "sin-titulo", "Diario")
        );
        for stem in [
            "sans-titre-3",
            "untitled-3",
            "senza-titolo-3",
            "sin-titulo-3",
        ] {
            assert_eq!(spanish.recognize(stem), Some(UntitledStem::Numbered("3")));
        }
        assert_eq!(spanish.recognize("sin-titulo"), Some(UntitledStem::Bare));
        // Le journal italien et le journal espagnol s'écrivent pareil : un seul nom.
        assert_eq!(
            spanish.journal_names(),
            ["Diario", "Journal", "Diário", "Tagebuch"]
        );
        assert_eq!(spanish.select("ES"), "es");
        assert_eq!(spanish.select("es-MX"), "fr");
    }

    #[test]
    fn german_names_and_recognizes_an_untitled_note() {
        let german = Selection::read(&CATALOGS).unwrap();
        assert_eq!(german.select("de"), "de");
        assert_eq!(
            (german.untitled(), german.untitled_stem(), german.journal()),
            ("Ohne Titel", "ohne-titel", "Tagebuch")
        );
        for stem in ["sans-titre-3", "untitled-3", "sin-titulo-3", "ohne-titel-3"] {
            assert_eq!(german.recognize(stem), Some(UntitledStem::Numbered("3")));
        }
        assert_eq!(german.recognize("ohne-titel"), Some(UntitledStem::Bare));
        assert_eq!(
            german.journal_names(),
            ["Tagebuch", "Journal", "Diário", "Diario"]
        );
        assert_eq!(german.select("DE"), "de");
        assert_eq!(german.select("de-AT"), "fr");
    }

    #[test]
    fn the_working_catalog_is_the_embedded_catalog_of_the_files_texts() {
        let catalog = working_catalog();
        assert!(catalog.contains("fichiers-sans-titre"));
        assert!(catalog.contains("fichiers-reporting-jours"));
    }

    #[test]
    fn every_catalog_on_disk_is_embedded_and_readable() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../locales");
        let mut found: Vec<String> = std::fs::read_dir(root)
            .unwrap()
            .map(|entry| entry.unwrap())
            .filter(|entry| entry.path().join("fichiers.ftl").is_file())
            .map(|entry| entry.file_name().into_string().unwrap())
            .collect();
        found.sort();
        let mut embedded: Vec<&str> = CATALOGS.iter().map(|(code, _)| *code).collect();
        embedded.sort_unstable();
        assert_eq!(found, embedded);
        assert!(Selection::read(&CATALOGS).is_ok());
    }
}
