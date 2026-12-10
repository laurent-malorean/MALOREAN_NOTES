use super::*;
use crate::annotations::reading::read_annotations;
use crate::annotations::writing::applied;

fn id(text: &str) -> AnnotationId {
    AnnotationId::parse(text).expect("identifiant valide")
}

fn text(written: &str) -> AnnotationText {
    AnnotationText::new(written).expect("texte non vide")
}

/// `content` après avoir changé le texte de l'annotation `target`.
fn changed(content: &str, target: &str, written: &str) -> String {
    let change = change_text(content, &id(target), &text(written)).expect("annotation connue");
    assert_eq!(change.id, id(target));
    applied(content, &change.changes)
}

/// `content` après avoir supprimé l'annotation `target`.
fn removed(content: &str, target: &str) -> String {
    let change = remove(content, &id(target)).expect("annotation connue");
    assert_eq!(change.id, id(target));
    applied(content, &change.changes)
}

/// `content` après avoir retiré l'orpheline `target`.
fn orphan_removed(content: &str, target: &str) -> String {
    let change = remove_orphan(content, &id(target)).expect("orpheline connue");
    assert_eq!(change.id, id(target));
    applied(content, &change.changes)
}

const ONE: &str = "# Courses\n\nLe client a ==refusé==[^a-1111] le devis.\n\n[^a-1111]: Vérifier\n";
const THREE: &str = "==a==[^a-1111] ==b==[^a-2222] ==c==[^a-3333]\n\n[^a-1111]: un\n[^a-2222]: deux\n[^a-3333]: trois\n";

#[test]
fn changing_the_text_is_one_change_that_rewrites_the_definition_line() {
    let change = change_text(ONE, &id("a-1111"), &text("Source ?")).expect("annotation connue");
    let at = ONE.find("[^a-1111]: Vérifier").expect("définition");
    assert_eq!(
        change.changes,
        [TextChange {
            from: at,
            to: at + "[^a-1111]: Vérifier".len(),
            insert: "[^a-1111]: Source ?".to_owned()
        }]
    );
}

#[test]
fn changing_the_text_touches_nothing_else() {
    assert_eq!(
        changed(ONE, "a-1111", "Source ?"),
        "# Courses\n\nLe client a ==refusé==[^a-1111] le devis.\n\n[^a-1111]: Source ?\n"
    );
}

#[test]
fn only_the_changed_annotation_is_rewritten_among_several() {
    assert_eq!(
        changed(THREE, "a-2222", "autre"),
        "==a==[^a-1111] ==b==[^a-2222] ==c==[^a-3333]\n\n[^a-1111]: un\n[^a-2222]: autre\n[^a-3333]: trois\n"
    );
    assert_eq!(
        changed(THREE, "a-3333", "x"),
        "==a==[^a-1111] ==b==[^a-2222] ==c==[^a-3333]\n\n[^a-1111]: un\n[^a-2222]: deux\n[^a-3333]: x\n"
    );
}

#[test]
fn the_continuation_lines_of_a_definition_go_in_the_same_change() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: début\n    suite\n\t autre\nfin\n";
    let change = change_text(content, &id("a-1111"), &text("neuf")).expect("connue");
    assert_eq!(change.changes.len(), 1);
    assert_eq!(
        applied(content, &change.changes),
        "==a==[^a-1111]\n\n[^a-1111]: neuf\nfin\n"
    );
}

#[test]
fn the_line_end_of_the_definition_is_kept() {
    assert_eq!(
        changed(
            "==a==[^a-1111]\r\n\r\n[^a-1111]: x\r\nfin\r\n",
            "a-1111",
            "y"
        ),
        "==a==[^a-1111]\r\n\r\n[^a-1111]: y\r\nfin\r\n"
    );
    assert_eq!(
        changed("==a==[^a-1111]\n\n[^a-1111]: x", "a-1111", "y"),
        "==a==[^a-1111]\n\n[^a-1111]: y"
    );
}

#[test]
fn an_empty_hand_written_definition_takes_the_text() {
    assert_eq!(
        changed("==a==[^a-1111]\n\n[^a-1111]:\n", "a-1111", "y"),
        "==a==[^a-1111]\n\n[^a-1111]: y\n"
    );
}

