use super::*;

/// L'identifiant et le texte de chaque passage lu dans `content`, dans l'ordre.
fn read(content: &str) -> Vec<(String, &str)> {
    read_passages(content)
        .into_iter()
        .map(|(id, passage)| (id.as_str().to_owned(), &content[passage.text]))
        .collect()
}

fn one(id: &str, text: &str) -> Vec<(String, String)> {
    vec![(id.to_owned(), text.to_owned())]
}

fn owned(found: Vec<(String, &str)>) -> Vec<(String, String)> {
    found
        .into_iter()
        .map(|(id, text)| (id, text.to_owned()))
        .collect()
}

#[test]
fn a_passage_gives_its_marks_its_text_and_its_block_in_bytes() {
    let content = "Texte ==abc==[^a-1111] fin\n\nautre";
    let found = read_passages(content);
    assert_eq!(found.len(), 1);
    let (id, passage) = &found[0];
    assert_eq!(id.as_str(), "a-1111");
    assert_eq!(passage.opening, 6..8);
    assert_eq!(passage.text, 8..11);
    assert_eq!(passage.closing, 11..22);
    assert_eq!(passage.block, 0..26);
    assert_eq!(&content[passage.closing.clone()], "==[^a-1111]");
}

#[test]
fn a_passage_is_never_empty_and_needs_its_glued_mark() {
    for content in [
        "Texte ====[^a-1111] fin",
        "Texte ==abc== fin",
        "Texte[^a-1111] fin",
        "Texte ==abc== [^a-1111] fin",
        "Texte ==abc==[a-1111] fin",
        "Texte ==abc==[^a-1111 fin",
        "Texte ==abc==[^a-1111",
        "Texte ==abc",
        "",
    ] {
        assert!(read(content).is_empty(), "{content:?}");
    }
}

#[test]
fn a_malformed_identifier_or_a_real_footnote_is_not_a_passage() {
    for mark in ["a-12", "a-12345", "a-AB12", "b-1111", "1", "a", "abcd", ""] {
        let content = format!("==abc==[^{mark}]");
        assert!(read(&content).is_empty(), "{content}");
    }
}

#[test]
fn passages_side_by_side_are_both_read_in_order() {
    assert_eq!(
        owned(read("==a==[^a-1111]==b==[^a-2222]")),
        vec![
            ("a-1111".to_owned(), "a".to_owned()),
            ("a-2222".to_owned(), "b".to_owned())
        ]
    );
}

#[test]
fn a_single_line_break_inside_a_paragraph_is_allowed() {
    assert_eq!(
        owned(read("Texte ==a\nb==[^a-1111] fin")),
        one("a-1111", "a\nb")
    );
    assert_eq!(
        owned(read("Texte ==a\r\nb==[^a-1111] fin\r\n")),
        one("a-1111", "a\r\nb")
    );
}

#[test]
fn a_passage_over_two_blocks_is_not_read() {
    assert!(read("==a\n\nb==[^a-1111]").is_empty());
    assert!(read("- ==a\n- b==[^a-1111]").is_empty());
    assert!(read("## ==a\nb==[^a-1111]").is_empty());
}

#[test]
fn the_first_valid_passage_of_an_identifier_wins() {
    assert_eq!(
        owned(read("==a==[^a-1111] et ==b==[^a-1111]")),
        one("a-1111", "a")
    );
}

#[test]
fn tangled_passages_are_read_from_left_to_right() {
    assert_eq!(
        owned(read("==a ==b==[^a-1111] c==[^a-2222]")),
        one("a-1111", "b")
    );
    assert_eq!(owned(read("==a==b==[^a-1111]")), one("a-1111", "b"));
}

#[test]
fn reading_goes_on_after_the_mark_of_a_passage() {
    assert_eq!(
        owned(read("==a==[^a-1111]== b==[^a-2222]")),
        vec![
            ("a-1111".to_owned(), "a".to_owned()),
            ("a-2222".to_owned(), " b".to_owned())
        ]
    );
}

#[test]
fn inline_code_wholly_in_a_passage_is_read_but_marks_in_code_are_not() {
    assert_eq!(owned(read("==`x`==[^a-1111]")), one("a-1111", "`x`"));
    assert!(read("`==abc==[^a-1111]`").is_empty());
    assert!(read("==a `b==[^a-1111]`").is_empty());
    assert!(read("`==a` b==[^a-1111]").is_empty());
}

