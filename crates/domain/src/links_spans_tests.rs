use super::*;

#[test]
fn every_link_of_the_text_is_found_in_order() {
    assert_eq!(
        linked_targets("Voir [[Courses]] et [[Recette de crêpes]].\n[[Agenda]]"),
        ["Courses", "Recette de crêpes", "Agenda"]
    );
}

#[test]
fn a_link_with_a_shown_text_targets_its_title() {
    assert_eq!(linked_targets("[[Courses|la liste]]"), ["Courses"]);
}

#[test]
fn spaces_around_the_title_are_ignored() {
    assert_eq!(linked_targets("[[  Courses  ]]"), ["Courses"]);
}

#[test]
fn empty_or_broken_links_are_not_links() {
    assert!(linked_targets("[[]] [[ ]] [[|texte]] [[a\nb]] [[sans fin").is_empty());
    assert!(linked_targets("fin]] sans début").is_empty());
}

#[test]
fn the_innermost_opening_starts_the_link() {
    assert_eq!(linked_targets("[[a [[Courses]]"), ["Courses"]);
    assert_eq!(linked_targets("[[Un]]]] [[Deux]]"), ["Un", "Deux"]);
}
