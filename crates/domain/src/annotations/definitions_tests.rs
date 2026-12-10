use super::*;

/// L'identifiant, le texte et le texte écrit de chaque définition lue dans `content`.
fn read(content: &str) -> Vec<(String, String, &str)> {
    read_definitions(content, &PassageBlocks::of(content))
        .read
        .into_iter()
        .map(|definition| {
            (
                definition.id.as_str().to_owned(),
                definition.text,
                &content[definition.lines],
            )
        })
        .collect()
}

fn texts(content: &str) -> Vec<String> {
    read(content).into_iter().map(|(_, text, _)| text).collect()
}

fn none(content: &str) {
    assert!(read(content).is_empty(), "{content:?}");
}

#[test]
fn a_definition_gives_its_identifier_its_text_and_its_line() {
    let content = "Texte\n\n[^a-1111]: Vérifier le délai\n\nfin";
    let found = read(content);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].0, "a-1111");
    assert_eq!(found[0].1, "Vérifier le délai");
    assert_eq!(found[0].2, "[^a-1111]: Vérifier le délai");
}

#[test]
fn the_range_of_a_definition_is_exact_in_bytes() {
    let content = "é\n[^a-1111]: texte\nx";
    let found = read_definitions(content, &PassageBlocks::of(content)).read;
    assert_eq!(found[0].lines, 3..19);
}

#[test]
fn a_definition_is_read_anywhere_in_the_note() {
    let content = "[^a-1111]: premier\n\nTexte\n\n[^a-2222]: milieu\n\nfin\n[^a-3333]: dernier";
    assert_eq!(texts(content), ["premier", "milieu", "dernier"]);
    let touching = "Texte\n[^a-1111]: collée au paragraphe";
    assert_eq!(texts(touching), ["collée au paragraphe"]);
}

#[test]
fn spaces_around_the_text_are_dropped_and_the_space_after_the_colon_is_optional() {
    assert_eq!(texts("[^a-1111]:   texte  \n"), ["texte"]);
    assert_eq!(texts("[^a-1111]:\ttexte"), ["texte"]);
    assert_eq!(texts("[^a-1111]:texte"), ["texte"]);
}

#[test]
fn a_definition_must_start_in_the_first_column() {
    for content in [
        " [^a-1111]: x",
        "\t[^a-1111]: x",
        "    [^a-1111]: x",
        "> [^a-1111]: x",
        ">[^a-1111]: x",
        "- [^a-1111]: x",
        "texte [^a-1111]: x",
    ] {
        none(content);
    }
}

#[test]
fn a_malformed_identifier_or_marker_is_not_a_definition() {
    for content in [
        "[^a-12]: x",
        "[^a-12345]: x",
        "[^a-AB12]: x",
        "[^b-1111]: x",
        "[^1]: source",
        "[^a]: x",
        "[^abcd]: x",
        "[^]: x",
        "[^a-1111] : x",
        "[^a-1111] x",
        "[^a-1111]",
        "[^a-1111",
        "[a-1111]: x",
        "^a-1111]: x",
    ] {
        none(content);
    }
}

#[test]
fn a_real_footnote_next_to_a_definition_is_left_alone() {
    let content = "Texte[^1]\n\n[^1]: source\n[^a-1111]: texte";
    assert_eq!(read(content).len(), 1);
    assert_eq!(texts(content), ["texte"]);
}

#[test]
fn a_definition_in_code_a_comment_or_the_header_is_not_read() {
    none("```\n[^a-1111]: x\n```");
    none("~~~\n[^a-1111]: x\n~~~");
    none("```\n[^a-1111]: x");
    none("<!--\n[^a-1111]: x\n-->");
    none("<!--\n[^a-1111]: x");
    none("---\n[^a-1111]: x\n---\nfin");
}

#[test]
fn a_definition_after_code_a_comment_or_the_header_is_read() {
    assert_eq!(texts("```\ncode\n```\n[^a-1111]: x"), ["x"]);
    assert_eq!(texts("<!-- c -->\n[^a-1111]: x"), ["x"]);
    assert_eq!(texts("---\ntype: note\n---\n[^a-1111]: x"), ["x"]);
}

