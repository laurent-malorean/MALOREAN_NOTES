//! La langue de travail des noms par défaut (fiche 0119), seule : l'état qu'elle fixe est celui du
//! processus, ce test a donc son propre binaire, que les tests du crate ne partagent pas.

use domain::FileName;
use domain::default_names::{
    journal, journal_names, set_working_language, untitled, untitled_stem,
};
use domain::export::{ExportFormat, export_file_name};
use domain::title::displayed_title_of_note;

#[test]
fn the_working_language_is_french_until_the_interface_sets_it() {
    assert_eq!(untitled(), "Sans titre");
    assert_eq!(untitled_stem(), "sans-titre");
    assert_eq!(journal(), "Journal");
    assert_eq!(journal_names(), ["Journal", "Diário", "Diario", "Tagebuch"]);
    assert_eq!(FileName::from_title(None).as_str(), "sans-titre.md");
    assert_eq!(export_file_name("", ExportFormat::Pdf), "Sans titre.pdf");
    let name = FileName::parse("sans-titre-2.md").unwrap();
    assert_eq!(displayed_title_of_note("", &name), "Sans titre 2");
}

#[test]
fn a_language_the_catalog_does_not_have_leaves_the_names_in_french() {
    assert_eq!(set_working_language("ja"), "fr");
    assert_eq!(untitled(), "Sans titre");
    assert_eq!(set_working_language("FR"), "fr");
    assert_eq!(untitled(), "Sans titre");
}
