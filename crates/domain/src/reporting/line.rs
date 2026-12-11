//! Ajouter une ligne de reporting : la ligne de liste `- texte` qu'on ajoute à la fin de la section d'un jour
//! (spécification `doc/specs/reporting-hebdomadaire.md`, § 8). Pur : le texte du reporting entre, le texte qui
//! change sort ; rien d'autre que l'insertion n'est jamais réécrit.

use std::fmt;

use super::WeekTexts;
use crate::crm::Day;
use crate::plain_text::heading;

/// Le niveau le plus profond d'un titre qui ferme la section du jour (`## …`).
const SECTION_LEVEL: usize = 2;

/// Pourquoi une ligne n'est pas ajoutée ; rien n'est alors changé.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RefusedReportingLine {
    /// Le texte de la ligne est vide, ou ne contient que des blancs.
    Empty,
}

impl fmt::Display for RefusedReportingLine {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Empty => f.write_str(
                "the text of the reporting line is empty: write what was done, nothing was added",
            ),
        }
    }
}

impl std::error::Error for RefusedReportingLine {}

/// Une ligne de reporting prête à être insérée : `- texte`, chaque ligne suivante en retrait de deux espaces,
/// terminée par un saut de ligne.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReportingLine(String);

impl ReportingLine {
    /// La ligne qui porte `text` : les blancs autour du texte et les fins de ligne `\r\n` ne comptent pas, une ligne
    /// vide du texte reste vide, les autres lignes sont en retrait de deux espaces (elles restent dans la puce).
    ///
    /// # Errors
    ///
    /// [`RefusedReportingLine::Empty`] si le texte est vide ou ne contient que des blancs.
    pub fn parse(text: &str) -> Result<Self, RefusedReportingLine> {
        let unified = text.replace("\r\n", "\n").replace('\r', "\n");
        let trimmed = unified.trim();
        if trimmed.is_empty() {
            return Err(RefusedReportingLine::Empty);
        }
        let mut line = String::new();
        for (index, part) in trimmed.split('\n').enumerate() {
            let part = part.trim_end();
            if index == 0 {
                line.push_str("- ");
                line.push_str(part);
            } else if !part.is_empty() {
                line.push_str("  ");
                line.push_str(part);
            }
            line.push('\n');
        }
        Ok(Self(line))
    }

    /// Le texte de la ligne, tel qu'il s'écrit dans le reporting.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Le reporting après l'ajout d'une ligne.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WithLine {
    /// Le nouveau texte du reporting.
    pub content: String,
    /// Vrai si la section du jour n'existait pas et vient d'être ajoutée à la fin.
    pub section_created: bool,
}

/// Une ligne qui ferme la section du jour : un titre de niveau 1 ou 2 (`# …`, `## …`). Les titres plus profonds
/// restent dans la section.
fn ends_a_section(line: &str) -> bool {
    heading(line.trim_end()).is_some_and(|found| found.level <= SECTION_LEVEL)
}

/// Où insérer une ligne dans la section dont le titre est `heading` : juste après son dernier contenu (ou après son
/// titre si elle est vide) ; rien si le texte n'a pas cette section.
fn insertion_point(content: &str, heading: &str) -> Option<usize> {
    let mut offset = 0;
    let mut insert_at = None;
    for current in content.split_inclusive('\n') {
        let end = offset + current.len();
        match insert_at {
            None if current.trim_end() == heading => insert_at = Some(end),
            Some(_) if ends_a_section(current) => break,
            Some(_) if !current.trim().is_empty() => insert_at = Some(end),
            _ => {}
        }
        offset = end;
    }
    insert_at
}

/// Le texte avec `line` insérée à la position `at` : un saut de ligne d'abord si le texte d'avant n'en finit pas par
/// un, une ligne vide après si une section suit sans séparation.
fn inserted(content: &str, at: usize, line: &ReportingLine) -> String {
    let (before, after) = content.split_at(at);
    let mut text = before.to_owned();
    if !before.ends_with('\n') {
        text.push('\n');
    }
    text.push_str(line.as_str());
    if after.lines().next().is_some_and(ends_a_section) {
        text.push('\n');
    }
    text.push_str(after);
    text
}

