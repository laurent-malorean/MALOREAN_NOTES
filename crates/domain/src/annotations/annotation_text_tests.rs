use super::*;

fn written(text: &str) -> String {
    AnnotationText::new(text).map_or_else(
        |refused| format!("{refused:?}"),
        |text| text.as_str().to_owned(),
    )
}

#[test]
fn a_text_is_kept_as_it_is() {
    assert_eq!(
        written("Vérifier [[Autre]], **gras** #étiquette"),
        "Vérifier [[Autre]], **gras** #étiquette"
    );
}

#[test]
fn spaces_at_the_edges_are_dropped() {
    assert_eq!(written("  Vérifier  "), "Vérifier");
    assert_eq!(written("\tVérifier\n"), "Vérifier");
    assert_eq!(written("a  b"), "a  b");
}

#[test]
fn each_line_break_becomes_one_space() {
    assert_eq!(written("ligne 1\nligne 2"), "ligne 1 ligne 2");
    assert_eq!(written("ligne 1\r\nligne 2"), "ligne 1 ligne 2");
    assert_eq!(written("ligne 1\rligne 2"), "ligne 1 ligne 2");
    assert_eq!(written("a\n\nb"), "a  b");
}

#[test]
fn an_empty_text_is_refused() {
    for text in ["", "   ", "\n", " \r\n\t "] {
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
        assert_eq!(written(text), text.replace('\n', " "), "{text:?}");
    }
}

#[test]
fn an_empty_text_is_refused_as_empty_before_anything_else() {
    assert_eq!(
        AnnotationText::new(" \n "),
        Err(RefusedAnnotation::EmptyText)
    );
}