#[test]
fn a_passage_in_a_code_block_is_not_read() {
    for content in [
        "```\n==abc==[^a-1111]\n```",
        "~~~\n==abc==[^a-1111]\n~~~",
        "texte\n\n    ==abc==[^a-1111]",
    ] {
        assert!(read(content).is_empty(), "{content:?}");
    }
    assert_eq!(
        owned(read("==a==[^a-1111]\n\n```\nx\n```\n\n==b==[^a-2222]")).len(),
        2
    );
}

#[test]
fn a_passage_in_an_indented_block_of_a_list_is_read() {
    assert_eq!(
        owned(read("- élément\n    suite ==abc==[^a-1111] fin")),
        one("a-1111", "abc")
    );
}

#[test]
fn a_passage_from_a_bullet_into_its_indented_block_is_not_read() {
    assert!(read("- élément ==a\n    b==[^a-1111]").is_empty());
}

#[test]
fn a_passage_from_a_bullet_into_a_line_that_is_not_indented_is_not_read() {
    assert!(read("- a ==b\nc==[^a-1111]").is_empty());
    assert_eq!(
        owned(read("- a ==b\n  c==[^a-1111]")),
        one("a-1111", "b\n  c")
    );
}

#[test]
fn a_passage_from_a_quote_into_a_line_that_lost_its_mark_is_not_read() {
    assert!(read("> a ==b\nc==[^a-1111]").is_empty());
    assert_eq!(
        owned(read("> a ==b\n> c==[^a-1111]")),
        one("a-1111", "b\n> c")
    );
}

#[test]
fn a_passage_in_a_level_two_heading_a_bullet_or_a_quote_is_read() {
    for (content, text) in [
        ("## Titre ==mot==[^a-1111]", "mot"),
        ("- puce ==mot==[^a-1111]", "mot"),
        ("> citation ==mot==[^a-1111]", "mot"),
        ("# T\n\n# Autre ==mot==[^a-1111]", "mot"),
    ] {
        assert_eq!(owned(read(content)), one("a-1111", text), "{content}");
    }
}

#[test]
fn a_passage_in_the_title_line_of_the_note_is_not_read() {
    assert!(read("# Titre ==mot==[^a-1111]").is_empty());
    assert!(read("---\na: 1\n---\n# Titre ==mot==[^a-1111]").is_empty());
}

#[test]
fn a_passage_in_the_header_is_not_read_and_an_unclosed_header_is_content() {
    assert_eq!(
        owned(read(
            "---\ntags: [==a==[^a-1111]]\n---\ntexte ==b==[^a-2222]"
        )),
        one("a-2222", "b")
    );
    assert_eq!(owned(read("---\ntexte ==b==[^a-2222]")), one("a-2222", "b"));
}

#[test]
fn a_passage_in_a_comment_a_link_or_a_table_line_is_not_read() {
    for content in [
        "<!-- ==a==[^a-1111] -->",
        "[[==a==[^a-1111]]]",
        "| ==a==[^a-1111] |",
    ] {
        assert!(read(content).is_empty(), "{content:?}");
    }
}

#[test]
fn a_passage_may_hold_a_whole_link_or_web_address() {
    assert_eq!(
        owned(read("==voir [[Plan]]==[^a-1111]")),
        one("a-1111", "voir [[Plan]]")
    );
    assert_eq!(
        owned(read("==voir https://a.b==[^a-1111]")),
        one("a-1111", "voir https://a.b")
    );
}

#[test]
fn a_unicode_passage_is_read_whole() {
    let passage = "café cafe\u{301} ☕ 日本語 👩‍💻";
    let content = format!("😀 =={passage}==[^a-1111] fin");
    assert_eq!(owned(read(&content)), one("a-1111", passage));
}

/// Ce que `read_annotations` trouve : l'identifiant, le texte du passage et le texte de
/// l'annotation de chacune, puis les identifiants des orphelines.
fn assembled(content: &str) -> (Vec<(String, String, String)>, Vec<String>) {
    let read = read_annotations(content);
    let annotations = read
        .annotations
        .iter()
        .map(|annotation| {
            (
                annotation.id.as_str().to_owned(),
                content[annotation.passage.text.clone()].to_owned(),
                annotation.text.clone(),
            )
        })
        .collect();
    let orphans = read
        .orphans
        .iter()
        .map(|orphan| orphan.id.as_str().to_owned())
        .collect();
    (annotations, orphans)
}

