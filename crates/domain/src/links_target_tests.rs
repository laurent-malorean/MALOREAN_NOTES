use super::*;

#[test]
fn titles_match_whatever_the_case_accents_and_spacing() {
    assert!(same_title("Recette de crêpes", "recette  DE crepes "));
    assert!(!same_title("Recette de crêpes", "Recette de galettes"));
    assert!(!same_title("Recettes", "Recette"));
}

#[test]
fn the_canvas_extension_alone_is_a_name_not_an_extension_to_strip() {
    assert_eq!(strip_canvas(".canvas"), (".canvas", false));
    assert_eq!(strip_canvas("a.CANVAS"), ("a", true));
    assert_eq!(strip_canvas("a.canva"), ("a.canva", false));
}
