//! Les segments d'une note annotée (`doc/specs/annotations.md`, recherche par le sens) : son texte
//! sans annotations, puis un segment d'annotation par texte d'annotation.

use super::*;

const ANNOTATED: &str = "# Courses\n\nLe client a refusé le ==devis de mars==[^a-7k2q] pour des raisons de budget.\n\n## Suite\n\nRelancer ==Jean==[^a-b3x9].\n\n[^a-7k2q]: Vérifier le délai\n[^a-b3x9]: À reprendre\n  avant lundi\n";

fn described(found: &[Segment]) -> Vec<(String, String, SegmentKind)> {
    found
        .iter()
        .map(|s| (s.heading(), s.text().to_owned(), s.kind()))
        .collect()
}

fn text(heading: &str, text: &str) -> (String, String, SegmentKind) {
    (heading.to_owned(), text.to_owned(), SegmentKind::Text)
}

fn annotation(heading: &str, text: &str) -> (String, String, SegmentKind) {
    (heading.to_owned(), text.to_owned(), SegmentKind::Annotation)
}

#[test]
fn a_segment_of_a_note_is_a_text_segment() {
    assert!(
        segments("Courses", ANNOTATED)
            .iter()
            .all(|s| s.kind() == SegmentKind::Text)
    );
    assert_eq!(SegmentKind::default(), SegmentKind::Text);
}

#[test]
fn an_annotated_note_is_cut_in_its_text_without_annotations_then_one_segment_per_annotation() {
    assert_eq!(
        described(&annotated_segments("Courses", ANNOTATED)),
        [
            text(
                "Courses",
                "Le client a refusé le devis de mars pour des raisons de budget."
            ),
            text("Courses > Suite", "Relancer Jean."),
            annotation("Courses", "Vérifier le délai"),
            annotation("Courses", "À reprendre\navant lundi"),
        ]
    );
}

#[test]
fn a_note_without_annotations_has_the_segments_of_its_text() {
    let content = "# A\n\nun ==mot== et une note[^1].\n\n[^1]: source\n";
    assert_eq!(annotated_segments("A", content), segments("A", content));
    assert!(annotated_segments("A", "").is_empty());
}

#[test]
fn an_annotation_without_text_makes_no_segment() {
    let content = "# A\n\nle ==mot==[^a-7k2q]\n\n[^a-7k2q]:\n";
    assert_eq!(
        described(&annotated_segments("A", content)),
        [text("A", "le mot")]
    );
}

#[test]
fn an_annotation_alone_still_gives_its_segment() {
    let content = "# A\n\n==mot==[^a-7k2q]\n\n[^a-7k2q]: une remarque\n";
    assert_eq!(
        described(&annotated_segments("A", content)),
        [text("A", "mot"), annotation("A", "une remarque")]
    );
}

#[test]
fn a_long_annotation_is_cut_between_its_words_at_exactly_the_maximum() {
    let word = "abcd";
    let long = vec![word; 300].join(" ");
    let content = format!("# A\n\n==mot==[^a-7k2q]\n\n[^a-7k2q]: {long}\n");
    let found = annotated_segments("A", &content);
    let pieces: Vec<usize> = found[1..]
        .iter()
        .map(|s| s.text().chars().count())
        .collect();
    // 240 mots de 4 lettres et 239 espaces : 1 199 caractères ; le 241e n'y tient plus.
    assert_eq!(pieces, [1_199, 299]);
    assert!(
        found[1..]
            .iter()
            .all(|s| s.kind() == SegmentKind::Annotation)
    );
}

#[test]
fn the_key_of_a_text_segment_does_not_depend_on_its_kind() {
    let stored = Segment::from_stored("Note > Titre", "le texte", None, SegmentKind::Text);
    assert_eq!(stored.key(), SegmentKey::new(0xa4eb_4e45_a391_e5d0));
}

#[test]
fn the_key_of_an_annotation_segment_differs_from_that_of_the_same_text() {
    let of = |kind| Segment::from_stored("Note", "le texte", None, kind).key();
    assert_ne!(of(SegmentKind::Annotation), of(SegmentKind::Text));
    assert_eq!(of(SegmentKind::Annotation), of(SegmentKind::Annotation));
    assert_eq!(
        of(SegmentKind::Annotation),
        SegmentKey::new(0xc5c8_f1fb_0b02_68d7)
    );
}

#[test]
fn a_stored_annotation_segment_behaves_like_the_original() {
    for segment in annotated_segments("Courses", ANNOTATED) {
        let stored = Segment::from_stored(
            &segment.heading(),
            segment.text(),
            segment.node(),
            segment.kind(),
        );
        assert_eq!(stored.text(), segment.text());
        assert_eq!(stored.kind(), segment.kind());
        assert_eq!(stored.key(), segment.key());
    }
}
