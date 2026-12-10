use std::sync::Arc;

use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

use super::*;
use crate::{AnnotationRefusalItem, AnnotationTextChangeItem};

fn session() -> Session {
    Session::new(
        Arc::new(FakeOpener::new(Arc::new(
            InMemoryNoteStore::with_notes(&[]),
        ))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    )
}

/// Une note annotée, un emoji avant le passage (4 octets, 2 unités UTF-16).
/// Un cahier de recherche : il ne s'annote pas.
const NOTEBOOK: &str =
    "---\ntype: cahier-de-recherche\n---\n# C\n\nun mot\n\n==x==[^a-1111]\n\n[^a-1111]: y\n";

/// La position de « un mot » dans le cahier (texte sans accent : octets et unités sont égaux).
fn word() -> usize {
    NOTEBOOK.find("un mot").unwrap()
}

const NOTE: &str = "# Note\n\n😀 un mot ici\n\n==deux mots==[^a-1111] fin\n\n[^a-1111]: à voir\n";

fn refused(reason: AnnotationRefusalItem) -> AnnotationOutcomeItem {
    AnnotationOutcomeItem::Refused { reason }
}

/// Applique les changements (positions UTF-16, dans l'ordre du texte) au texte `text`.
fn apply(text: &str, changes: &[AnnotationTextChangeItem]) -> String {
    let units: Vec<u16> = text.encode_utf16().collect();
    let mut out: Vec<u16> = Vec::new();
    let mut kept = 0;
    for change in changes {
        out.extend_from_slice(&units[kept..change.from]);
        out.extend(change.insert.encode_utf16());
        kept = change.to;
    }
    out.extend_from_slice(&units[kept..]);
    String::from_utf16(&out).unwrap()
}

#[test]
fn the_annotations_of_a_note_are_read_with_positions_in_utf16_units() {
    let item = session().read_annotations(NOTE);
    assert!(item.annotable);
    assert_eq!(item.annotations.len(), 1);
    let annotation = &item.annotations[0];
    assert_eq!(annotation.id, "a-1111");
    assert_eq!(annotation.text, "à voir");
    // Les positions sont des unités UTF-16 : l'emoji avant le passage compte pour 2.
    let units: Vec<u16> = NOTE.encode_utf16().collect();
    let passage = &units[annotation.passage.text.from..annotation.passage.text.to];
    assert_eq!(String::from_utf16(passage).unwrap(), "deux mots");
    let definition = &units[annotation.definition.from..annotation.definition.to];
    assert_eq!(String::from_utf16(definition).unwrap(), "[^a-1111]: à voir");
}

#[test]
fn a_content_that_is_not_a_note_has_no_annotation_and_is_not_annotable() {
    let item = session().read_annotations(NOTEBOOK);
    assert!(!item.annotable);
    assert!(item.annotations.is_empty());
}

#[test]
fn a_note_without_annotation_is_annotable_with_an_empty_list() {
    let item = session().read_annotations("# Note\n\ntexte\n");
    assert!(item.annotable);
    assert!(item.annotations.is_empty());
}

#[test]
fn the_target_of_a_selection_is_found_from_utf16_positions() {
    // « 😀 un mot ici » : l'emoji compte 2 unités, « un mot » va des unités 11 à 17 (après
    // « # Note\n\n », 8 unités, puis 😀 et une espace).
    let session = session();
    assert_eq!(
        session.annotation_target(NOTE, 11, 17),
        AnnotationTargetItem::New { from: 11, to: 17 }
    );
    assert_eq!(
        session.annotation_target(NOTE, 10, 18),
        AnnotationTargetItem::New { from: 11, to: 17 }
    );
}

#[test]
fn the_target_is_the_annotation_when_the_selection_is_its_passage() {
    let units: Vec<u16> = NOTE.encode_utf16().collect();
    let from = units
        .iter()
        .position(|unit| *unit == u16::from(b'd'))
        .unwrap();
    assert_eq!(
        session().annotation_target(NOTE, from, from + "deux mots".len()),
        AnnotationTargetItem::Annotated {
            id: "a-1111".into()
        }
    );
}

#[test]
fn the_target_refuses_with_a_code() {
    let session = session();
    assert_eq!(
        session.annotation_target(NOTE, 11, 11),
        AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::NoSelection
        }
    );
    assert_eq!(
        session.annotation_target(NOTE, 4, 6),
        AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::NoteTitle
        }
    );
    assert_eq!(
        session.annotation_target(NOTEBOOK, word(), word() + 6),
        AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::NotAnnotable
        }
    );
}

#[test]
fn a_position_inside_an_emoji_or_after_the_text_is_refused_as_a_position() {
    let session = session();
    // L'unité 9 est le milieu de la paire de l'emoji (8 et 9).
    assert_eq!(
        session.annotation_target(NOTE, 9, 12),
        AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::Position
        }
    );
    assert_eq!(
        session.annotation_target(NOTE, 11, 9_999),
        AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::Position
        }
    );
}

#[test]
fn annotating_gives_changes_that_write_the_annotation_in_utf16_positions() {
    let text = "😀 un mot ici\n";
    let outcome = annotate_with(text, 3, 9, "  à voir \n", || 3);
    let AnnotationOutcomeItem::Changed { id, changes } = outcome else {
        panic!("des changements étaient attendus : {outcome:?}");
    };
    assert_eq!(id.len(), 6);
    assert_eq!(
        apply(text, &changes),
        format!("😀 ==un mot==[^{id}] ici\n\n[^{id}]: à voir\n")
    );
}

