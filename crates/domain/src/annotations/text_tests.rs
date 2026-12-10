use super::*;
use crate::plain_text::plain_text;

const ANNOTATED: &str = "# Courses\n\nLe client a refusé ==le devis de mars==[^a-7k2q] pour des raisons de budget.\n\n[^a-7k2q]: Vérifier si c'est le prix ou le délai.\n";

#[test]
fn the_marks_and_the_definition_of_an_annotation_go_and_the_passage_stays() {
    assert_eq!(
        text_without_annotations(ANNOTATED),
        "# Courses\n\nLe client a refusé le devis de mars pour des raisons de budget.\n\n"
    );
}

#[test]
fn the_plain_text_of_an_annotated_note_has_no_mark_and_no_definition() {
    assert_eq!(
        plain_text(&text_without_annotations(ANNOTATED)),
        "Courses\nLe client a refusé le devis de mars pour des raisons de budget."
    );
}

#[test]
fn a_note_without_annotation_is_returned_as_it_is() {
    for content in [
        "",
        "texte",
        "# T\r\n\r\ntexte ==abc== fin\r\n",
        "---\ntype: note\n---\nTexte[^1]\n\n[^1]: source\n",
    ] {
        assert_eq!(text_without_annotations(content), content);
        assert_eq!(indexed_text(content), content);
        assert!(annotation_texts(content).is_empty());
    }
}

#[test]
fn what_is_not_an_annotation_keeps_its_syntax_except_its_definitions() {
    let content = "Texte[^1] ==abc== et ==b==[^a-1111] et ==c==[^a-1111] et x[^a-3333].\n\n[^1]: source\n[^a-1111]: un\n[^a-1111]: second\n[^a-3333]: orpheline\n[^a-4444]: autre\n";
    assert_eq!(
        text_without_annotations(content),
        "Texte[^1] ==abc== et b et ==c== et x.\n\n[^1]: source\n"
    );
}

#[test]
fn a_passage_without_definition_loses_its_marks_and_its_reference() {
    let content = "Texte ==abc==[^a-1111] sans définition\n";
    assert_eq!(
        text_without_annotations(content),
        "Texte abc sans définition\n"
    );
    assert_eq!(indexed_text(content), "Texte abc sans définition\n");
}

#[test]
fn a_lone_well_formed_reference_never_stays_whatever_its_definition() {
    assert_eq!(text_without_annotations("a[^a-2222]b"), "ab");
    assert_eq!(
        text_without_annotations("a[^a-2222]b\n\n[^a-2222]: t\n"),
        "ab\n\n"
    );
    let indexed = indexed_text("Voir[^a-9zzz] et[^a-7k2q]\n");
    for hidden in ["a-9zzz", "9zzz", "a-7k2q"] {
        assert!(!indexed.contains(hidden), "{hidden}");
    }
    assert_eq!(indexed_text("Voir[^a-9zzz] fin"), "Voir fin");
}

#[test]
fn the_second_passage_of_an_identifier_keeps_its_highlight_but_not_its_reference() {
    let content = "==a==[^a-1111] ==b==[^a-1111]\n\n[^a-1111]: t\n";
    assert_eq!(text_without_annotations(content), "a ==b==\n\n");
}

#[test]
fn a_reference_that_is_not_well_formed_stays() {
    for content in [
        "x[^a-111]y",
        "x[^a-11111]y",
        "x[^a-AAAA]y",
        "x[^b-1111]y",
        "x[^a-1111 y",
        "x[^note]y[^1]",
        "x[^a-é111]y",
        "x[^a-1111",
        "[^a-é",
    ] {
        assert_eq!(text_without_annotations(content), content);
    }
}

#[test]
fn a_reference_in_an_unread_zone_stays() {
    for content in [
        "```\nx[^a-1111]\n```\n",
        "`x[^a-1111]`\n",
        "<!-- x[^a-1111] -->\n",
        "---\ntitle: x[^a-1111]\n---\nT\n",
        "# Titre[^a-1111]\n",
        "| a[^a-1111] | b |\n",
        "    x[^a-1111]\n",
    ] {
        assert_eq!(text_without_annotations(content), content, "{content}");
    }
}