fn annotation(id: &str, passage: &str, text: &str) -> (String, String, String) {
    (id.to_owned(), passage.to_owned(), text.to_owned())
}

fn nothing(content: &str) {
    assert_eq!(assembled(content), (vec![], vec![]), "{content:?}");
}

#[test]
fn a_passage_and_its_definition_make_an_annotation() {
    let content = "Refusé ==le devis==[^a-7k2q] net.\n\n[^a-7k2q]: Vérifier le délai\n";
    let read = read_annotations(content);
    assert_eq!(read.annotations.len(), 1);
    let found = &read.annotations[0];
    assert_eq!(found.id.as_str(), "a-7k2q");
    assert_eq!(&content[found.passage.text.clone()], "le devis");
    assert_eq!(found.text, "Vérifier le délai");
    assert_eq!(
        &content[found.definition.clone()],
        "[^a-7k2q]: Vérifier le délai"
    );
    assert!(read.orphans.is_empty());
}

#[test]
fn the_zone_of_a_definition_is_its_lines_and_the_line_end_before_them() {
    // Chaque définition part avec la fin de ligne d'avant ; la ligne vide qui sépare le groupe du
    // texte est sa séparation, la même pour les deux : elle part quand les deux partent.
    let content = "Un ==a==[^a-1111] et ==b==[^a-2222].\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    let read = read_annotations(content);
    let zones: Vec<&str> = read
        .annotations
        .iter()
        .map(|found| &content[found.definition_zone.clone()])
        .collect();
    assert_eq!(zones, ["\n[^a-1111]: un", "\n[^a-2222]: deux"]);
    let separations: Vec<Option<Range<usize>>> = read
        .annotations
        .iter()
        .map(|found| found.separation.clone())
        .collect();
    assert_eq!(separations, [Some(36..37), Some(36..37)]);
}

#[test]
fn a_group_with_an_orphan_or_a_second_definition_gives_no_separation() {
    for content in [
        "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-9zzz]: orpheline\n",
        "==a==[^a-1111]\n\n[^a-1111]: un\n[^a-1111]: bis\n",
    ] {
        let read = read_annotations(content);
        assert_eq!(read.annotations[0].separation, None, "{content:?}");
    }
    let content = "==a==[^a-1111]\n\n[^a-1111]: un\n";
    assert_eq!(
        read_annotations(content).annotations[0].separation,
        Some(14..15)
    );
}

#[test]
fn the_definitions_are_every_annotation_definition_in_the_order_of_the_text() {
    let content = "==a==[^a-1111]\n\n[^a-9zzz]: o\n[^a-1111]: un\n[^a-1111]: bis\n";
    let read = read_annotations(content);
    let all: Vec<&str> = read
        .definitions()
        .into_iter()
        .map(|lines| &content[lines])
        .collect();
    assert_eq!(all, ["[^a-9zzz]: o", "[^a-1111]: un", "[^a-1111]: bis"]);
}

#[test]
fn a_passage_without_a_definition_is_not_an_annotation() {
    nothing("Texte ==abc==[^a-1111] fin");
}

#[test]
fn the_second_definitions_are_rendered_apart_and_are_neither_annotations_nor_orphans() {
    let content =
        "==a==[^a-1111] x[^a-2222]\n\n[^a-1111]: un\n[^a-1111]: bis\n[^a-2222]: o\n[^a-2222]: o2\n";
    let read = read_annotations(content);
    assert_eq!(read.annotations.len(), 1);
    assert_eq!(read.orphans.len(), 1);
    let seconds: Vec<&str> = read
        .seconds
        .iter()
        .map(|lines| &content[lines.clone()])
        .collect();
    assert_eq!(seconds, ["[^a-1111]: bis", "[^a-2222]: o2"]);
    assert!(read_annotations("Texte\n").seconds.is_empty());
}

#[test]
fn a_definition_without_a_passage_is_an_orphan() {
    let content = "Texte\n\n[^a-9zzz]: reste\n";
    let read = read_annotations(content);
    assert!(read.annotations.is_empty());
    assert_eq!(read.orphans.len(), 1);
    assert_eq!(read.orphans[0].id.as_str(), "a-9zzz");
    assert_eq!(
        &content[read.orphans[0].definition.clone()],
        "[^a-9zzz]: reste"
    );
}

