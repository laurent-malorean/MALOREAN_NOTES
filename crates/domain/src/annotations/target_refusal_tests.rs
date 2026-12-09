//! Les refus de balisage et d'emplacement de la cible d'une sélection.

use super::*;

/// La cible de la sélection du premier `part` de `content`.
fn target_of(content: &str, part: &str) -> Result<AnnotationTarget, RefusedAnnotation> {
    let at = content.find(part).expect("la partie est dans le texte");
    annotation_target(content, ContentType::Note, at..at + part.len())
}

fn allowed(content: &str, part: &str) {
    assert!(
        matches!(target_of(content, part), Ok(AnnotationTarget::New(_))),
        "{part:?} dans {content:?} : {:?}",
        target_of(content, part)
    );
}

fn refused(content: &str, part: &str, refusal: RefusedAnnotation) {
    assert_eq!(
        target_of(content, part),
        Err(refusal),
        "{part:?} dans {content:?}"
    );
}

#[test]
fn a_selection_that_holds_highlight_marks_is_refused() {
    refused("a ==b c", "a ==b", RefusedAnnotation::Marks);
    refused("a b== c", "b==", RefusedAnnotation::Marks);
    refused("Texte ==abc== fin", "==abc==", RefusedAnnotation::Marks);
    allowed("a = b", "a = b");
    allowed("a =b= c", "=b");
}

#[test]
fn a_selection_that_ends_with_a_backslash_is_refused() {
    refused("a b\\ c", "b\\", RefusedAnnotation::Marks);
    refused("a b\\ c", "b\\ ", RefusedAnnotation::Marks);
    allowed("a \\b c", "\\b");
}

#[test]
fn a_selection_that_cuts_a_bold_is_refused() {
    let content = "un **gras** deux";
    for part in [
        "un **gr",
        "as** deux",
        "**gr",
        "as**",
        "un **gras*",
        "*gras** deux",
    ] {
        refused(content, part, RefusedAnnotation::CutMarkup);
    }
    for part in ["gras", "ra", "**gras**", "un **gras** deux", "un", "deux"] {
        allowed(content, part);
    }
    refused("un __gras__ deux", "un __gr", RefusedAnnotation::CutMarkup);
    allowed("un __gras__ deux", "gras");
}

#[test]
fn a_selection_that_cuts_an_italic_is_allowed() {
    allowed("un *italique* deux", "un *ita");
    allowed("un _italique_ deux", "lique_ deux");
}

#[test]
fn a_selection_that_cuts_inline_code_is_refused() {
    refused("un `code` deux", "un `co", RefusedAnnotation::CutMarkup);
    refused("un `code` deux", "de` deux", RefusedAnnotation::CutMarkup);
}

#[test]
fn a_selection_in_the_text_of_a_link_is_allowed_and_one_that_cuts_it_is_refused() {
    let content = "voir [le site](https://e.fr) fin";
    allowed(content, "le site");
    allowed(content, "site");
    allowed(content, "[le site](https://e.fr)");
    allowed(content, "voir [le site](https://e.fr) fin");
    for part in ["voir [le", "site](", "(https://e.fr) fin", "[le site"] {
        refused(content, part, RefusedAnnotation::CutMarkup);
    }
    refused(content, "e.fr", RefusedAnnotation::WebAddress);
    refused(
        "voir [le site](page) fin",
        "page",
        RefusedAnnotation::CutMarkup,
    );
}

#[test]
fn a_selection_in_an_image_is_refused_and_one_that_holds_it_is_allowed() {
    let content = "une ![photo](p.png) fin";
    refused(content, "photo", RefusedAnnotation::CutMarkup);
    refused(content, "une ![ph", RefusedAnnotation::CutMarkup);
    allowed(content, "![photo](p.png)");
    allowed(content, "une ![photo](p.png) fin");
}

#[test]
fn a_selection_in_the_header_is_refused() {
    let content = "---\ntags: [a]\n---\nTexte\n";
    refused(content, "tags", RefusedAnnotation::Header);
    refused(content, "---\nTexte", RefusedAnnotation::Header);
    allowed(content, "Texte");
}

#[test]
fn a_selection_in_the_title_of_the_note_is_refused() {
    let content = "# Courses\n\n## Rayon\n\n# Autre\n\ntexte\n";
    refused(content, "Courses", RefusedAnnotation::NoteTitle);
    refused(content, "# Courses", RefusedAnnotation::NoteTitle);
    allowed(content, "Rayon");
    allowed(content, "Autre");
    allowed(content, "texte");
}

#[test]
fn a_selection_in_a_bullet_a_quote_a_bold_or_an_italic_is_allowed() {
    allowed("- une puce\n", "puce");
    allowed("1. un élément\n", "élément");
    allowed("> une citation\n", "citation");
    allowed("un **gras** et *italique*", "italique");
}

#[test]
fn a_selection_in_a_table_is_refused() {
    let content = "Texte\n\n| a | b |\n|---|---|\n| c | d |\n";
    refused(content, "c", RefusedAnnotation::Table);
    refused(content, "| a", RefusedAnnotation::Table);
}

#[test]
fn a_selection_in_a_note_link_is_refused_and_one_that_cuts_it_too() {
    let content = "voir [[Autre note]] fin";
    refused(content, "Autre", RefusedAnnotation::NoteLink);
    refused(content, "[[Autre note]", RefusedAnnotation::NoteLink);
    refused(content, "voir [[Autre", RefusedAnnotation::CutMarkup);
    refused(content, "note]] fin", RefusedAnnotation::CutMarkup);
    allowed(content, "[[Autre note]]");
    allowed(content, "voir [[Autre note]] fin");
}

#[test]
fn a_selection_in_a_web_address_is_refused() {
    let content = "voir https://exemple.fr fin";
    refused(content, "exemple", RefusedAnnotation::WebAddress);
    refused(content, "voir https", RefusedAnnotation::WebAddress);
    allowed(content, "https://exemple.fr");
    allowed(content, "voir https://exemple.fr fin");
}

#[test]
fn a_selection_in_a_comment_is_refused() {
    let content = "un <!-- caché --> deux";
    refused(content, "caché", RefusedAnnotation::Comment);
    refused(content, "un <!-- ca", RefusedAnnotation::Comment);
    allowed(content, "<!-- caché -->");
    allowed(content, "un <!-- caché --> deux");
}

#[test]
fn the_first_zone_met_gives_the_refusal() {
    refused(
        "---\na: 1\n---\n# T\n",
        "1\n---\n# T",
        RefusedAnnotation::Header,
    );
    refused("Texte `a` [[b]]", "a` [[b", RefusedAnnotation::CutMarkup);
}

#[test]
fn a_selection_over_two_blocks_is_refused_before_its_marks() {
    refused("a ==\n\nb", "a ==\n\nb", RefusedAnnotation::NotInOneBlock);
}

#[test]
fn a_selection_that_touches_an_equal_sign_is_refused_when_it_would_not_be_read_back() {
    refused("x=a y", "a", RefusedAnnotation::Marks);
    refused("x a= y", "a=", RefusedAnnotation::Marks);
    allowed("x =a y", "=a");
    allowed("x a =y", "a");
}

#[test]
fn a_note_that_ends_in_unclosed_code_or_comment_is_refused() {
    refused("Texte\n\n```\ncode", "Texte", RefusedAnnotation::UnreadEnd);
    refused("Texte <!-- c\nfin", "Texte", RefusedAnnotation::UnreadEnd);
    allowed("Texte\n\n```\ncode\n```", "Texte");
    allowed("Texte <!-- c -->", "Texte");
}
