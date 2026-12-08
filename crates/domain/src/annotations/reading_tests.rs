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