#[test]
fn a_mark_without_highlight_leaves_its_definition_an_orphan() {
    let (annotations, orphans) = assembled("Texte[^a-1111] fin\n\n[^a-1111]: reste");
    assert!(annotations.is_empty());
    assert_eq!(orphans, ["a-1111"]);
    let (annotations, orphans) = assembled("==abc== [^a-1111]\n\n[^a-1111]: reste");
    assert!(annotations.is_empty());
    assert_eq!(orphans, ["a-1111"]);
}

#[test]
fn an_empty_passage_does_not_link_its_definition() {
    let (annotations, orphans) = assembled("Texte ====[^a-1111] fin\n\n[^a-1111]: x");
    assert!(annotations.is_empty());
    assert_eq!(orphans, ["a-1111"]);
}

#[test]
fn a_real_footnote_is_neither_an_annotation_nor_an_orphan() {
    nothing("Texte[^1] et ==abc==[^a]\n\n[^1]: source\n[^a]: autre");
    nothing("==abc==[^abcd]\n\n[^abcd]: x");
    let (annotations, orphans) =
        assembled("T[^1] ==a==[^a-1111]\n\n[^1]: source\n[^a-1111]: texte");
    assert_eq!(annotations, [annotation("a-1111", "a", "texte")]);
    assert!(orphans.is_empty());
}

#[test]
fn a_malformed_identifier_makes_no_annotation() {
    for mark in ["a-12", "a-12345", "a-AB12", "b-1111"] {
        nothing(&format!("==abc==[^{mark}]\n\n[^{mark}]: x"));
    }
}

#[test]
fn the_annotations_follow_the_order_of_the_passages() {
    let content = "==a==[^a-2222] puis ==b==[^a-1111]\n\n[^a-1111]: un\n[^a-2222]: deux";
    assert_eq!(
        assembled(content).0,
        [
            annotation("a-2222", "a", "deux"),
            annotation("a-1111", "b", "un")
        ]
    );
}

#[test]
fn orphans_follow_the_order_of_the_definitions() {
    let content = "[^a-2222]: deux\n\n==a==[^a-3333]\n\n[^a-3333]: trois\n[^a-1111]: un";
    let (annotations, orphans) = assembled(content);
    assert_eq!(annotations, [annotation("a-3333", "a", "trois")]);
    assert_eq!(orphans, ["a-2222", "a-1111"]);
}

#[test]
fn the_first_definition_of_an_identifier_is_the_one_read() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: premier\n[^a-1111]: second";
    assert_eq!(assembled(content).0, [annotation("a-1111", "a", "premier")]);
    assert!(assembled(content).1.is_empty());
    let read = read_annotations(content);
    assert_eq!(
        &content[read.annotations[0].definition.clone()],
        "[^a-1111]: premier"
    );
}

#[test]
fn the_first_passage_of_an_identifier_is_the_annotation() {
    let content = "==a==[^a-1111] et ==b==[^a-1111]\n\n[^a-1111]: x";
    assert_eq!(assembled(content).0, [annotation("a-1111", "a", "x")]);
}

#[test]
fn tangled_passages_give_one_annotation_and_one_orphan() {
    let content = "==a ==b==[^a-1111] c==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux";
    let (annotations, orphans) = assembled(content);
    assert_eq!(annotations, [annotation("a-1111", "b", "un")]);
    assert_eq!(orphans, ["a-2222"]);
}

#[test]
fn passages_side_by_side_give_two_annotations() {
    let content = "==a==[^a-1111]==b==[^a-2222]\n\n[^a-1111]: un\n[^a-2222]: deux\n";
    assert_eq!(
        assembled(content).0,
        [
            annotation("a-1111", "a", "un"),
            annotation("a-2222", "b", "deux")
        ]
    );
}

#[test]
fn an_empty_definition_written_by_hand_is_an_empty_annotation() {
    assert_eq!(
        assembled("==a==[^a-1111]\n\n[^a-1111]:").0,
        [annotation("a-1111", "a", "")]
    );
}

#[test]
fn indented_lines_make_one_text_of_several_lines_and_their_range_goes_with_the_definition() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: début\n    suite\n\nfin";
    let read = read_annotations(content);
    assert_eq!(read.annotations[0].text, "début\nsuite");
    assert_eq!(
        &content[read.annotations[0].definition.clone()],
        "[^a-1111]: début\n    suite"
    );
}

#[test]
fn a_definition_in_the_middle_of_the_note_is_linked() {
    let content = "[^a-1111]: milieu\n\nTexte ==a==[^a-1111]\n\nfin";
    assert_eq!(assembled(content).0, [annotation("a-1111", "a", "milieu")]);
}