#[test]
fn the_new_text_is_written_as_it_is_and_the_positions_are_in_bytes() {
    assert_eq!(
        changed(
            "é ==a==[^a-1111]\n\n[^a-1111]: ☕\n",
            "a-1111",
            "voir [[B]] **c** 日本"
        ),
        "é ==a==[^a-1111]\n\n[^a-1111]: voir [[B]] **c** 日本\n"
    );
}

#[test]
fn a_second_definition_of_the_same_identifier_is_left_alone_when_changing() {
    assert_eq!(
        changed(
            "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-1111]: bis\n",
            "a-1111",
            "x"
        ),
        "==a==[^a-1111]\n\n[^a-1111]: x\n[^a-1111]: bis\n"
    );
}

#[test]
fn an_unknown_annotation_is_refused() {
    let refused = Err(RefusedAnnotation::UnknownAnnotation);
    for content in [
        "",
        "Texte\n",
        ONE,
        "Texte ==a==[^a-9zzz] fin\n",
        "Texte[^a-9zzz]\n\n[^a-9zzz]: orpheline\n",
    ] {
        assert_eq!(change_text(content, &id("a-9zzz"), &text("x")), refused);
        assert_eq!(remove(content, &id("a-9zzz")), refused);
    }
}

#[test]
fn removing_an_annotation_deletes_the_marks_and_the_definition_and_keeps_the_passage() {
    assert_eq!(
        removed(ONE, "a-1111"),
        "# Courses\n\nLe client a refusé le devis.\n"
    );
}

#[test]
fn removing_is_three_deletions_in_the_order_of_the_text() {
    let content = "ab ==cd==[^a-1111]\n\n[^a-1111]: x\n";
    let change = remove(content, &id("a-1111")).expect("connue");
    assert_eq!(
        change.changes,
        [
            TextChange {
                from: 3,
                to: 5,
                insert: String::new()
            },
            TextChange {
                from: 7,
                to: 18,
                insert: String::new()
            },
            TextChange {
                from: 18,
                to: 32,
                insert: String::new()
            },
        ]
    );
}

#[test]
fn a_definition_before_its_passage_gives_its_change_first() {
    let content = "[^a-1111]: x\n\nTexte ==a==[^a-1111]\n";
    let change = remove(content, &id("a-1111")).expect("connue");
    let froms: Vec<usize> = change.changes.iter().map(|c| c.from).collect();
    assert!(froms.is_sorted(), "{froms:?}");
    assert_eq!(applied(content, &change.changes), "\nTexte a\n");
}

#[test]
fn removing_the_only_annotation_removes_the_separating_blank_line() {
    assert_eq!(
        removed("Texte ==a==[^a-1111]\n\n[^a-1111]: x\n", "a-1111"),
        "Texte a\n"
    );
    assert_eq!(
        removed("Texte ==a==[^a-1111]\n\n[^a-1111]: x", "a-1111"),
        "Texte a"
    );
}

#[test]
fn removing_one_of_three_keeps_the_two_others_glued() {
    assert_eq!(
        removed(THREE, "a-1111"),
        "a ==b==[^a-2222] ==c==[^a-3333]\n\n[^a-2222]: deux\n[^a-3333]: trois\n"
    );
    assert_eq!(
        removed(THREE, "a-2222"),
        "==a==[^a-1111] b ==c==[^a-3333]\n\n[^a-1111]: un\n[^a-3333]: trois\n"
    );
    assert_eq!(
        removed(THREE, "a-3333"),
        "==a==[^a-1111] ==b==[^a-2222] c\n\n[^a-1111]: un\n[^a-2222]: deux\n"
    );
}

#[test]
fn removing_every_annotation_one_after_the_other_gives_the_clean_note() {
    let mut content = THREE.to_owned();
    for target in ["a-2222", "a-1111", "a-3333"] {
        content = removed(&content, target);
    }
    assert_eq!(content, "a b c\n");
}

