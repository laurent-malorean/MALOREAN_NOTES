use super::*;

fn headings_and_texts(content: &str) -> Vec<(String, String)> {
    segments("Ma note", content)
        .iter()
        .map(|s| (s.heading(), s.text().to_owned()))
        .collect()
}

fn pair(heading: &str, text: &str) -> (String, String) {
    (heading.to_owned(), text.to_owned())
}

#[test]
fn a_note_without_text_has_no_segment() {
    assert!(segments("Ma note", "").is_empty());
    assert!(segments("Ma note", "# Ma note\n\n").is_empty());
}

#[test]
fn text_without_heading_is_one_segment_under_the_note_title() {
    assert_eq!(
        headings_and_texts("Bonjour\n\nle monde\n"),
        vec![pair("Ma note", "Bonjour\n\nle monde")]
    );
}

#[test]
fn the_note_own_heading_is_not_a_section() {
    assert_eq!(
        headings_and_texts("# Ma note\n\nintro"),
        vec![pair("Ma note", "intro")]
    );
}

#[test]
fn each_heading_starts_a_segment_with_its_title() {
    let content = "# Ma note\n\nintro\n\n## A\n\nun\n\n### B\n\ndeux\n";
    assert_eq!(
        headings_and_texts(content),
        vec![
            pair("Ma note", "intro"),
            pair("Ma note > A", "un"),
            pair("Ma note > B", "deux"),
        ]
    );
}

#[test]
fn a_heading_without_text_makes_no_segment() {
    assert_eq!(
        headings_and_texts("## Vide\n\n## Plein\n\ntexte"),
        vec![pair("Ma note > Plein", "texte")]
    );
}

#[test]
fn the_front_matter_is_not_text() {
    assert_eq!(
        headings_and_texts("---\ntags: [a]\n---\n# Ma note\n\ntexte"),
        vec![pair("Ma note", "texte")]
    );
}

#[test]
fn heading_marks_and_closing_hashes_are_removed() {
    assert_eq!(
        headings_and_texts("###### Fin ######\n\ntexte"),
        vec![pair("Ma note > Fin", "texte")]
    );
}

#[test]
fn a_hash_without_space_is_text_not_a_heading() {
    assert_eq!(
        headings_and_texts("#etiquette en début de ligne"),
        vec![pair("Ma note", "#etiquette en début de ligne")]
    );
}

#[test]
fn a_hash_then_a_tab_is_text_not_a_heading_as_for_the_note_title() {
    assert_eq!(
        headings_and_texts("##\tSection\n\ntexte"),
        vec![pair("Ma note", "##\tSection\n\ntexte")]
    );
}

#[test]
fn an_indented_fence_or_a_tilde_fence_hides_headings_as_everywhere() {
    assert_eq!(
        headings_and_texts("   ~~~\n## dans le code\n~~~"),
        vec![pair("Ma note", "   ~~~\n## dans le code\n~~~")]
    );
}

#[test]
fn a_mark_without_title_is_text() {
    assert_eq!(
        headings_and_texts("## \n\ntexte"),
        vec![pair("Ma note", "##\n\ntexte")]
    );
}

#[test]
fn seven_hashes_or_an_indented_line_is_text_not_a_heading() {
    assert_eq!(
        headings_and_texts("####### sept\n\n un retrait"),
        vec![pair("Ma note", "####### sept\n\n un retrait")]
    );
}

#[test]
fn paragraphs_are_gathered_up_to_exactly_the_maximum() {
    let (short, long) = ("a".repeat(599), "b".repeat(600));
    assert_eq!(
        headings_and_texts(&format!("{short}\n\n{short}")),
        vec![pair("Ma note", &format!("{short}\n\n{short}"))]
    );
    assert_eq!(
        headings_and_texts(&format!("{long}\n\n{short}")),
        vec![pair("Ma note", &long), pair("Ma note", &short)]
    );
}

#[test]
fn words_of_a_long_paragraph_are_gathered_up_to_exactly_the_maximum() {
    let (a, b, c) = ("a".repeat(599), "b".repeat(600), "c".repeat(10));
    assert_eq!(
        headings_and_texts(&format!("{a} {b} {c}")),
        vec![pair("Ma note", &format!("{a} {b}")), pair("Ma note", &c)]
    );
    let (d, e) = ("d".repeat(600), "e".repeat(600));
    assert_eq!(
        headings_and_texts(&format!("{d} {e} f")),
        vec![pair("Ma note", &d), pair("Ma note", &format!("{e} f"))]
    );
}

#[test]
fn a_hash_line_in_a_code_block_is_not_a_heading() {
    let content = "## Script\n\n```bash\n# commentaire\nls\n```\n";
    assert_eq!(
        headings_and_texts(content),
        vec![pair("Ma note > Script", "```bash\n# commentaire\nls\n```")]
    );
}

#[test]
fn a_long_section_is_cut_between_paragraphs() {
    let paragraph = "a".repeat(700);
    let content = format!("## Long\n\n{paragraph}\n\n{paragraph}\n\n{paragraph}");
    let found = headings_and_texts(&content);
    assert_eq!(
        found,
        vec![
            pair("Ma note > Long", &paragraph),
            pair("Ma note > Long", &paragraph),
            pair("Ma note > Long", &paragraph),
        ]
    );
}

