use proptest::prelude::*;

use super::*;
use crate::annotations::reading::read_passages;

const NOTE: &str = "# Courses\n\nLe client a refusé le devis de mars pour des raisons de budget.\n";

/// Un tirage qui donne toujours `number`.
fn always(number: u64) -> impl FnMut() -> u64 {
    move || number
}

/// Le nombre dont les 4 chiffres en base 36 forment `tail` (`1111` pour `a-1111`).
fn number(tail: &str) -> u64 {
    u64::from_str_radix(tail, 36).expect("chiffres en base 36")
}

fn text(written: &str) -> AnnotationText {
    AnnotationText::new(written).expect("texte non vide")
}

/// Annoter le premier `part` de `content` avec `written`, sous l'identifiant `a-<tail>`.
fn annotate_part(content: &str, part: &str, written: &str, tail: &str) -> Annotating {
    let at = content.find(part).expect("la partie est dans le texte");
    annotate(
        content,
        ContentType::Note,
        at..at + part.len(),
        &text(written),
        always(number(tail)),
    )
    .expect("sélection permise")
}

/// Le texte de la note après avoir annoté le premier `part` de `content`.
fn annotated(content: &str, part: &str, written: &str, tail: &str) -> String {
    match annotate_part(content, part, written, tail) {
        Annotating::Change(change) => applied(content, &change.changes),
        Annotating::Existing(id) => panic!("annotation existante {id}"),
    }
}

/// `content` sans le passage ni la définition de l'annotation `id` : ses `==`, son renvoi, sa
/// définition et le retour à la ligne (ou la ligne vide) qui la précède.
fn removed(content: &str, id: &AnnotationId) -> String {
    let read = read_annotations(content);
    let annotation = read
        .annotations
        .iter()
        .find(|annotation| annotation.id == *id)
        .expect("annotation relue");
    let definition = annotation.definition.clone();
    let before = if content[..definition.start].ends_with("\n\n") {
        2
    } else {
        1
    };
    let mut zones = [
        annotation.passage.opening.clone(),
        annotation.passage.closing.clone(),
        definition.start - before..definition.end,
    ];
    zones.sort_by_key(|zone| zone.start);
    let mut out = String::new();
    let mut kept = 0;
    for zone in zones {
        out.push_str(&content[kept..zone.start]);
        kept = zone.end;
    }
    out.push_str(&content[kept..]);
    out
}

fn id(text: &str) -> AnnotationId {
    AnnotationId::parse(text).expect("identifiant valide")
}

#[test]
fn annotating_surrounds_the_passage_and_adds_the_definition_after_a_blank_line() {
    assert_eq!(
        annotated(NOTE, "le devis de mars", "Vérifier", "1111"),
        "# Courses\n\nLe client a refusé ==le devis de mars==[^a-1111] pour des raisons de \
         budget.\n\n[^a-1111]: Vérifier\n"
    );
}

#[test]
fn the_changes_are_three_insertions_in_the_order_of_the_text() {
    let Annotating::Change(change) = annotate_part("ab cd\n", "cd", "x", "1111") else {
        panic!("annotation neuve attendue");
    };
    assert_eq!(change.id, id("a-1111"));
    assert_eq!(
        change.changes,
        [
            TextChange {
                from: 3,
                to: 3,
                insert: "==".to_owned()
            },
            TextChange {
                from: 5,
                to: 5,
                insert: "==[^a-1111]".to_owned()
            },
            TextChange {
                from: 5,
                to: 5,
                insert: "\n\n[^a-1111]: x".to_owned()
            },
        ]
    );
}

#[test]
fn the_identifier_is_drawn_again_when_it_is_already_a_mark_of_the_note() {
    let content = "Texte[^a-1111] fin\n";
    let mut draws = [number("1111"), number("2222")].into_iter();
    let found = annotate(content, ContentType::Note, 0..5, &text("x"), move || {
        draws.next().expect("deux tirages")
    });
    let Ok(Annotating::Change(change)) = found else {
        panic!("annotation neuve attendue : {found:?}");
    };
    assert_eq!(change.id, id("a-2222"));
}

