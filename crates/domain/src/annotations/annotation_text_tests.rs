use super::*;

fn kept(text: &str) -> String {
    AnnotationText::new(text).map_or_else(
        |refused| format!("{refused:?}"),
        |text| text.as_str().to_owned(),
    )
}

fn written(text: &str) -> String {
    AnnotationText::new(text).map_or_else(|refused| format!("{refused:?}"), |text| text.written())
}

#[test]
fn a_text_is_kept_as_it_is() {
    assert_eq!(
        kept("Vérifier [[Autre]], **gras** #étiquette"),
        "Vérifier [[Autre]], **gras** #étiquette"
    );
}

#[test]
fn spaces_at_the_edges_are_dropped() {
    assert_eq!(kept("  Vérifier  "), "Vérifier");
    assert_eq!(kept("\tVérifier\n"), "Vérifier");
    assert_eq!(kept("a  b"), "a  b");
}

#[test]
fn line_breaks_are_kept_as_lf() {
    assert_eq!(kept("ligne 1\nligne 2"), "ligne 1\nligne 2");
    assert_eq!(kept("ligne 1\r\nligne 2"), "ligne 1\nligne 2");
    assert_eq!(kept("ligne 1\rligne 2"), "ligne 1\nligne 2");
    assert_eq!(kept("a\r\n\r\nb"), "a\n\nb");
}

#[test]
fn a_blank_line_in_the_middle_is_kept_and_blank_edges_are_dropped() {
    assert_eq!(kept("a\n\nb"), "a\n\nb");
    assert_eq!(kept("a\n   \n\nb"), "a\n\n\nb");
    assert_eq!(kept("\n\n  a\nb\n\n \n"), "a\nb");
}

#[test]
fn spaces_at_the_end_of_each_line_are_dropped_and_indentation_is_kept() {
    assert_eq!(kept("a  \n  b\t\n\tc "), "a\n  b\n\tc");
}

#[test]
fn the_text_is_written_with_indented_continuation_lines() {
    assert_eq!(written("un"), "un");
    assert_eq!(written("un\ndeux"), "un\n    deux");
    assert_eq!(written("un\n\ntrois"), "un\n\n    trois");
    assert_eq!(written("un\n  deux"), "un\n      deux");
    assert_eq!(FOLLOW_INDENT, "    ");
}

#[test]
fn lines_that_look_like_markdown_are_written_indented() {
    assert_eq!(
        written("a\n[^a-2222]: autre\n# Titre\n- puce\n---\n| t |"),
        "a\n    [^a-2222]: autre\n    # Titre\n    - puce\n    ---\n    | t |"
    );
}

#[test]
fn an_empty_text_is_refused() {
    for text in ["", "   ", "\n", " \r\n\t ", "\n\n  \n"] {
        assert_eq!(
            AnnotationText::new(text),
            Err(RefusedAnnotation::EmptyText),
            "{text:?}"
        );
    }
}

#[test]
fn a_text_that_opens_an_html_comment_is_refused() {
    for text in [
        "<!--",
        "a <!-- b",
        "<!-- b -->",
        "fin <!--",
        "<!--<!--",
        "x\n<!--\ny",
    ] {
        assert_eq!(
            AnnotationText::new(text),
            Err(RefusedAnnotation::CommentOpening),
            "{text:?}"
        );
    }
}

#[test]
fn what_looks_like_a_comment_without_opening_one_is_kept() {
    for text in [
        "<!-", "<! --", "<!- -", "!-- >", "a --> b", "<!-\n-", "<!\n--", "<-- !",
    ] {
        assert_eq!(kept(text), text, "{text:?}");
    }
}

#[test]
fn a_line_after_the_first_that_opens_code_is_refused() {
    for text in ["a\n```", "a\n  ~~~rust", "a\nb\n```\nc", "a\n\n\t```"] {
        assert_eq!(
            AnnotationText::new(text),
            Err(RefusedAnnotation::CodeFence),
            "{text:?}"
        );
    }
}

#[test]
fn code_marks_that_open_no_code_are_kept() {
    for text in [
        "```code```",
        "~~~",
        "a ```b",
        "a\nb ```",
        "a\n``b",
        "a\n~~b",
    ] {
        assert_eq!(kept(text), text, "{text:?}");
    }
}

#[test]
fn an_empty_text_is_refused_as_empty_before_anything_else() {
    assert_eq!(
        AnnotationText::new(" \n "),
        Err(RefusedAnnotation::EmptyText)
    );
}

#[test]
fn a_comment_is_refused_before_a_fence() {
    assert_eq!(
        AnnotationText::new("a <!--\n```"),
        Err(RefusedAnnotation::CommentOpening)
    );
}

#[test]
fn a_very_long_text_is_kept_whole() {
    let long = "é".repeat(5_000);
    assert_eq!(kept(&format!("{long}\n{long}")), format!("{long}\n{long}"));
}