#[test]
fn a_definition_before_code_or_a_comment_is_read() {
    assert_eq!(texts("x\n[^a-1111]: t\n\n```\ncode\n```"), ["t"]);
    assert_eq!(texts("x\n[^a-1111]: t\n\n<!-- c -->"), ["t"]);
    assert_eq!(texts("x\n[^a-1111]: t <!-- c -->"), ["t <!-- c -->"]);
}

#[test]
fn an_unclosed_header_makes_the_whole_file_content() {
    assert_eq!(texts("---\ntype: note\n[^a-1111]: x"), ["x"]);
}

#[test]
fn indented_lines_that_follow_are_part_of_the_definition() {
    let content = "[^a-1111]: début\n    suite\n  fin\nautre";
    let found = read(content);
    assert_eq!(found[0].1, "début\nsuite\nfin");
    assert_eq!(found[0].2, "[^a-1111]: début\n    suite\n  fin");
    assert_eq!(texts("[^a-1111]: a\n\tb"), ["a\nb"]);
    assert_eq!(texts("[^a-1111]: a\n b\n"), ["a\nb"]);
}

#[test]
fn continuation_lines_lose_their_indentation_and_their_end_spaces() {
    assert_eq!(texts("[^a-1111]:  a  \n     b   \n   c"), ["a\n b\nc"]);
    assert_eq!(
        texts("[^a-1111]: a\n      b\n\t  c\n \td"),
        ["a\n  b\n  c\nd"]
    );
}

#[test]
fn blank_lines_followed_by_a_line_indented_by_four_belong_to_the_definition() {
    let content = "[^a-1111]: a\n\n    b\n\n\n    c\nautre";
    let found = read(content);
    assert_eq!(found[0].1, "a\n\nb\n\n\nc");
    assert_eq!(found[0].2, "[^a-1111]: a\n\n    b\n\n\n    c");
    assert_eq!(texts("[^a-1111]: a\n   \n    b"), ["a\n\nb"]);
    assert_eq!(texts("[^a-1111]: a\n\n\tb"), ["a\n\nb"]);
}

#[test]
fn blank_lines_that_end_the_definition_are_not_part_of_it() {
    let found = read("[^a-1111]: a\n\n   b");
    assert_eq!(found[0].1, "a");
    assert_eq!(found[0].2, "[^a-1111]: a");
    assert_eq!(read("[^a-1111]: a\n\n")[0].2, "[^a-1111]: a");
    assert_eq!(read("[^a-1111]: a\n    b\n\nc")[0].2, "[^a-1111]: a\n    b");
}

#[test]
fn an_unindented_line_ends_the_definition() {
    assert_eq!(texts("[^a-1111]: a\nb"), ["a"]);
    assert_eq!(texts("[^a-1111]: a\n> b"), ["a"]);
    assert_eq!(texts("[^a-1111]: a\n\nb"), ["a"]);
}

#[test]
fn a_line_that_looks_like_a_definition_or_a_heading_belongs_to_the_definition_when_indented() {
    let content = "[^a-1111]: a\n    [^a-2222]: b\n    # Titre\n[^a-3333]: c";
    let found = read(content);
    assert_eq!(found.len(), 2);
    assert_eq!(found[0].1, "a\n[^a-2222]: b\n# Titre");
    assert_eq!(found[1].1, "c");
}

#[test]
fn a_fence_ends_the_definition() {
    let content = "[^a-1111]: a\n    ```\n    code\n    ```";
    assert_eq!(texts(content), ["a"]);
}

#[test]
fn an_empty_definition_is_read_with_an_empty_text() {
    let found = read("[^a-1111]:\nsuite non indentée");
    assert_eq!(found[0].1, "");
    assert_eq!(found[0].2, "[^a-1111]:");
    assert_eq!(texts("[^a-1111]:   "), [""]);
    assert_eq!(texts("[^a-1111]:\n    suite"), ["suite"]);
}