#[test]
fn the_other_annotations_are_intact_after_a_removal() {
    let before = read_annotations(THREE);
    let after = read_annotations(&removed(THREE, "a-2222"));
    let kept: Vec<_> = after.annotations.iter().map(|a| (&a.id, &a.text)).collect();
    let expected: Vec<_> = before
        .annotations
        .iter()
        .filter(|a| a.id != id("a-2222"))
        .map(|a| (&a.id, &a.text))
        .collect();
    assert_eq!(kept, expected);
}

#[test]
fn a_definition_in_the_middle_between_blank_lines_takes_one_blank_line_with_it() {
    assert_eq!(
        removed("Début\n\n[^a-1111]: x\n\n==a==[^a-1111] fin\n", "a-1111"),
        "Début\n\na fin\n"
    );
}

#[test]
fn a_definition_followed_by_text_takes_only_its_own_line() {
    assert_eq!(
        removed("Début\n\n[^a-1111]: x\nfin ==a==[^a-1111]\n", "a-1111"),
        "Début\n\nfin a\n"
    );
    assert_eq!(
        removed("Début\n[^a-1111]: x\nfin ==a==[^a-1111]\n", "a-1111"),
        "Début\nfin a\n"
    );
}

#[test]
fn a_definition_on_the_first_line_goes_with_its_line_end() {
    assert_eq!(
        removed("[^a-1111]: x\n\nTexte ==a==[^a-1111]\n", "a-1111"),
        "\nTexte a\n"
    );
    assert_eq!(
        removed("[^a-1111]: x\nTexte ==a==[^a-1111]\n", "a-1111"),
        "Texte a\n"
    );
    assert_eq!(orphan_removed("[^a-9zzz]: x\n", "a-9zzz"), "");
    assert_eq!(orphan_removed("[^a-9zzz]: x", "a-9zzz"), "");
}

#[test]
fn a_blank_line_made_of_spaces_counts_as_blank() {
    assert_eq!(
        removed("Texte ==a==[^a-1111]\n  \n[^a-1111]: x\n", "a-1111"),
        "Texte a\n"
    );
}

#[test]
fn the_continuation_lines_go_when_removing() {
    assert_eq!(
        removed("==a==[^a-1111]\n\n[^a-1111]: début\n    suite\n", "a-1111"),
        "a\n"
    );
    assert_eq!(
        removed(
            "==a==[^a-1111]\n\n[^a-1111]: début\n    suite\n\nfin\n",
            "a-1111"
        ),
        "a\n\nfin\n"
    );
}

#[test]
fn only_the_first_definition_is_removed_and_the_second_stays() {
    assert_eq!(
        removed(
            "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-1111]: bis\n",
            "a-1111"
        ),
        "a\n\n[^a-1111]: bis\n"
    );
}

#[test]
fn crlf_line_ends_are_kept_when_removing() {
    assert_eq!(
        removed(
            "# T\r\n\r\nUn ==a==[^a-1111]\r\nfin\r\n\r\n[^a-1111]: x\r\n",
            "a-1111"
        ),
        "# T\r\n\r\nUn a\r\nfin\r\n"
    );
    assert_eq!(
        removed(
            "a ==b==[^a-1111]\r\n[^a-2222]: y\r\n[^a-1111]: x\r\n",
            "a-1111"
        ),
        "a b\r\n[^a-2222]: y\r\n"
    );
}

#[test]
fn a_real_footnote_is_not_touched_when_removing() {
    assert_eq!(
        removed(
            "T==a==[^a-1111][^1]\n\n[^1]: source\n\n[^a-1111]: x\n",
            "a-1111"
        ),
        "Ta[^1]\n\n[^1]: source\n"
    );
}

#[test]
fn the_text_of_the_passage_stays_whatever_it_holds() {
    assert_eq!(
        removed(
            "Un ==café ☕\nsuite==[^a-1111] fin\n\n[^a-1111]: ☕\n",
            "a-1111"
        ),
        "Un café ☕\nsuite fin\n"
    );
}

