use super::*;

/// Le texte de chaque bloc d'un passage de `content`, dans l'ordre.
fn blocks(content: &str) -> Vec<&str> {
    PassageBlocks::of(content)
        .blocks
        .iter()
        .map(|block| &content[block.clone()])
        .collect()
}

/// Le texte de chaque zone non lue de `content`, dans l'ordre du texte.
fn unread(content: &str) -> Vec<&str> {
    let mut zones = PassageBlocks::of(content).unread;
    zones.sort_by_key(|zone| (zone.span.start, zone.span.end));
    zones
        .iter()
        .map(|zone| &content[zone.span.clone()])
        .collect()
}

const NONE: [&str; 0] = [];

#[test]
fn a_paragraph_keeps_its_single_line_breaks_and_a_blank_line_ends_it() {
    assert_eq!(blocks("a\nb\n\nc"), ["a\nb", "c"]);
    assert_eq!(blocks("a\n  \t\nb"), ["a", "b"]);
    assert_eq!(blocks("a\r\nb\r\n\r\nc\r\n"), ["a\r\nb", "c"]);
    assert_eq!(blocks(""), NONE);
}

#[test]
fn a_heading_is_a_block_of_its_own_line() {
    assert_eq!(blocks("## T\ntexte\n### U"), ["## T", "texte", "### U"]);
    assert_eq!(blocks("texte\n##\nsuite"), ["texte", "##", "suite"]);
    assert_eq!(blocks("#tag\nsuite"), ["#tag\nsuite"]);
    assert_eq!(blocks("####### sept\nsuite"), ["####### sept\nsuite"]);
}

#[test]
fn each_list_item_is_a_block_with_its_indented_lines() {
    assert_eq!(
        blocks("- a\n  suite\n- b\n* c\n+ d\n1. e\n2) f"),
        ["- a\n  suite", "- b", "* c", "+ d", "1. e", "2) f"]
    );
    assert_eq!(blocks("1. a\n   b"), ["1. a\n   b"]);
    assert_eq!(blocks("texte\n- a"), ["texte", "- a"]);
    assert_eq!(blocks("- a\n  - b"), ["- a", "  - b"]);
    assert_eq!(blocks("-a\nb"), ["-a\nb"]);
}

#[test]
fn a_quote_paragraph_is_its_lines_that_all_carry_the_mark() {
    assert_eq!(blocks("> a\n> b\n>\n> c"), ["> a\n> b", "> c"]);
    assert_eq!(blocks("texte\n> a"), ["texte", "> a"]);
    assert_eq!(blocks("> a\n\n> b"), ["> a", "> b"]);
    assert_eq!(blocks("  > a\n>b"), ["  > a\n>b"]);
}

#[test]
fn each_table_line_is_a_block_and_is_unread() {
    let table = "texte\n| a |\n|---|\n| 1 |";
    assert_eq!(blocks(table), ["texte", "| a |", "|---|", "| 1 |"]);
    assert_eq!(unread(table), ["| a |", "|---|", "| 1 |"]);
}

#[test]
fn a_rule_ends_a_block_and_is_none() {
    assert_eq!(blocks("a\n---\nb\n- - -\n***"), ["a", "b"]);
}

#[test]
fn a_fenced_code_block_is_one_block_and_is_unread() {
    let fenced = "a\n```rust\nx\n\ny\n```\nb";
    assert_eq!(blocks(fenced), ["a", "```rust\nx\n\ny\n```", "b"]);
    assert_eq!(unread(fenced), ["```rust\nx\n\ny\n```"]);
    assert_eq!(unread("  ~~~\n# x\n  ~~~\nb"), ["  ~~~\n# x\n  ~~~"]);
    assert_eq!(blocks("a\n```\nx\n"), ["a", "```\nx\n"]);
    assert_eq!(unread("a\n```\nx\n"), ["```\nx\n"]);
}

#[test]
fn an_indented_code_block_is_unread_after_a_blank_line_or_at_the_start() {
    let indented = "a\n\n    code\n    suite\n\n    autre";
    assert_eq!(blocks(indented), ["a", "    code\n    suite", "    autre"]);
    assert_eq!(unread(indented), ["    code\n    suite", "    autre"]);
    assert_eq!(unread("    code"), ["    code"]);
    assert_eq!(unread("\tcode"), ["\tcode"]);
    assert_eq!(unread("  \tcode"), ["  \tcode"]);
    assert_eq!(unread("   texte"), NONE);
}

#[test]
fn an_indented_code_block_is_unread_after_a_heading_or_a_quote() {
    assert_eq!(blocks("## T\n    code"), ["## T", "    code"]);
    assert_eq!(unread("## T\n    code"), ["    code"]);
    assert_eq!(blocks("> a\n    code"), ["> a", "    code"]);
    assert_eq!(unread("> a\n    code"), ["    code"]);
}

#[test]
fn an_indented_line_continues_a_paragraph() {
    assert_eq!(blocks("a\n    b"), ["a\n    b"]);
    assert_eq!(unread("a\n    b"), NONE);
}

#[test]
fn a_bullet_line_that_is_not_indented_starts_another_block() {
    assert_eq!(blocks("- a ==b\nc==[^a-1111]"), ["- a ==b", "c==[^a-1111]"]);
}

#[test]
fn a_quote_line_that_lost_its_mark_starts_another_block() {
    assert_eq!(blocks("> a ==b\nc==[^a-1111]"), ["> a ==b", "c==[^a-1111]"]);
}

