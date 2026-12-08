use super::*;

/// La cible de la sélection du premier `part` de `content`.
fn target_of(content: &str, part: &str) -> Result<AnnotationTarget, RefusedAnnotation> {
    let at = content.find(part).expect("la partie est dans le texte");
    annotation_target(content, ContentType::Note, at..at + part.len())
}

/// Le texte du passage neuf que donne la sélection du premier `part` de `content`.
fn new_passage<'a>(content: &'a str, part: &str) -> &'a str {
    match target_of(content, part) {
        Ok(AnnotationTarget::New(range)) => &content[range],
        other => panic!("{part:?} dans {content:?} : {other:?}"),
    }
}

fn refused(content: &str, part: &str) -> RefusedAnnotation {
    match target_of(content, part) {
        Err(refused) => refused,
        other => panic!("{part:?} dans {content:?} : {other:?}"),
    }
}

fn id(text: &str) -> AnnotationId {
    AnnotationId::parse(text).expect("identifiant valide")
}

const NOTE: &str = "# Courses\n\nLe client a refusé le devis de mars pour des raisons de budget.\n";

#[test]
fn a_selection_in_a_paragraph_is_a_new_passage() {
    let found = target_of(NOTE, "le devis de mars");
    let at = NOTE.find("le devis").expect("présent");
    assert_eq!(
        found,
        Ok(AnnotationTarget::New(at..at + "le devis de mars".len()))
    );
}

#[test]
fn only_an_ordinary_note_is_annotable() {
    for kind in ContentType::ALL {
        let found = annotation_target(NOTE, kind, 12..14);
        if kind == ContentType::Note {
            assert!(found.is_ok(), "{kind:?}");
        } else {
            assert_eq!(found, Err(RefusedAnnotation::NotAnnotable), "{kind:?}");
        }
    }
    assert_eq!(
        annotation_target(NOTE, ContentType::MindMap, 0..0),
        Err(RefusedAnnotation::NotAnnotable)
    );
}

#[test]
fn an_edge_out_of_the_text_or_inside_a_character_is_refused() {
    let content = "aé b";
    let out = Err(RefusedAnnotation::Position(RefusedPosition::OutOfText));
    let inside = Err(RefusedAnnotation::Position(
        RefusedPosition::InsideCharacter,
    ));
    assert_eq!(annotation_target(content, ContentType::Note, 0..6), out);
    assert_eq!(annotation_target(content, ContentType::Note, 6..7), out);
    assert_eq!(annotation_target(content, ContentType::Note, 0..2), inside);
    assert_eq!(annotation_target(content, ContentType::Note, 2..5), inside);
    assert!(annotation_target(content, ContentType::Note, 0..5).is_ok());
}

#[test]
fn no_selection_is_refused() {
    let none = Err(RefusedAnnotation::NoSelection);
    assert_eq!(annotation_target(NOTE, ContentType::Note, 14..14), none);
    let reversed = Range { start: 16, end: 14 };
    assert_eq!(annotation_target(NOTE, ContentType::Note, reversed), none);
    assert_eq!(
        refused("a  \n\t b", "  \n\t "),
        RefusedAnnotation::NoSelection
    );
}

#[test]
fn spaces_and_line_ends_at_the_edges_are_not_in_the_passage() {
    assert_eq!(new_passage(NOTE, " le devis "), "le devis");
    assert_eq!(new_passage("a\tdevis\t", "\tdevis\t"), "devis");
    assert_eq!(new_passage("a devis\nb", " devis\n"), "devis");
    assert_eq!(new_passage("a devis\r\nb", " devis\r\n"), "devis");
    assert_eq!(new_passage("a\n devis", "\n devis"), "devis");
    assert_eq!(new_passage("a\u{a0}devis", "\u{a0}devis"), "\u{a0}devis");
}

#[test]
fn two_lines_of_one_paragraph_are_one_passage() {
    assert_eq!(new_passage("Texte a\nb fin", "a\nb"), "a\nb");
    assert_eq!(new_passage("> cite a\n> b fin", "a\n> b"), "a\n> b");
}