#[test]
fn a_second_definition_is_glued_to_the_first() {
    let once = annotated(NOTE, "le devis de mars", "Vérifier", "1111");
    let twice = annotated(&once, "client", "Qui ?", "2222");
    assert!(
        twice.ends_with("budget.\n\n[^a-1111]: Vérifier\n[^a-2222]: Qui ?\n"),
        "{twice:?}"
    );
    let thrice = annotated(&twice, "raisons", "Lesquelles ?", "3333");
    assert!(
        thrice.ends_with("[^a-1111]: Vérifier\n[^a-2222]: Qui ?\n[^a-3333]: Lesquelles ?\n"),
        "{thrice:?}"
    );
}

#[test]
fn a_definition_is_glued_to_an_orphan_and_to_the_follow_lines_of_a_definition() {
    assert_eq!(
        annotated("Texte\n\n[^a-9zzz]: reste\n", "Texte", "x", "1111"),
        "==Texte==[^a-1111]\n\n[^a-9zzz]: reste\n[^a-1111]: x\n"
    );
    assert_eq!(
        annotated(
            "Texte ==a==[^a-2222]\n\n[^a-2222]: début\n    suite\n",
            "Texte",
            "x",
            "1111"
        ),
        "==Texte==[^a-1111] ==a==[^a-2222]\n\n[^a-2222]: début\n    suite\n[^a-1111]: x\n"
    );
}

#[test]
fn a_true_footnote_at_the_end_is_kept_apart_by_a_blank_line() {
    assert_eq!(
        annotated("Texte[^1]\n\n[^1]: source\n", "Texte", "x", "1111"),
        "==Texte==[^a-1111][^1]\n\n[^1]: source\n\n[^a-1111]: x\n"
    );
}

#[test]
fn a_definition_in_the_middle_does_not_draw_the_new_one() {
    let content = "Texte ==a==[^a-2222]\n\n[^a-2222]: milieu\n\nFin du texte\n";
    assert_eq!(
        annotated(content, "Fin", "x", "1111"),
        "Texte ==a==[^a-2222]\n\n[^a-2222]: milieu\n\n==Fin==[^a-1111] du texte\n\n[^a-1111]: x\n"
    );
}

#[test]
fn the_definition_goes_after_the_last_line_that_is_not_blank() {
    assert_eq!(
        annotated("Texte\n\n\n  \n", "Texte", "x", "1111"),
        "==Texte==[^a-1111]\n\n[^a-1111]: x\n\n\n  \n"
    );
    assert_eq!(
        annotated("Texte  \n", "Texte", "x", "1111"),
        "==Texte==[^a-1111]  \n\n[^a-1111]: x\n"
    );
}

#[test]
fn a_note_without_a_final_line_end_receives_one() {
    let once = annotated("texte", "texte", "x", "1111");
    assert_eq!(once, "==texte==[^a-1111]\n\n[^a-1111]: x\n");
    assert_eq!(removed(&once, &id("a-1111")), "texte\n");
    assert_eq!(
        annotated("a\n\nb", "a", "x", "1111"),
        "==a==[^a-1111]\n\nb\n\n[^a-1111]: x\n"
    );
}

#[test]
fn a_passage_over_several_lines_of_a_paragraph_is_surrounded_whole() {
    assert_eq!(
        annotated("Texte a\nb fin\n", "a\nb", "x", "1111"),
        "Texte ==a\nb==[^a-1111] fin\n\n[^a-1111]: x\n"
    );
}

#[test]
fn spaces_at_the_edges_of_the_selection_stay_outside_the_passage() {
    assert_eq!(
        annotated(NOTE, " le devis ", "x", "1111"),
        "# Courses\n\nLe client a refusé ==le devis==[^a-1111] de mars pour des raisons de \
         budget.\n\n[^a-1111]: x\n"
    );
}