/// Le texte avec, à la fin, la section `heading` et `line` : une ligne vide avant le titre.
fn with_new_section(content: &str, heading: &str, line: &ReportingLine) -> String {
    let mut text = content.to_owned();
    if !text.is_empty() && !text.ends_with('\n') {
        text.push('\n');
    }
    if !text.is_empty() && !text.ends_with("\n\n") {
        text.push('\n');
    }
    text.push_str(&format!("{heading}\n"));
    text.push_str(line.as_str());
    text
}

/// Ajoute `line` à la fin de la section de `day` (le titre `## Lundi 30 novembre`, écrit avec `texts`) : juste après
/// son dernier contenu, avant la section suivante ou la fin du texte, avec une ligne vide avant la section suivante.
/// Sans section de ce jour, elle est ajoutée à la fin du texte, avec la ligne. Tout le reste du texte est gardé,
/// octet pour octet.
#[must_use]
pub fn with_line(content: &str, day: Day, texts: &WeekTexts, line: &ReportingLine) -> WithLine {
    let heading = format!("## {}", texts.section(day));
    match insertion_point(content, &heading) {
        Some(at) => WithLine {
            content: inserted(content, at, line),
            section_created: false,
        },
        None => WithLine {
            content: with_new_section(content, &heading, line),
            section_created: true,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::reporting::{ReportingSettings, ReportingWeek, Weekday, new_reporting};

    const FR: &str = include_str!("../../../../locales/fr/fichiers.ftl");
    const EN: &str = include_str!("../../../../locales/en/fichiers.ftl");

    fn texts() -> WeekTexts {
        WeekTexts::from_catalog(FR).unwrap()
    }

    fn day(text: &str) -> Day {
        Day::parse(text).unwrap()
    }

    fn line(text: &str) -> ReportingLine {
        ReportingLine::parse(text).unwrap()
    }

    fn added(content: &str, on: &str, text: &str) -> String {
        with_line(content, day(on), &texts(), &line(text)).content
    }

    const NEW: &str = "---\ntype: reporting\n---\n# Semaine 49 : du 30 novembre au 6 décembre 2026\n\n## Lundi 30 novembre\n\n## Mardi 1er décembre\n\n## Mercredi 2 décembre\n";

    #[test]
    fn a_line_is_a_bullet() {
        assert_eq!(line("revue du devis").as_str(), "- revue du devis\n");
    }

    #[test]
    fn the_blanks_around_the_text_do_not_count() {
        assert_eq!(
            line("  \n\t revue du devis \n\n ").as_str(),
            "- revue du devis\n"
        );
    }

    #[test]
    fn the_next_lines_of_a_text_are_indented_under_the_bullet() {
        assert_eq!(
            line("un\ndeux\n  trois").as_str(),
            "- un\n  deux\n    trois\n"
        );
    }

    #[test]
    fn a_blank_line_of_a_text_stays_empty_without_trailing_spaces() {
        assert_eq!(line("un\n\ndeux  ").as_str(), "- un\n\n  deux\n");
    }

    #[test]
    fn line_breaks_of_windows_and_old_macs_are_unified() {
        assert_eq!(
            line("un\r\ndeux\rtrois").as_str(),
            "- un\n  deux\n  trois\n"
        );
    }

    #[test]
    fn a_text_that_is_empty_or_blank_is_refused() {
        for text in ["", " ", "\n", " \t\r\n \n"] {
            assert_eq!(ReportingLine::parse(text), Err(RefusedReportingLine::Empty));
        }
        assert!(RefusedReportingLine::Empty.to_string().contains("is empty"));
    }

    #[test]
    fn a_line_goes_under_the_heading_of_an_empty_section_that_keeps_its_blank_line() {
        assert_eq!(
            added(NEW, "2026-11-30", "revue"),
            NEW.replace("## Lundi 30 novembre\n", "## Lundi 30 novembre\n- revue\n")
        );
    }

    #[test]
    fn a_line_goes_at_the_end_of_the_section_after_its_content_in_the_middle_of_the_file() {
        let content = NEW.replace(
            "## Mardi 1er décembre\n",
            "## Mardi 1er décembre\n- un\ntexte libre\n\n",
        );
        let result = added(&content, "2026-12-01", "deux");
        assert_eq!(
            result,
            NEW.replace(
                "## Mardi 1er décembre\n",
                "## Mardi 1er décembre\n- un\ntexte libre\n- deux\n\n"
            )
        );
        assert!(result.contains("- deux\n\n\n## Mercredi"));
    }

    #[test]
    fn a_hash_then_a_tab_or_a_level_three_heading_stays_in_the_section() {
        for line in ["#\tPas un titre", "### Détail", "#mot"] {
            let content = format!("# T\n\n## Lundi 30 novembre\n- un\n{line}\n");
            assert_eq!(
                added(&content, "2026-11-30", "deux"),
                format!("# T\n\n## Lundi 30 novembre\n- un\n{line}\n- deux\n"),
                "{line:?}"
            );
        }
    }

    #[test]
    fn a_heading_without_a_title_still_closes_the_section() {
        for heading in ["#", "##", "# ", "## "] {
            let content = format!("# T\n\n## Lundi 30 novembre\n- un\n{heading}\n- autre\n");
            assert_eq!(
                added(&content, "2026-11-30", "deux"),
                format!("# T\n\n## Lundi 30 novembre\n- un\n- deux\n\n{heading}\n- autre\n"),
                "{heading:?}"
            );
        }
    }

    #[test]
    fn the_blank_lines_after_the_content_stay_after_the_line() {
        let content = "# T\n\n## Lundi 30 novembre\n- un\n\n\n## Mardi 1er décembre\n";
        assert_eq!(
            added(content, "2026-11-30", "deux"),
            "# T\n\n## Lundi 30 novembre\n- un\n- deux\n\n\n## Mardi 1er décembre\n"
        );
    }

    #[test]
    fn a_line_in_the_last_section_goes_at_the_end_of_the_file() {
        assert_eq!(added(NEW, "2026-12-02", "fin"), format!("{NEW}- fin\n"));
        let with_content = format!("{NEW}- avant\n");
        assert_eq!(
            added(&with_content, "2026-12-02", "après"),
            format!("{NEW}- avant\n- après\n")
        );
    }

    #[test]
    fn a_file_without_a_final_line_break_gets_one_before_the_line() {
        assert_eq!(
            added("# T\n\n## Lundi 30 novembre\n- un", "2026-11-30", "deux"),
            "# T\n\n## Lundi 30 novembre\n- un\n- deux\n"
        );
        assert_eq!(
            added("# T\n\n## Lundi 30 novembre", "2026-11-30", "un"),
            "# T\n\n## Lundi 30 novembre\n- un\n"
        );
    }

    #[test]
    fn a_section_directly_followed_by_another_gets_a_blank_line_after_the_line() {
        assert_eq!(
            added(
                "# T\n## Lundi 30 novembre\n## Mardi 1er décembre\n",
                "2026-11-30",
                "un"
            ),
            "# T\n## Lundi 30 novembre\n- un\n\n## Mardi 1er décembre\n"
        );
        assert_eq!(
            added(
                "# T\n## Lundi 30 novembre\n- a\n# Autre\n",
                "2026-11-30",
                "un"
            ),
            "# T\n## Lundi 30 novembre\n- a\n- un\n\n# Autre\n"
        );
    }

    #[test]
    fn deeper_headings_stay_in_the_section() {
        let content = "# T\n\n## Lundi 30 novembre\n### Projet\n- a\n\n## Mardi 1er décembre\n";
        assert_eq!(
            added(content, "2026-11-30", "b"),
            "# T\n\n## Lundi 30 novembre\n### Projet\n- a\n- b\n\n## Mardi 1er décembre\n"
        );
    }

    #[test]
    fn a_missing_section_is_added_at_the_end_with_the_line() {
        // Le dimanche est inactif : pas de section dans le reporting neuf.
        assert_eq!(
            added(NEW, "2026-12-06", "week-end"),
            format!("{NEW}\n## Dimanche 6 décembre\n- week-end\n")
        );
        let created = with_line(NEW, day("2026-12-06"), &texts(), &line("x"));
        assert!(created.section_created);
        let found = with_line(NEW, day("2026-11-30"), &texts(), &line("x"));
        assert!(!found.section_created);
    }

    #[test]
    fn a_section_added_after_a_file_without_final_line_break_or_with_blank_lines_stays_tidy() {
        assert_eq!(
            added("# T\n\n## Mardi 1er décembre", "2026-11-30", "x"),
            "# T\n\n## Mardi 1er décembre\n\n## Lundi 30 novembre\n- x\n"
        );
        assert_eq!(
            added("# T\n\n", "2026-11-30", "x"),
            "# T\n\n## Lundi 30 novembre\n- x\n"
        );
        assert_eq!(added("", "2026-11-30", "x"), "## Lundi 30 novembre\n- x\n");
    }

    #[test]
    fn a_renamed_section_is_not_found_and_stays_untouched() {
        let content = "# T\n\n## Lundi (renommé)\n- a\n";
        assert_eq!(
            added(content, "2026-11-30", "b"),
            "# T\n\n## Lundi (renommé)\n- a\n\n## Lundi 30 novembre\n- b\n"
        );
    }

    #[test]
    fn the_section_is_found_by_its_whole_heading_not_by_a_prefix() {
        let content = "# T\n\n## Lundi 30 novembre (suite)\n- a\n";
        assert!(with_line(content, day("2026-11-30"), &texts(), &line("b")).section_created);
        let deeper = "# T\n\n### Lundi 30 novembre\n- a\n";
        assert!(with_line(deeper, day("2026-11-30"), &texts(), &line("b")).section_created);
    }

    #[test]
    fn a_heading_with_trailing_spaces_or_windows_line_breaks_is_found() {
        assert_eq!(
            added(
                "# T\r\n\r\n## Lundi 30 novembre  \r\n- a\r\n",
                "2026-11-30",
                "b"
            ),
            "# T\r\n\r\n## Lundi 30 novembre  \r\n- a\r\n- b\n"
        );
    }

    #[test]
    fn a_multi_line_text_is_inserted_whole() {
        assert_eq!(
            added(NEW, "2026-11-30", "appel\nsuite : devis\n\nrappeler"),
            NEW.replace(
                "## Lundi 30 novembre\n",
                "## Lundi 30 novembre\n- appel\n  suite : devis\n\n  rappeler\n"
            )
        );
    }

    #[test]
    fn a_heading_typed_in_a_text_never_becomes_a_section() {
        let result = added(NEW, "2026-11-30", "a\n## Mardi 1er décembre\nb");
        assert_eq!(
            result,
            NEW.replace(
                "## Lundi 30 novembre\n",
                "## Lundi 30 novembre\n- a\n  ## Mardi 1er décembre\n  b\n"
            )
        );
        // Une seconde ligne ajoutée au lundi retombe sur la même section, pas sur le titre du texte.
        let again = added(&result, "2026-11-30", "c");
        assert!(again.contains("  b\n- c\n\n## Mardi 1er décembre\n"));
    }

    #[test]
    fn a_repeated_call_adds_the_lines_in_order() {
        let first = added(NEW, "2026-12-01", "un");
        let second = added(&first, "2026-12-01", "deux");
        assert_eq!(
            second,
            NEW.replace(
                "## Mardi 1er décembre\n",
                "## Mardi 1er décembre\n- un\n- deux\n"
            )
        );
    }

    #[test]
    fn everything_else_is_kept_byte_for_byte() {
        let content = "---\ntype: reporting\ntags: [x]\n---\n# Titre  \n\nintro   \n\n## Lundi 30 novembre\n\n\t- a  \n\n## Mardi 1er décembre\n- é\n";
        let result = added(content, "2026-11-30", "b");
        let (before, after) = content.split_at(content.find("\n\n## Mardi").unwrap() + 1);
        assert_eq!(result, format!("{before}- b\n{after}"));
        assert!(result.contains("\n\t- a  \n"));
    }

    #[test]
    fn a_week_across_two_years_finds_the_section_of_each_year() {
        let week = ReportingWeek::containing(day("2026-01-01"), Weekday::Monday);
        let settings = ReportingSettings::default();
        let content = new_reporting(&week, &settings, &texts());
        assert!(content.contains("## Jeudi 1er janvier\n"));
        let result = added(&content, "2026-01-01", "an neuf");
        assert!(result.contains("## Jeudi 1er janvier\n- an neuf\n\n## Vendredi 2 janvier\n"));
        let december = added(&content, "2025-12-31", "réveillon");
        assert!(
            december.contains("## Mercredi 31 décembre\n- réveillon\n\n## Jeudi 1er janvier\n")
        );
    }

    #[test]
    fn the_heading_is_written_in_the_language_of_the_texts() {
        let english = WeekTexts::from_catalog(EN).unwrap();
        let result = with_line("# T\n", day("2026-12-01"), &english, &line("done"));
        assert_eq!(result.content, "# T\n\n## Tuesday, December 1\n- done\n");
        assert!(result.section_created);
    }
}