#[test]
fn removing_a_note_of_a_hundred_annotations_keeps_ninety_nine() {
    let ids: Vec<String> = (0..100).map(|n| format!("a-{n:04}")).collect();
    let body: String = ids.iter().map(|id| format!("==p{id}==[^{id}]\n")).collect();
    let definitions: String = ids.iter().map(|id| format!("[^{id}]: t\n")).collect();
    let content = format!("{body}\n{definitions}");
    let after = removed(&content, "a-0042");
    let read = read_annotations(&after);
    assert_eq!(read.annotations.len(), 99);
    assert!(read.annotations.iter().all(|a| a.id != id("a-0042")));
    assert!(after.contains("pa-0042\n"));
}

#[test]
fn an_orphan_definition_is_removed_with_its_own_zones() {
    assert_eq!(
        orphan_removed("Texte\n\n[^a-9zzz]: reste\n", "a-9zzz"),
        "Texte\n"
    );
    assert_eq!(
        orphan_removed("Texte\n\n[^a-9zzz]: reste\n    suite\n", "a-9zzz"),
        "Texte\n"
    );
}

#[test]
fn an_orphan_among_glued_definitions_leaves_the_others_glued() {
    assert_eq!(
        orphan_removed(
            "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-9zzz]: reste\n",
            "a-9zzz"
        ),
        "==a==[^a-1111]\n\n[^a-1111]: un\n"
    );
    assert_eq!(
        orphan_removed(
            "==a==[^a-1111]\n\n[^a-9zzz]: reste\n[^a-1111]: un\n",
            "a-9zzz"
        ),
        "==a==[^a-1111]\n\n[^a-1111]: un\n"
    );
}

#[test]
fn removing_an_orphan_is_one_deletion_and_leaves_a_mark_without_a_passage() {
    let content = "Texte[^a-9zzz] fin\n\n[^a-9zzz]: reste\n";
    let change = remove_orphan(content, &id("a-9zzz")).expect("orpheline");
    assert_eq!(
        change.changes,
        [TextChange {
            from: 18,
            to: 36,
            insert: String::new()
        }]
    );
    assert_eq!(applied(content, &change.changes), "Texte[^a-9zzz] fin\n");
}

#[test]
fn only_an_orphan_is_removed_as_an_orphan() {
    let refused = Err(RefusedAnnotation::UnknownAnnotation);
    assert_eq!(remove_orphan(ONE, &id("a-1111")), refused);
    assert_eq!(remove_orphan(ONE, &id("a-9zzz")), refused);
    assert_eq!(
        remove_orphan("Texte ==a==[^a-9zzz]\n", &id("a-9zzz")),
        refused
    );
}

#[test]
fn a_second_definition_is_not_an_orphan() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-1111]: bis\n";
    assert_eq!(
        remove_orphan(content, &id("a-1111")),
        Err(RefusedAnnotation::UnknownAnnotation)
    );
}

#[test]
fn an_orphan_on_the_second_line_or_after_a_blank_first_line_is_removed_cleanly() {
    assert_eq!(orphan_removed("Texte\n[^a-9zzz]: x\n", "a-9zzz"), "Texte\n");
    assert_eq!(orphan_removed("\n[^a-9zzz]: x\n", "a-9zzz"), "\n");
    assert_eq!(orphan_removed("\n\n[^a-9zzz]: x\n", "a-9zzz"), "\n");
}

#[test]
fn a_text_of_several_lines_replaces_the_definition_and_is_read_back_as_typed() {
    let content = "==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]: un\n    vieux\n[^a-2222]: deux\n";
    let after = changed(content, "a-1111", "neuf\n\n  fin");
    assert_eq!(
        after,
        "==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]: neuf\n\n      fin\n[^a-2222]: deux\n"
    );
    let read = read_annotations(&after);
    assert_eq!(read.annotations[0].text, "neuf\n\n  fin");
    assert_eq!(read.annotations[1].text, "deux");
}

#[test]
fn removing_a_definition_of_several_lines_with_blank_lines_leaves_the_clean_note() {
    let content = "Un ==a==[^a-1111]\n\n[^a-1111]: un\n\n    deux\n\n\n    trois\n";
    assert_eq!(removed(content, "a-1111"), "Un a\n");
}