#[test]
fn a_reference_in_the_text_of_a_passage_goes_and_the_passage_is_read() {
    let content = "==voir[^a-2222] ici==[^a-1111]\n\n[^a-1111]: t\n";
    assert_eq!(text_without_annotations(content), "voir ici\n\n");
}

#[test]
fn the_reference_in_a_second_definition_and_in_an_orphan_goes_once() {
    let content = "x\n\n[^a-1111]: un\n[^a-1111]: voir [^a-2222]\n[^a-3333]: voir [^a-2222]\n";
    assert_eq!(text_without_annotations(content), "x\n\n");
}

#[test]
fn a_reference_next_to_a_footnote_goes_and_the_footnote_stays() {
    assert_eq!(
        text_without_annotations("T[^1][^a-1111][^note]\n\n[^1]: s\n"),
        "T[^1][^note]\n\n[^1]: s\n"
    );
}

#[test]
fn the_text_of_an_orphan_definition_is_removed_and_no_search_on_its_identifier_finds_it() {
    let content = "# T\n\nTexte\n\n[^a-9zzz]: reste secret\n    suite\n";
    assert_eq!(text_without_annotations(content), "# T\n\nTexte\n\n");
    let indexed = indexed_text(content);
    assert_eq!(indexed, "# T\n\nTexte\n\n");
    for hidden in ["a-9zzz", "9zzz", "secret", "suite"] {
        assert!(!indexed.contains(hidden), "{hidden}");
    }
}

#[test]
fn the_text_of_a_second_definition_is_removed_whatever_its_place() {
    let content =
        "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-1111]: bis\n    suite\n\nfin\n[^a-1111]: ter";
    assert_eq!(text_without_annotations(content), "a\n\n\nfin\n");
    let indexed = indexed_text(content);
    assert!(indexed.ends_with("\nun"), "{indexed:?}");
    for hidden in ["bis", "suite", "ter", "a-1111"] {
        assert!(!indexed.contains(hidden), "{hidden}");
    }
}

#[test]
fn an_orphan_and_a_second_definition_in_code_stay_as_written() {
    let content = "```\n[^a-9zzz]: x\n```\n";
    assert_eq!(text_without_annotations(content), content);
}

#[test]
fn the_text_of_an_orphan_is_in_no_annotation_text_and_not_in_the_indexed_text() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: vrai\n[^a-9zzz]: orphelin\n";
    assert_eq!(annotation_texts(content), ["vrai"]);
    assert_eq!(indexed_text(content), "a\n\n\nvrai");
}

#[test]
fn a_real_footnote_next_to_an_annotation_is_kept() {
    let content = "T[^1] ==a==[^a-1111]\n\n[^1]: source\n[^a-1111]: texte";
    assert_eq!(
        text_without_annotations(content),
        "T[^1] a\n\n[^1]: source\n"
    );
}

#[test]
fn passages_side_by_side_lose_each_their_marks() {
    let content = "==a==[^a-1111]==b==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    assert_eq!(text_without_annotations(content), "ab\n\n");
}

#[test]
fn the_continuation_lines_of_a_definition_go_with_it() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: début\n    suite\n\nfin\n";
    assert_eq!(text_without_annotations(content), "a\n\n\nfin\n");
}

#[test]
fn a_definition_in_the_middle_or_on_the_last_line_without_a_line_end_goes() {
    assert_eq!(
        text_without_annotations("[^a-1111]: milieu\n\nTexte ==a==[^a-1111]\n"),
        "\nTexte a\n"
    );
    assert_eq!(
        text_without_annotations("==a==[^a-1111]\n\n[^a-1111]: dernier"),
        "a\n\n"
    );
}

#[test]
fn crlf_line_ends_of_other_lines_are_kept_and_the_definition_takes_its_own() {
    let content = "Texte ==a==[^a-1111]\r\n\r\n[^a-1111]: x\r\n    y\r\nfin\r\n";
    assert_eq!(text_without_annotations(content), "Texte a\r\n\r\nfin\r\n");
}