#[test]
fn an_indented_block_in_a_list_is_another_block_and_not_code() {
    assert_eq!(blocks("- élément\n    suite"), ["- élément", "    suite"]);
    assert_eq!(unread("- élément\n    suite"), NONE);
    assert_eq!(blocks("- a\n\n    b\n    c"), ["- a", "    b\n    c"]);
    assert_eq!(unread("- a\n\n    b\n    c"), NONE);
    assert_eq!(blocks("- a\n\n  b\n    c"), ["- a", "  b", "    c"]);
    assert_eq!(unread("- a\n\n  b\n    c"), NONE);
    assert_eq!(blocks("- a\n    - b"), ["- a", "    - b"]);
}

#[test]
fn a_line_that_is_not_in_the_list_ends_the_list() {
    for ender in ["b", "## T", "> q", "---", "| t |", "```\n```"] {
        let note = format!("- a\n{ender}\n\n    code");
        assert_eq!(unread(&note).last(), Some(&"    code"), "{ender}");
    }
    assert_eq!(unread("- a\n\n  b\n\n    c"), NONE);
}

#[test]
fn the_header_and_the_title_line_are_unread() {
    let note = "---\ntags: [a]\n---\n# T\n\n# Autre\ntexte";
    assert_eq!(unread(note), ["---\ntags: [a]\n---\n", "# T"]);
    assert_eq!(blocks(note), ["# T", "# Autre", "texte"]);
    assert_eq!(unread("---\ntexte"), NONE);
    assert_eq!(blocks("---\ntexte"), ["texte"]);
}

#[test]
fn inline_code_is_unread_within_its_block() {
    assert_eq!(unread("a `x` b ``y ` z`` c `seul"), ["`x`", "``y ` z``"]);
    assert_eq!(unread("a `x\ny` b"), ["`x\ny`"]);
    assert_eq!(unread("a `x\n\ny` b"), NONE);
    assert_eq!(unread("é `` ` `` `"), ["`` ` ``"]);
    assert_eq!(unread("```\n`a`\n```"), ["```\n`a`\n```"]);
    assert_eq!(unread("| `a` |"), ["| `a` |"]);
    assert_eq!(unread("## `a`\n- `b`\n> `c`"), ["`a`", "`b`", "`c`"]);
}

#[test]
fn comments_links_and_web_addresses_are_unread_after_the_header() {
    let note = "---\na: 1\n---\nb <!--c--> [[Plan]] https://a.b fin";
    assert_eq!(
        unread(note),
        ["---\na: 1\n---\n", "<!--c-->", "[[Plan]]", "https://a.b"]
    );
}

#[test]
fn a_position_belongs_to_the_block_that_holds_its_character() {
    let found = PassageBlocks::of("ab\n\ncd");
    assert_eq!(found.block_of(0), Some(0..2));
    assert_eq!(found.block_of(1), Some(0..2));
    assert_eq!(found.block_of(2), None);
    assert_eq!(found.block_of(3), None);
    assert_eq!(found.block_of(4), Some(4..6));
    assert_eq!(found.block_of(6), None);
}

#[test]
fn a_range_is_unread_when_it_meets_a_zone() {
    let found = PassageBlocks::of("a `x` b");
    assert!(!found.is_unread(1..2));
    assert!(found.is_unread(1..3));
    assert!(found.is_unread(4..5));
    assert!(!found.is_unread(5..6));
    assert!(found.is_unread(2..5));
}

#[test]
fn more_unread_zones_can_be_added() {
    let content = "abc def ghi";
    let blocks = PassageBlocks::of(content);
    assert!(!blocks.is_unread(4..7));
    let blocks = blocks.with_definitions(std::iter::once(4..7));
    assert!(blocks.is_unread(4..7));
    assert!(blocks.is_unread(6..9));
    assert!(!blocks.is_unread(0..4));
    assert!(!blocks.is_unread(7..11));
}

#[test]
fn a_position_is_unread_from_the_start_of_a_zone_to_before_its_end() {
    let found = PassageBlocks::of("a `x` b");
    assert!(!found.is_unread_at(1));
    assert!(found.is_unread_at(2));
    assert!(found.is_unread_at(4));
    assert!(!found.is_unread_at(5));
}

#[test]
fn each_unread_zone_says_what_it_is() {
    let content = "---\na: 1\n---\n# T\n\n```\nc\n```\n\n| x |\n\na `y` <!-- z --> [[L]] https://e.fr\n\n    code";
    let mut zones = PassageBlocks::of(content).unread;
    zones.sort_by_key(|zone| zone.span.start);
    let found: Vec<(&str, UnreadKind)> = zones
        .iter()
        .map(|zone| (&content[zone.span.clone()], zone.kind))
        .collect();
    assert_eq!(
        found,
        [
            ("---\na: 1\n---\n", UnreadKind::Header),
            ("# T", UnreadKind::Title),
            ("```\nc\n```", UnreadKind::CodeBlock),
            ("| x |", UnreadKind::Table),
            ("`y`", UnreadKind::InlineCode),
            ("<!-- z -->", UnreadKind::Comment),
            ("[[L]]", UnreadKind::NoteLink),
            ("https://e.fr", UnreadKind::WebAddress),
            ("    code", UnreadKind::CodeBlock),
        ]
    );
    let blocks = PassageBlocks::of("abc").with_definitions(std::iter::once(0..2));
    let kinds: Vec<UnreadKind> = blocks.zones_meeting(1..2).map(|zone| zone.kind).collect();
    assert_eq!(kinds, [UnreadKind::Definition]);
    assert_eq!(blocks.zones_meeting(2..3).count(), 0);
}
