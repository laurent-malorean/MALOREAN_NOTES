use domain::ContentType;
use domain::annotations::{
    AnnotationId, AnnotationText, RefusedPosition, annotate, annotation_target, change_text,
    read_annotations, remove,
};
use serde_json::json;

use super::*;

/// Un passage sur deux lignes, un emoji avant lui (4 octets, 2 unités) et un autre dans le texte de
/// l'annotation : les positions des deux unités diffèrent.
const TEXT: &str =
    "😀 début\n==un passage\nsur deux lignes==[^a-1111] fin\n\n[^a-1111]: ma 🎉 note\nfin";

fn units() -> TextUnits {
    TextUnits::new(TEXT)
}

fn span(from: usize, to: usize) -> TextSpanItem {
    TextSpanItem { from, to }
}

/// Les octets du texte du passage annoté : « un passage\nsur deux lignes ».
fn passage_bytes() -> std::ops::Range<usize> {
    let start = TEXT.find("un passage").unwrap();
    start..start + "un passage\nsur deux lignes".len()
}

fn id(text: &str) -> AnnotationId {
    AnnotationId::parse(text).unwrap()
}

#[test]
fn the_zones_of_a_passage_over_two_lines_after_an_emoji_are_in_utf16_units() {
    let item = annotations_item(&read_annotations(TEXT), &units());
    assert!(item.annotable);
    assert_eq!(
        item.annotations,
        [AnnotationItem {
            id: "a-1111".into(),
            text: "ma 🎉 note".into(),
            passage: AnnotatedPassageItem {
                opening: span(9, 11),
                text: span(11, 37),
                closing: span(37, 48),
                block: span(0, 52),
            },
            definition: span(54, 75),
            definition_zone: span(53, 75),
            separation: None,
        }]
    );
    // Le texte compte 79 unités pour 84 octets : les positions en octets n'auraient pas passé.
    assert_eq!(TEXT.len(), 84);
    assert_eq!(TEXT.encode_utf16().count(), 79);
}

#[test]
fn the_separation_of_a_group_after_an_emoji_is_in_utf16_units() {
    let text = "😀 ==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    let item = annotations_item(&read_annotations(text), &TextUnits::new(text));
    let zones: Vec<(TextSpanItem, Option<TextSpanItem>)> = item
        .annotations
        .iter()
        .map(|annotation| (annotation.definition_zone, annotation.separation))
        .collect();
    // 32 unités avant la ligne vide (l'emoji en compte 2 pour 4 octets).
    assert_eq!(
        zones,
        [
            (span(33, 47), Some(span(32, 33))),
            (span(47, 63), Some(span(32, 33))),
        ]
    );
}

#[test]
fn a_note_without_annotation_gives_an_empty_list_that_is_still_annotable() {
    let item = annotations_item(&read_annotations("# Note\n\ntexte"), &TextUnits::new("x"));
    assert_eq!(
        item,
        AnnotationsItem {
            annotable: true,
            annotations: Vec::new()
        }
    );
}

#[test]
fn a_content_that_is_not_annotable_gives_no_annotation_and_says_so() {
    assert_eq!(
        not_annotable_item(),
        AnnotationsItem {
            annotable: false,
            annotations: Vec::new()
        }
    );
}

#[test]
fn the_target_of_a_new_passage_is_given_in_utf16_units_without_its_edge_spaces() {
    let text = "😀 un mot ici\n";
    // Octets 4..12 : « ␣un mot␣ », le passage est « un mot » (octets 5..11).
    let target = annotation_target(text, ContentType::Note, 4..12);
    assert_eq!(
        target_item(target, &TextUnits::new(text)),
        AnnotationTargetItem::New { from: 3, to: 9 }
    );
}

#[test]
fn the_target_of_an_existing_passage_is_its_annotation() {
    // Un mot de la ligne d'avant n'est pas un passage annoté : la cible est neuve.
    let target = annotation_target(TEXT, ContentType::Note, 5..5 + 4);
    assert!(matches!(
        target_item(target, &units()),
        AnnotationTargetItem::New { .. }
    ));
    let passage = annotation_target(TEXT, ContentType::Note, passage_bytes());
    assert_eq!(
        target_item(passage, &units()),
        AnnotationTargetItem::Annotated {
            id: "a-1111".into()
        }
    );
}

#[test]
fn a_refused_target_goes_as_a_code() {
    let target = annotation_target("texte", ContentType::Canvas, 0..2);
    assert_eq!(
        target_item(target, &TextUnits::new("texte")),
        AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::NotAnnotable
        }
    );
}

#[test]
fn annotating_gives_the_changes_in_utf16_units() {
    let text = "😀 un mot\n";
    let remark = AnnotationText::new("à voir").unwrap();
    let annotating = annotate(text, ContentType::Note, 5..11, &remark, || 7);
    let AnnotationOutcomeItem::Changed { id, changes } =
        annotating_outcome(annotating, &TextUnits::new(text))
    else {
        panic!("des changements étaient attendus");
    };
    assert_eq!(changes.len(), 3);
    assert_eq!(
        (changes[0].from, changes[0].to, changes[0].insert.as_str()),
        (3, 3, "==")
    );
    assert_eq!(
        (changes[1].from, changes[1].to, changes[1].insert.as_str()),
        (9, 9, &format!("==[^{id}]")[..])
    );
    // La fin de la dernière ligne non vide : 9 unités pour 11 octets.
    assert_eq!((changes[2].from, changes[2].to), (9, 9));
    assert_eq!(changes[2].insert, format!("\n\n[^{id}]: à voir"));
}