#[test]
fn a_definition_in_code_a_quote_or_the_header_makes_no_annotation() {
    for definition in [
        "```\n[^a-1111]: x\n```",
        "> [^a-1111]: x",
        "  [^a-1111]: x",
        "<!--\n[^a-1111]: x\n-->",
    ] {
        nothing(&format!("==a==[^a-1111]\n\n{definition}\n"));
    }
    let content = "---\n[^a-1111]: x\n---\n==a==[^a-1111]";
    nothing(content);
}

#[test]
fn a_passage_in_the_header_the_title_or_code_makes_no_annotation() {
    for content in [
        "---\ntags: ==a==[^a-1111]\n---\n\n[^a-1111]: x",
        "# Titre ==a==[^a-1111]\n\n[^a-1111]: x",
        "```\n==a==[^a-1111]\n```\n\n[^a-1111]: x",
    ] {
        let (annotations, orphans) = assembled(content);
        assert!(annotations.is_empty(), "{content:?}");
        assert_eq!(orphans, ["a-1111"], "{content:?}");
    }
}

#[test]
fn the_text_of_a_definition_is_never_read_as_a_passage() {
    let content = "==a==[^a-1111]\n\n[^a-1111]: voir ==x==[^a-2222]\n\n[^a-2222]: y";
    let (annotations, orphans) = assembled(content);
    assert_eq!(
        annotations,
        [annotation("a-1111", "a", "voir ==x==[^a-2222]")]
    );
    assert_eq!(orphans, ["a-2222"]);
    let lone = "==a==[^a-1111]\n[^a-1111]: a == b ==\n\n==c==[^a-2222]\n[^a-2222]: z";
    assert_eq!(
        assembled(lone).0,
        [
            annotation("a-1111", "a", "a == b =="),
            annotation("a-2222", "c", "z")
        ]
    );
}

#[test]
fn crlf_never_leaks_into_a_passage_or_a_text() {
    let content = "Texte ==le devis==[^a-1111] fin\r\n\r\n[^a-1111]: Vérifier\r\n    le prix\r\n";
    let read = read_annotations(content);
    assert_eq!(read.annotations[0].text, "Vérifier\nle prix");
    assert_eq!(
        &content[read.annotations[0].passage.text.clone()],
        "le devis"
    );
    assert_eq!(
        &content[read.annotations[0].definition.clone()],
        "[^a-1111]: Vérifier\r\n    le prix"
    );
    assert!(!read.annotations[0].text.contains('\r'));
}

#[test]
fn a_last_line_without_a_line_end_is_read() {
    assert_eq!(
        assembled("==a==[^a-1111]\n\n[^a-1111]: texte").0,
        [annotation("a-1111", "a", "texte")]
    );
}

#[test]
fn unicode_passages_and_texts_are_read_whole() {
    let passage = "café cafe\u{301} ☕ 日本語 👩‍💻";
    let text = "à vérifier ☕ 日本語 👩‍💻";
    let content = format!("😀 =={passage}==[^a-1111] fin\n\n[^a-1111]: {text}\n");
    assert_eq!(assembled(&content).0, [annotation("a-1111", passage, text)]);
}

#[test]
fn a_very_long_annotation_is_read_whole() {
    for length in [500, 5000] {
        let text = "é".repeat(length);
        let content = format!("==a==[^a-1111]\n\n[^a-1111]: {text}\n");
        assert_eq!(assembled(&content).0, [annotation("a-1111", "a", &text)]);
    }
}

#[test]
fn a_hundred_annotations_are_read_in_order_with_distinct_identifiers() {
    let ids: Vec<String> = (0..100).map(|n| format!("a-{n:04}")).collect();
    let body: String = ids
        .iter()
        .map(|id| format!("==p{id}==[^{id}]\n\n"))
        .collect();
    let definitions: String = ids
        .iter()
        .rev()
        .map(|id| format!("[^{id}]: t{id}\n"))
        .collect();
    let (annotations, orphans) = assembled(&format!("{body}{definitions}"));
    assert!(orphans.is_empty());
    assert_eq!(annotations.len(), 100);
    for (n, found) in annotations.iter().enumerate() {
        assert_eq!(
            found,
            &annotation(&ids[n], &format!("p{}", ids[n]), &format!("t{}", ids[n]))
        );
    }
}

#[test]
fn a_note_without_annotation_reads_nothing() {
    nothing("");
    nothing("# Titre\n\nTexte sans rien.\n");
}