#[test]
fn a_selection_that_touches_two_blocks_is_refused() {
    let refusal = RefusedAnnotation::NotInOneBlock;
    assert_eq!(refused("un a\n\nb deux", "a\n\nb"), refusal);
    assert_eq!(refused("- un a\n- b deux", "a\n- b"), refusal);
    assert_eq!(refused("## Titre\ntexte", "Titre\ntexte"), refusal);
    assert_eq!(refused("a\n\n***\n\nb", "***"), refusal);
    assert_eq!(new_passage("un a\n\nb deux", "a"), "a");
    assert_eq!(new_passage("un a\n\nb deux", "b"), "b");
}

#[test]
fn a_selection_in_code_is_refused() {
    assert_eq!(
        refused("a\n\n```\ncode\n```\n", "code"),
        RefusedAnnotation::Code
    );
    assert_eq!(refused("a\n\n    code\n", "code"), RefusedAnnotation::Code);
    assert_eq!(
        refused("a\n\n```\ncode\n```\n", "a\n\n```"),
        RefusedAnnotation::Code
    );
    assert_eq!(refused("un `code` deux", "code"), RefusedAnnotation::Code);
    assert_eq!(refused("un `code` deux", "`co"), RefusedAnnotation::Code);
    assert_eq!(refused("un `code` deux", "de`"), RefusedAnnotation::Code);
}

#[test]
fn a_selection_that_holds_inline_code_whole_is_a_passage() {
    assert_eq!(
        new_passage("un `code` deux", "un `code` deux"),
        "un `code` deux"
    );
    assert_eq!(new_passage("un `x` deux", "`x`"), "`x`");
}

#[test]
fn a_selection_that_is_exactly_a_passage_is_its_annotation() {
    let content = "Texte ==le devis==[^a-1111] fin\n\n[^a-1111]: Vérifier\n";
    let annotated = Ok(AnnotationTarget::Annotated(id("a-1111")));
    assert_eq!(target_of(content, "le devis"), annotated);
    assert_eq!(target_of(content, " ==le devis==[^a-1111] "), annotated);
    assert_eq!(target_of(content, "==le devis"), annotated);
    assert_eq!(target_of(content, "le devis==[^a-1111]"), annotated);
    assert_eq!(
        target_of(content, "le devis=="),
        Err(RefusedAnnotation::Overlap)
    );
}

#[test]
fn the_second_of_two_annotations_is_found_by_its_passage() {
    let content = "==a==[^a-1111] et ==b==[^a-2222]\n\n[^a-1111]: x\n[^a-2222]: y\n";
    assert_eq!(
        target_of(content, "b"),
        Ok(AnnotationTarget::Annotated(id("a-2222")))
    );
}

#[test]
fn a_selection_that_overlaps_a_passage_is_refused() {
    let content = "Avant ==le devis==[^a-1111] après\n\n[^a-1111]: Vérifier\n";
    for part in [
        "Avant ==le",
        "devis==[^a-1111] après",
        "Avant ==le devis==[^a-1111] après",
        "devis",
        "le dev",
        "[^a-1111]",
    ] {
        assert_eq!(
            refused(content, part),
            RefusedAnnotation::Overlap,
            "{part:?}"
        );
    }
    assert_eq!(new_passage(content, "Avant"), "Avant");
    assert_eq!(new_passage(content, "après"), "après");
    assert_eq!(new_passage("x==a==[^a-1111]y\n\n[^a-1111]: t", "x"), "x");
    assert_eq!(new_passage("x==a==[^a-1111]y\n\n[^a-1111]: t", "y"), "y");
}

#[test]
fn a_selection_in_a_definition_is_refused() {
    assert_eq!(
        refused("Texte\n\n[^a-1111]: Vérifier\n", "Vérifier"),
        RefusedAnnotation::Overlap
    );
    assert_eq!(
        refused("Texte\n[^a-9zzz]: reste\n", "Texte\n[^a"),
        RefusedAnnotation::Overlap
    );
    assert_eq!(
        refused("Texte\n\n[^a-9zzz]: reste\n", "reste"),
        RefusedAnnotation::Overlap
    );
}

#[test]
fn a_passage_without_definition_and_a_true_footnote_are_ordinary_text() {
    assert_eq!(new_passage("Texte ==abc==[^a-1111] fin", "abc"), "abc");
    assert_eq!(new_passage("Texte\n\n[^1]: source\n", "source"), "source");
    assert_eq!(
        new_passage("==a==[^a-1111] ==b==[^a-1111]\n\n[^a-1111]: x\n", "b"),
        "b"
    );
}