#[test]
fn annotating_an_existing_passage_gives_its_annotation() {
    let annotating = annotate(
        TEXT,
        ContentType::Note,
        passage_bytes(),
        &AnnotationText::new("x").unwrap(),
        || 7,
    );
    assert_eq!(
        annotating_outcome(annotating, &units()),
        AnnotationOutcomeItem::Existing {
            id: "a-1111".into()
        }
    );
}

#[test]
fn a_change_of_text_and_a_removal_give_their_changes_in_utf16_units() {
    let remark = AnnotationText::new("neuf").unwrap();
    let changed = change_outcome(change_text(TEXT, &id("a-1111"), &remark), &units());
    assert_eq!(
        changed,
        AnnotationOutcomeItem::Changed {
            id: "a-1111".into(),
            changes: vec![AnnotationTextChangeItem {
                from: 54,
                to: 75,
                insert: "[^a-1111]: neuf".into()
            }]
        }
    );
    let AnnotationOutcomeItem::Changed { changes, .. } =
        change_outcome(remove(TEXT, &id("a-1111")), &units())
    else {
        panic!("des changements étaient attendus");
    };
    let zones: Vec<(usize, usize)> = changes.iter().map(|c| (c.from, c.to)).collect();
    assert_eq!(zones[0], (9, 11));
    assert_eq!(zones[1], (37, 48));
    assert!(changes.iter().all(|change| change.insert.is_empty()));
}

#[test]
fn a_refused_gesture_goes_as_a_code() {
    let unknown = change_outcome(remove(TEXT, &id("a-zzzz")), &units());
    assert_eq!(
        unknown,
        AnnotationOutcomeItem::Refused {
            reason: AnnotationRefusalItem::UnknownAnnotation
        }
    );
    assert_eq!(
        refused_outcome(RefusedAnnotation::EmptyText),
        AnnotationOutcomeItem::Refused {
            reason: AnnotationRefusalItem::EmptyText
        }
    );
}

#[test]
fn every_refusal_has_its_own_code() {
    let all = [
        (RefusedAnnotation::NotAnnotable, "notAnnotable"),
        (
            RefusedAnnotation::Position(RefusedPosition::OutOfText),
            "position",
        ),
        (
            RefusedAnnotation::Position(RefusedPosition::InsideSurrogatePair),
            "position",
        ),
        (RefusedAnnotation::NoSelection, "noSelection"),
        (RefusedAnnotation::NotInOneBlock, "notInOneBlock"),
        (RefusedAnnotation::Code, "code"),
        (RefusedAnnotation::Overlap, "overlap"),
        (RefusedAnnotation::Marks, "marks"),
        (RefusedAnnotation::CutMarkup, "cutMarkup"),
        (RefusedAnnotation::Header, "header"),
        (RefusedAnnotation::NoteTitle, "noteTitle"),
        (RefusedAnnotation::Table, "table"),
        (RefusedAnnotation::NoteLink, "noteLink"),
        (RefusedAnnotation::WebAddress, "webAddress"),
        (RefusedAnnotation::Comment, "comment"),
        (RefusedAnnotation::UnreadEnd, "unreadEnd"),
        (RefusedAnnotation::EmptyText, "emptyText"),
        (RefusedAnnotation::CommentOpening, "commentOpening"),
        (RefusedAnnotation::CodeFence, "codeFence"),
        (RefusedAnnotation::UnknownAnnotation, "unknownAnnotation"),
    ];
    for (refused, code) in all {
        let item = AnnotationRefusalItem::from(refused);
        assert_eq!(serde_json::to_value(item).unwrap(), json!(code));
    }
}

#[test]
fn the_items_go_to_the_screen_in_camel_case_with_their_kind() {
    let item = annotations_item(&read_annotations(TEXT), &units());
    let json = serde_json::to_value(item).unwrap();
    assert_eq!(json["annotable"], true);
    assert_eq!(
        json["annotations"][0]["passage"]["opening"],
        json!({"from": 9, "to": 11})
    );
    assert_eq!(
        serde_json::to_value(AnnotationTargetItem::New { from: 1, to: 2 }).unwrap(),
        json!({ "kind": "new", "from": 1, "to": 2 })
    );
    assert_eq!(
        serde_json::to_value(AnnotationTargetItem::Annotated {
            id: "a-1111".into()
        })
        .unwrap(),
        json!({ "kind": "annotated", "id": "a-1111" })
    );
    assert_eq!(
        serde_json::to_value(AnnotationTargetItem::Refused {
            reason: AnnotationRefusalItem::NoSelection
        })
        .unwrap(),
        json!({ "kind": "refused", "reason": "noSelection" })
    );
}

#[test]
fn a_selection_in_utf16_units_becomes_a_range_of_bytes() {
    // 😀 est la paire d'unités 0 et 1 : la position 2 est après lui, à l'octet 4.
    let units = TextUnits::new("😀 é");
    assert_eq!(bytes_of(&units, 2, 4), Ok(4..7));
    assert_eq!(bytes_of(&units, 0, 0), Ok(0..0));
}

#[test]
fn a_position_inside_a_pair_or_after_the_text_is_refused_as_a_position() {
    let units = TextUnits::new("😀 é");
    assert_eq!(
        bytes_of(&units, 1, 2),
        Err(RefusedAnnotation::Position(
            RefusedPosition::InsideSurrogatePair
        ))
    );
    assert_eq!(
        bytes_of(&units, 0, 9),
        Err(RefusedAnnotation::Position(RefusedPosition::OutOfText))
    );
}