#[test]
fn the_identifier_comes_from_the_draw_and_avoids_the_marks_of_the_text() {
    let text = "😀 un mot ici\n";
    let outcome = annotate_with(text, 3, 9, "x", || 0);
    let AnnotationOutcomeItem::Changed { id, .. } = outcome else {
        panic!("des changements étaient attendus");
    };
    assert_eq!(id, "a-0000");
    // Un renvoi déjà écrit pour ce tirage : le tirage suivant est pris.
    let taken = "😀 un mot ici [^a-0000]\n";
    let mut draws = [0_u64, 1].into_iter();
    let outcome = annotate_with(taken, 3, 9, "x", move || draws.next().unwrap());
    let AnnotationOutcomeItem::Changed { id, .. } = outcome else {
        panic!("des changements étaient attendus");
    };
    assert_eq!(id, "a-0001");
}

#[test]
fn annotating_with_the_real_draw_gives_a_well_formed_identifier() {
    let outcome = session().annotate_selection("😀 un mot ici\n", 3, 9, "à voir");
    let AnnotationOutcomeItem::Changed { id, changes } = outcome else {
        panic!("des changements étaient attendus");
    };
    assert!(domain::annotations::AnnotationId::parse(&id).is_ok());
    assert_eq!(changes.len(), 3);
}

#[test]
fn annotating_an_existing_passage_gives_its_annotation_and_writes_nothing() {
    let units: Vec<u16> = NOTE.encode_utf16().collect();
    let from = units
        .iter()
        .position(|unit| *unit == u16::from(b'd'))
        .unwrap();
    assert_eq!(
        annotate_with(NOTE, from, from + 9, "autre", || 5),
        AnnotationOutcomeItem::Existing {
            id: "a-1111".into()
        }
    );
}

#[test]
fn annotating_is_refused_with_a_code_for_an_empty_text_a_comment_and_a_bad_selection() {
    let text = "😀 un mot ici\n";
    assert_eq!(
        annotate_with(text, 3, 9, " \n ", || 1),
        refused(AnnotationRefusalItem::EmptyText)
    );
    assert_eq!(
        annotate_with(text, 3, 9, "a <!-- b", || 1),
        refused(AnnotationRefusalItem::CommentOpening)
    );
    assert_eq!(
        annotate_with(text, 3, 3, "x", || 1),
        refused(AnnotationRefusalItem::NoSelection)
    );
    assert_eq!(
        annotate_with(text, 1, 9, "x", || 1),
        refused(AnnotationRefusalItem::Position)
    );
    assert_eq!(
        annotate_with(NOTEBOOK, word(), word() + 6, "x", || 1),
        refused(AnnotationRefusalItem::NotAnnotable)
    );
}

#[test]
fn changing_the_text_rewrites_the_definition_in_one_change() {
    let outcome = session().change_annotation(NOTE, "a-1111", "  autre\nremarque ");
    let AnnotationOutcomeItem::Changed { id, changes } = outcome else {
        panic!("des changements étaient attendus");
    };
    assert_eq!(id, "a-1111");
    assert_eq!(changes.len(), 1);
    assert_eq!(
        apply(NOTE, &changes),
        NOTE.replace("[^a-1111]: à voir", "[^a-1111]: autre\n    remarque")
    );
}

#[test]
fn changing_the_text_is_refused_with_a_code() {
    let session = session();
    assert_eq!(
        session.change_annotation(NOTE, "a-1111", "  "),
        refused(AnnotationRefusalItem::EmptyText)
    );
    assert_eq!(
        session.change_annotation(NOTE, "a-9999", "x"),
        refused(AnnotationRefusalItem::UnknownAnnotation)
    );
    assert_eq!(
        session.change_annotation(NOTE, "pas un identifiant", "x"),
        refused(AnnotationRefusalItem::UnknownAnnotation)
    );
    assert_eq!(
        session.change_annotation(NOTE, "A-1111", "x"),
        refused(AnnotationRefusalItem::UnknownAnnotation)
    );
}

#[test]
fn removing_keeps_the_text_of_the_passage_and_drops_the_marks_and_the_definition() {
    let outcome = session().remove_annotation(NOTE, "a-1111");
    let AnnotationOutcomeItem::Changed { id, changes } = outcome else {
        panic!("des changements étaient attendus");
    };
    assert_eq!(id, "a-1111");
    assert_eq!(
        apply(NOTE, &changes),
        "# Note\n\n😀 un mot ici\n\ndeux mots fin\n"
    );
}

#[test]
fn removing_an_unknown_annotation_is_refused_with_a_code() {
    let session = session();
    assert_eq!(
        session.remove_annotation(NOTE, "a-9999"),
        refused(AnnotationRefusalItem::UnknownAnnotation)
    );
    assert_eq!(
        session.remove_annotation(NOTE, ""),
        refused(AnnotationRefusalItem::UnknownAnnotation)
    );
}

#[test]
fn changing_or_removing_in_a_content_that_is_not_a_note_is_refused() {
    let session = session();
    assert_eq!(
        session.change_annotation(NOTEBOOK, "a-1111", "z"),
        refused(AnnotationRefusalItem::NotAnnotable)
    );
    assert_eq!(
        session.remove_annotation(NOTEBOOK, "a-1111"),
        refused(AnnotationRefusalItem::NotAnnotable)
    );
}
