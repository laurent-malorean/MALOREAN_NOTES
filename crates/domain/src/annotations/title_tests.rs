//! Le titre d'une note, son renommage et son nom de fichier ne voient jamais une marque
//! d'annotation (`doc/specs/annotations.md`, § 2.10).

use super::*;
use crate::saving::plan_save;
use crate::title::{Title, displayed_title, retitled};
use crate::{FileName, Modified, NotePath, NoteSummary};

const LEVEL_TWO: &str =
    "# Courses\n\n## Le ==devis==[^a-7k2q] de mars\n\nTexte.\n\n[^a-7k2q]: Vérifier\n";
const HAND_WRITTEN: &str = "# Titre ==mot==[^a-1111]\n\nTexte.\n\n[^a-1111]: écrite à la main\n";

fn file(name: &str) -> FileName {
    FileName::parse(name).unwrap()
}

#[test]
fn a_passage_in_a_level_two_title_is_annotated_and_the_title_of_the_note_is_clean() {
    let read = read_annotations(LEVEL_TWO);
    assert_eq!(read.annotations.len(), 1);
    assert_eq!(read.annotations[0].id.as_str(), "a-7k2q");
    assert_eq!(Title::of(LEVEL_TWO).unwrap().as_str(), "Courses");
    assert_eq!(displayed_title(LEVEL_TWO), "Courses");
    let summary = NoteSummary::new(NotePath::parse("x.md").unwrap(), LEVEL_TWO, Modified(0));
    assert_eq!(summary.title(), "Courses");
}

#[test]
fn renaming_a_note_leaves_the_passage_and_the_annotation_of_a_level_two_title_alone() {
    let renamed = retitled(LEVEL_TWO, "Provisions");
    assert_eq!(renamed, LEVEL_TWO.replacen("# Courses", "# Provisions", 1));
    let kept = |content: &str| {
        let read = read_annotations(content);
        read.annotations
            .iter()
            .map(|annotation| {
                (
                    annotation.id.as_str().to_owned(),
                    content[annotation.passage.text.clone()].to_owned(),
                    annotation.text.clone(),
                )
            })
            .collect::<Vec<_>>()
    };
    assert_eq!(
        kept(&renamed),
        [(
            "a-7k2q".to_owned(),
            "devis".to_owned(),
            "Vérifier".to_owned()
        )]
    );
    assert_eq!(kept(&renamed), kept(LEVEL_TWO));
}

#[test]
fn the_file_name_of_a_note_follows_its_title_and_never_a_mark() {
    let plan = plan_save(&file("courses.md"), LEVEL_TWO, &[]).unwrap();
    assert_eq!(plan.file_name().stem(), "courses");
    assert_eq!(plan.content(), LEVEL_TWO);
}

#[test]
fn a_passage_written_by_hand_in_the_title_is_not_read_and_the_title_stays_as_written() {
    let read = read_annotations(HAND_WRITTEN);
    assert!(read.annotations.is_empty());
    assert_eq!(
        Title::of(HAND_WRITTEN).unwrap().as_str(),
        "Titre ==mot==[^a-1111]"
    );
    assert_eq!(
        text_without_annotations(HAND_WRITTEN),
        "# Titre ==mot==[^a-1111]\n\nTexte.\n\n"
    );
}

#[test]
fn a_title_written_by_hand_gives_the_file_name_and_the_renaming_of_any_title() {
    let plan = plan_save(&file("sans-titre.md"), HAND_WRITTEN, &[]).unwrap();
    assert_eq!(
        plan.file_name(),
        &FileName::from_title(Title::of(HAND_WRITTEN).as_ref())
    );
    let renamed = retitled(HAND_WRITTEN, "Autre");
    assert!(renamed.starts_with("# Autre\n"));
    assert!(!renamed.contains("==mot=="));
}