#[test]
fn small_paragraphs_are_gathered_up_to_the_maximum() {
    let paragraph = "a".repeat(500);
    let content = format!("{paragraph}\n\n{paragraph}\n\n{paragraph}");
    let found = headings_and_texts(&content);
    assert_eq!(
        found,
        vec![
            pair("Ma note", &format!("{paragraph}\n\n{paragraph}")),
            pair("Ma note", &paragraph),
        ]
    );
}

#[test]
fn a_paragraph_longer_than_the_maximum_is_cut_between_words() {
    let words = vec!["mot"; 500].join(" ");
    let found = headings_and_texts(&words);
    assert_eq!(found.len(), 2);
    assert!(
        found
            .iter()
            .all(|(_, text)| text.chars().count() <= MAX_SEGMENT_CHARS)
    );
    assert!(
        found
            .iter()
            .all(|(_, text)| text.split(' ').all(|w| w == "mot"))
    );
    let rejoined: Vec<_> = found.iter().map(|(_, text)| text.as_str()).collect();
    assert_eq!(rejoined.join(" "), words);
}

#[test]
fn the_maximum_counts_characters_not_bytes() {
    let paragraph = "é".repeat(MAX_SEGMENT_CHARS);
    assert_eq!(
        headings_and_texts(&paragraph),
        vec![pair("Ma note", &paragraph)]
    );
}

#[test]
fn a_word_longer_than_the_maximum_is_cut_at_the_maximum() {
    let word = "x".repeat(MAX_SEGMENT_CHARS + 5);
    let found = headings_and_texts(&word);
    assert_eq!(
        found,
        vec![
            pair("Ma note", &"x".repeat(MAX_SEGMENT_CHARS)),
            pair("Ma note", "xxxxx"),
        ]
    );
}

#[test]
fn a_key_is_the_fnv_hash_of_the_heading_a_zero_byte_and_the_text() {
    let segment = &segments("Note", "## Titre\n\nle texte")[0];
    assert_eq!(segment.heading(), "Note > Titre");
    assert_eq!(segment.key(), SegmentKey::new(0xa4eb_4e45_a391_e5d0));
    assert_eq!(segment.key().value(), 0xa4eb_4e45_a391_e5d0);
}

#[test]
fn the_embedding_text_is_the_full_heading_then_a_blank_line_then_the_text() {
    let found = segments("Ma note", "## Dessert\n\nTarte aux pommes");
    assert_eq!(
        found[0].embedding_text(),
        "Ma note > Dessert\n\nTarte aux pommes"
    );
    assert_eq!(
        Segment::from_stored("Ma note > Dessert", "Tarte", None, SegmentKind::Text)
            .embedding_text(),
        "Ma note > Dessert\n\nTarte"
    );
}

#[test]
fn the_separator_keeps_the_heading_and_the_text_apart() {
    assert_eq!(
        Segment::from_stored("", "", None, SegmentKind::Text)
            .key()
            .value(),
        0xaf63_bd4c_8601_b7df
    );
    assert_eq!(
        Segment::from_stored("a", "", None, SegmentKind::Text)
            .key()
            .value(),
        0x089b_e207_b544_f1e4
    );
    assert_eq!(
        Segment::from_stored("", "a", None, SegmentKind::Text)
            .key()
            .value(),
        0x0832_6707_b4eb_37da
    );
    assert_ne!(
        Segment::from_stored("a", "b", None, SegmentKind::Text).key(),
        Segment::from_stored("", "ab", None, SegmentKind::Text).key()
    );
}

#[test]
fn a_key_changes_with_the_heading_or_the_text_only() {
    let first = segments("Note", "un")[0].key();
    assert_eq!(first, segments("Note", "un")[0].key());
    assert_ne!(first, segments("Autre", "un")[0].key());
    assert_ne!(first, segments("Note", "deux")[0].key());
    assert_eq!(first, segments("Note", "---\ntags: x\n---\nun")[0].key());
}

#[test]
fn a_stored_segment_behaves_like_the_original() {
    for segment in segments("Ma note", "intro\n\n## Suite > et fin\n\ntexte") {
        let stored = Segment::from_stored(
            &segment.heading(),
            segment.text(),
            segment.node(),
            segment.kind(),
        );
        assert_eq!(stored.heading(), segment.heading());
        assert_eq!(stored.text(), segment.text());
        assert_eq!(stored.key(), segment.key());
    }
}

fn key(value: u64) -> SegmentKey {
    SegmentKey::new(value)
}

#[test]
fn unchanged_segments_are_kept_whatever_their_place() {
    let old = [(10, key(1)), (11, key(2)), (12, key(3))];
    let plan = reuse(&old, &[key(3), key(9), key(1)]);
    assert_eq!(plan.kept, [Some(12), None, Some(10)]);
    assert_eq!(plan.removed, [11]);
}

#[test]
fn identical_segments_are_matched_one_to_one() {
    let old = [(1, key(5)), (2, key(5))];
    let plan = reuse(&old, &[key(5), key(5), key(5)]);
    assert_eq!(plan.kept, [Some(1), Some(2), None]);
    assert!(plan.removed.is_empty());
    let plan = reuse(&old, &[key(5)]);
    assert_eq!(plan.kept, [Some(1)]);
    assert_eq!(plan.removed, [2]);
}

#[test]
fn nothing_old_or_nothing_new_is_handled() {
    assert_eq!(reuse::<u8>(&[], &[key(1)]).kept, [None]);
    let plan = reuse(&[(7, key(1))], &[]);
    assert!(plan.kept.is_empty());
    assert_eq!(plan.removed, [7]);
}