#[test]
fn a_text_of_several_lines_is_written_with_indented_continuation_lines() {
    let once = annotated("Texte\n", "Texte", "  ligne 1\n\nligne 3  ", "1111");
    assert_eq!(
        once,
        "==Texte==[^a-1111]\n\n[^a-1111]: ligne 1\n\n    ligne 3\n"
    );
}

#[test]
fn a_text_of_several_lines_is_read_back_as_it_was_written() {
    let text = "ligne 1\n\n  ligne 3\n[^a-2222]: pas une définition\n# pas un titre";
    let once = annotated("Texte\n", "Texte", text, "1111");
    let read = read_annotations(&once);
    assert_eq!(read.annotations.len(), 1);
    assert_eq!(read.annotations[0].text, text);
    assert!(read.orphans.is_empty());
}

#[test]
fn a_second_annotation_is_glued_after_a_definition_of_several_lines() {
    let once = annotated("Un deux\n", "Un", "a\n\nb", "1111");
    let twice = annotated(&once, "deux", "c", "2222");
    assert_eq!(
        twice,
        "==Un==[^a-1111] ==deux==[^a-2222]\n\n[^a-1111]: a\n\n    b\n[^a-2222]: c\n"
    );
    let read = read_annotations(&twice);
    assert_eq!(read.annotations[0].text, "a\n\nb");
    assert_eq!(read.annotations[1].text, "c");
}

#[test]
fn crlf_line_ends_are_kept_and_no_new_one_is_written() {
    let content = "# T\r\n\r\nUn texte\r\nfin\r\n";
    let once = annotated(content, "texte", "x", "1111");
    assert_eq!(
        once,
        "# T\r\n\r\nUn ==texte==[^a-1111]\r\nfin\n\n[^a-1111]: x\r\n"
    );
    assert_eq!(removed(&once, &id("a-1111")), content);
    assert_eq!(read_annotations(&once).annotations[0].text, "x");
}

#[test]
fn an_exact_passage_writes_nothing() {
    let once = annotated(NOTE, "le devis de mars", "Vérifier", "1111");
    assert_eq!(
        annotate_part(&once, "le devis de mars", "autre", "2222"),
        Annotating::Existing(id("a-1111"))
    );
}

#[test]
fn a_refused_selection_writes_nothing() {
    let found = annotate("a\n\nb\n", ContentType::Note, 0..4, &text("x"), always(0));
    assert_eq!(found, Err(RefusedAnnotation::NotInOneBlock));
    let found = annotate(NOTE, ContentType::Canvas, 12..14, &text("x"), always(0));
    assert_eq!(found, Err(RefusedAnnotation::NotAnnotable));
}

#[test]
fn a_text_that_would_open_a_comment_is_refused_and_the_next_annotations_stay_readable() {
    assert_eq!(
        AnnotationText::new("à voir <!-- plus tard"),
        Err(RefusedAnnotation::CommentOpening)
    );
    let once = annotated(NOTE, "client", "voir <!- plus tard -->", "1111");
    let twice = annotated(&once, "devis", "Combien ?", "2222");
    let thrice = annotated(&twice, "budget", "Source ?", "3333");
    let read = read_annotations(&thrice);
    let texts: Vec<&str> = read.annotations.iter().map(|a| a.text.as_str()).collect();
    assert_eq!(texts, ["voir <!- plus tard -->", "Combien ?", "Source ?"]);
    assert!(read.orphans.is_empty());
}

#[test]
fn a_hundred_annotations_have_a_hundred_identifiers() {
    let mut content = (0..100)
        .map(|k| format!("mot{k:03}"))
        .collect::<Vec<_>>()
        .join(" ");
    content.push('\n');
    let mut seed = 7_u64;
    let mut draw = move || {
        seed = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1);
        seed >> 33
    };
    for k in 0..100 {
        let part = format!("mot{k:03}");
        let at = content.find(&part).expect("présent");
        let found = annotate(
            &content,
            ContentType::Note,
            at..at + part.len(),
            &text("x"),
            &mut draw,
        );
        let Ok(Annotating::Change(change)) = found else {
            panic!("{part} : {found:?}");
        };
        content = applied(&content, &change.changes);
    }
    let read = read_annotations(&content);
    assert_eq!(read.annotations.len(), 100);
    let ids: std::collections::HashSet<_> = read.annotations.iter().map(|a| a.id.clone()).collect();
    assert_eq!(ids.len(), 100);
}

