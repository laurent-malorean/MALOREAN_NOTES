use super::*;
use crate::in_out::{InOrOutKind, Size, YearMonth};

fn entry() -> InOrOut {
    InOrOut {
        title: "Lire Clean Architecture".to_owned(),
        kind: InOrOutKind::In,
        size: Size::Large,
        month: YearMonth::new(2026, 11).unwrap(),
        link: Some("Clean Architecture".to_owned()),
        text: "Notes libres.".to_owned(),
    }
}

fn now() -> YearMonth {
    YearMonth::new(2026, 12).unwrap()
}

#[test]
fn a_new_in_is_written_with_its_header_its_title_and_its_text() {
    assert_eq!(
        new_content(&entry()),
        "---\ntype: in\ntaille: large\nmois: 11\nannee: 2026\nlien: '[[Clean Architecture]]'\n---\n# Lire Clean Architecture\n\nNotes libres.\n"
    );
}

#[test]
fn a_new_out_without_link_nor_text_has_only_its_header_and_title() {
    let out = InOrOut {
        kind: InOrOutKind::Out,
        size: Size::Small,
        link: None,
        text: "  ".to_owned(),
        ..entry()
    };
    assert_eq!(
        new_content(&out),
        "---\ntype: out\ntaille: small\nmois: 11\nannee: 2026\n---\n# Lire Clean Architecture\n"
    );
}

#[test]
fn what_is_written_reads_back_the_same() {
    let written = new_content(&entry());
    assert_eq!(InOrOut::read(&written, now()), Some(Ok(entry())));
}

#[test]
fn an_unchanged_entry_leaves_the_file_identical_byte_for_byte() {
    let hand = "---\ntype: in\ntaille: large\nmois: 011\nannee: 2026\nlien: \"[[Clean Architecture]]\"\nperso: oui\n---\n# Lire Clean Architecture\n\nNotes libres.\n";
    assert_eq!(changed_content(hand, &entry()), hand);
}

#[test]
fn each_changed_field_is_rewritten_alone_and_unknown_keys_stay() {
    let hand =
        "---\ntype: in\ntaille: large\nperso: oui\nmois: 11\nannee: 2026\n---\n# Lire\n\nAvant.\n";
    let changed = InOrOut {
        title: "Lire encore".to_owned(),
        kind: InOrOutKind::Out,
        size: Size::Medium,
        month: YearMonth::new(2025, 3).unwrap(),
        link: Some("Article".to_owned()),
        text: "Après.".to_owned(),
    };
    assert_eq!(
        changed_content(hand, &changed),
        "---\ntype: out\ntaille: medium\nperso: oui\nmois: 3\nannee: 2025\nlien: '[[Article]]'\n---\n# Lire encore\n\nAprès.\n"
    );
}

#[test]
fn a_removed_link_and_text_disappear() {
    let written = new_content(&entry());
    let bare = InOrOut {
        link: None,
        text: String::new(),
        ..entry()
    };
    assert_eq!(
        changed_content(&written, &bare),
        "---\ntype: in\ntaille: large\nmois: 11\nannee: 2026\n---\n# Lire Clean Architecture\n"
    );
}

#[test]
fn an_unreadable_file_is_completed_by_a_change() {
    let broken = "---\ntype: in\n---\n# Lire\n";
    let fixed = changed_content(broken, &entry());
    assert_eq!(InOrOut::read(&fixed, now()), Some(Ok(entry())));
}