#[test]
fn two_definitions_in_a_row_are_both_read() {
    let content = "[^a-1111]: un\n[^a-2222]: deux\n    suite";
    assert_eq!(texts(content), ["un", "deux\nsuite"]);
}

#[test]
fn only_the_first_definition_of_an_identifier_is_read() {
    let content = "[^a-1111]: premier\n[^a-1111]: second\n\n[^a-1111]: troisième";
    let found = read(content);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].1, "premier");
}

#[test]
fn the_following_definitions_of_an_identifier_are_listed_apart_with_their_continuation_lines() {
    let content = "[^a-1111]: premier\n[^a-1111]: second\n    suite\n\n[^a-1111]: troisième\n[^a-2222]: autre\n";
    let found = read_definitions(content, &PassageBlocks::of(content));
    assert_eq!(found.read.len(), 2);
    let seconds: Vec<&str> = found
        .seconds
        .iter()
        .map(|lines| &content[lines.clone()])
        .collect();
    assert_eq!(
        seconds,
        ["[^a-1111]: second\n    suite", "[^a-1111]: troisième"]
    );
    let alone = read_definitions("[^a-1111]: un\n[^a-2222]: deux\n", &PassageBlocks::of("x"));
    assert!(alone.seconds.is_empty());
}

#[test]
fn a_definition_in_code_is_neither_read_nor_a_second_one() {
    let content = "[^a-1111]: un\n\n```\n[^a-1111]: code\n```\n";
    assert!(
        read_definitions(content, &PassageBlocks::of(content))
            .seconds
            .is_empty()
    );
}

#[test]
fn line_ends_never_leak_into_the_text_or_the_range() {
    let content = "a\r\n[^a-1111]: début\r\n    suite\r\nb\r\n";
    let found = read(content);
    assert_eq!(found[0].1, "début\nsuite");
    assert_eq!(found[0].2, "[^a-1111]: début\r\n    suite");
    assert!(!found[0].1.contains('\r'));
    assert_eq!(texts("[^a-1111]: texte\r\n"), ["texte"]);
    assert_eq!(texts("[^a-1111]:\r\n"), [""]);
}

#[test]
fn the_last_line_needs_no_line_end() {
    let content = "texte\n[^a-1111]: dernier";
    let found = read(content);
    assert_eq!(found[0].1, "dernier");
    assert_eq!(found[0].2, "[^a-1111]: dernier");
}

#[test]
fn unicode_is_read_whole() {
    let content = "👩‍💻 é\n[^a-1111]: café ☕ 日本語 👩‍💻\n    e\u{301}tude ☃";
    let found = read(content);
    assert_eq!(found[0].1, "café ☕ 日本語 👩‍💻\ne\u{301}tude ☃");
    assert!(found[0].2.ends_with("☃"));
}

#[test]
fn markdown_characters_in_the_text_are_kept_as_written() {
    let text = "voir [[Autre note]], **gras**, #étiquette | a [b] https://a.b/c";
    assert_eq!(texts(&format!("[^a-1111]: {text}")), [text]);
}

#[test]
fn a_very_long_text_is_read_whole() {
    let text = "mot ".repeat(1250);
    let content = format!("[^a-1111]: {text}\n");
    assert_eq!(texts(&content), [text.trim()]);
    assert_eq!(read(&content)[0].1.chars().count(), 4999);
}

#[test]
fn a_definition_is_not_read_in_a_table_or_the_title() {
    none("| [^a-1111]: x |");
    none("# [^a-1111]: x");
}

#[test]
fn a_link_a_web_address_or_a_comment_right_after_the_colon_does_not_hide_the_definition() {
    assert_eq!(texts("[^a-1111]:[[Autre]] fin"), ["[[Autre]] fin"]);
    assert_eq!(texts("[^a-1111]:https://a.b/c fin"), ["https://a.b/c fin"]);
    assert_eq!(texts("[^a-1111]:<!-- c --> fin"), ["<!-- c --> fin"]);
}