#[test]
fn applying_no_change_keeps_the_text() {
    assert_eq!(applied("abc", &[]), "abc");
    let replace = TextChange {
        from: 1,
        to: 2,
        insert: "XY".to_owned(),
    };
    assert_eq!(applied("abc", &[replace]), "aXYc");
}

/// Un texte de note qui finit par une fin de ligne, fait de caractères de Markdown, et une
/// sélection dans ce texte.
fn note_and_selection() -> impl Strategy<Value = (String, std::ops::Range<usize>)> {
    let pieces = prop::sample::select(vec![
        "a",
        "b",
        "é",
        " ",
        " ",
        "\n",
        "\n\n",
        "=",
        "==",
        "*",
        "**",
        "`",
        "[",
        "]",
        "(",
        ")",
        "\\",
        "# ",
        "## ",
        "- ",
        "> ",
        "|",
        "!",
        "^",
        ":",
        "<!--",
        "-->",
        "[[",
        "]]",
        "~",
        "_",
        "    ",
        "```\n",
        "[^a-1111]",
        "[^a-1111]: t\n",
        "==x==[^a-2222]",
        "\n[^a-2222]: d\n",
        "https://e.fr ",
    ]);
    (
        prop::collection::vec(pieces, 1..30),
        any::<prop::sample::Index>(),
        any::<prop::sample::Index>(),
    )
        .prop_map(|(pieces, first, second)| {
            let mut content = pieces.concat();
            content.push('\n');
            let stops: Vec<usize> = content
                .char_indices()
                .map(|(at, _)| at)
                .chain([content.len()])
                .collect();
            let (a, b) = (first.get(&stops), second.get(&stops));
            (content, *a.min(b)..*a.max(b))
        })
}

proptest! {
    #[test]
    fn removing_what_annotating_wrote_gives_back_the_note((content, selection) in note_and_selection()) {
        let found = annotate(&content, ContentType::Note, selection, &text("note"), always(number("zzzz")));
        if let Ok(Annotating::Change(change)) = found {
            let before = read_annotations(&content);
            let written = applied(&content, &change.changes);
            let after = read_annotations(&written);
            prop_assert_eq!(after.annotations.len(), before.annotations.len() + 1);
            let new = after.annotations.iter().find(|a| a.id == change.id).expect("relue");
            prop_assert_eq!(&new.text, "note");
            let passage = &written[new.passage.text.clone()];
            let original = &content[change.changes[0].from..change.changes[1].from];
            prop_assert_eq!(passage, original);
            prop_assert!(!written.contains('\r') || content.contains('\r'));
            prop_assert!(written.ends_with('\n'));
            prop_assert_eq!(removed(&written, &change.id), content.clone());
            let removal = crate::annotations::remove(&written, &change.id).expect("connue");
            prop_assert_eq!(applied(&written, &removal.changes), content);
            let rewrite = crate::annotations::change_text(&written, &change.id, &text("autre")).expect("connue");
            let rewritten = applied(&written, &rewrite.changes);
            let reread = read_annotations(&rewritten);
            prop_assert_eq!(reread.annotations.len(), after.annotations.len());
            prop_assert_eq!(reread.annotations.iter().find(|a| a.id == change.id).map(|a| a.text.as_str()), Some("autre"));
            prop_assert_eq!(applied(&rewritten, &crate::annotations::change_text(&rewritten, &change.id, &text("note")).expect("connue").changes), written.clone());
            prop_assert!(read_passages(&written).iter().any(|(id, _)| *id == change.id));
        }
    }
}