#[test]
fn a_definition_in_code_stays_and_its_passage_is_not_an_annotation() {
    let content = "==a==[^a-1111]\n\n```\n[^a-1111]: x\n```\n";
    assert_eq!(
        text_without_annotations(content),
        "a\n\n```\n[^a-1111]: x\n```\n"
    );
}

#[test]
fn the_header_stays_as_written() {
    let content = "---\ntags: [x]\n---\n==a==[^a-1111]\n\n[^a-1111]: x\n";
    assert_eq!(
        text_without_annotations(content),
        "---\ntags: [x]\n---\na\n\n"
    );
}

#[test]
fn unicode_passages_are_kept_whole() {
    let content = "😀 ==café ☕ 日本語 👩‍💻==[^a-1111] é\n\n[^a-1111]: 日本語 ☕\n";
    assert_eq!(
        text_without_annotations(content),
        "😀 café ☕ 日本語 👩‍💻 é\n\n"
    );
}

#[test]
fn the_text_runs_on_across_the_end_of_a_passage() {
    let clean = text_without_annotations(ANNOTATED);
    assert!(clean.contains("mars pour des"));
    assert!(!clean.contains("=="));
    assert!(!clean.contains("a-7k2q"));
}

#[test]
fn annotation_texts_follow_the_order_of_the_passages() {
    let content =
        "==a==[^a-2222] ==b==[^a-1111]\n\n[^a-1111]: un\n[^a-2222]: deux\n[^a-3333]: orpheline";
    assert_eq!(annotation_texts(content), ["deux", "un"]);
}

#[test]
fn an_empty_annotation_gives_no_text_and_a_continued_one_keeps_its_lines() {
    let content = "==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]:\n[^a-2222]: début\n  suite\n";
    assert_eq!(annotation_texts(content), ["début\nsuite"]);
}

#[test]
fn the_indexed_text_is_the_clean_text_then_one_annotation_per_line() {
    let content = "==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]: délai\n[^a-2222]: prix\n";
    assert_eq!(indexed_text(content), "a b\n\n\ndélai\nprix");
}

#[test]
fn the_indexed_text_finds_an_annotation_word_but_never_a_mark() {
    let indexed = indexed_text(ANNOTATED);
    assert!(indexed.contains("Vérifier si c'est le prix ou le délai."));
    assert!(indexed.contains("devis de mars pour des raisons"));
    for hidden in ["7k2q", "a-7k2q", "==", "[^"] {
        assert!(!indexed.contains(hidden), "{hidden}");
    }
}

#[test]
fn an_annotation_without_text_adds_nothing_to_the_indexed_text() {
    let content = "==a==[^a-1111]\n\n[^a-1111]:\n";
    assert_eq!(indexed_text(content), "a\n\n");
}

#[test]
fn a_hundred_annotations_are_removed_and_listed() {
    let ids: Vec<String> = (0..100).map(|n| format!("a-{n:04}")).collect();
    let body: String = ids.iter().map(|id| format!("==p{id}==[^{id}]\n")).collect();
    let definitions: String = ids.iter().map(|id| format!("[^{id}]: t{id}\n")).collect();
    let content = format!("{body}\n{definitions}");
    let clean: String = ids.iter().map(|id| format!("p{id}\n")).collect();
    assert_eq!(text_without_annotations(&content), format!("{clean}\n"));
    assert_eq!(annotation_texts(&content).len(), 100);
}

#[test]
fn the_text_and_the_annotation_texts_come_from_one_reading() {
    let (text, annotations) = text_and_annotation_texts(ANNOTATED);
    assert_eq!(text, text_without_annotations(ANNOTATED));
    assert_eq!(annotations, annotation_texts(ANNOTATED));
    assert_eq!(annotations, ["Vérifier si c'est le prix ou le délai."]);
    assert_eq!(
        text_and_annotation_texts("texte"),
        ("texte".to_owned(), Vec::new())
    );
}
