use super::*;

/// Chaque construction de `content` (un seul bloc) : son texte entier et son texte permis.
fn found(content: &str) -> Vec<(&str, Option<&str>)> {
    constructions(content, 0..content.len())
        .into_iter()
        .map(|c| (&content[c.whole], c.inside.map(|inside| &content[inside])))
        .collect()
}

#[test]
fn a_bold_runs_from_one_mark_to_the_next_of_the_same_kind() {
    assert_eq!(found("a **gras** b"), [("**gras**", Some("gras"))]);
    assert_eq!(found("a __gras__ b"), [("__gras__", Some("gras"))]);
    assert_eq!(
        found("**a** et **b**"),
        [("**a**", Some("a")), ("**b**", Some("b"))]
    );
    assert_eq!(
        found("**a __b** c__"),
        [("**a __b**", Some("a __b")), ("__b** c__", Some("b** c"))]
    );
}

#[test]
fn a_mark_without_its_pair_opens_nothing() {
    assert!(found("a ** b").is_empty());
    assert_eq!(found("**a** b **"), [("**a**", Some("a"))]);
    assert!(found("*italique* _aussi_").is_empty());
}

#[test]
fn a_link_is_its_text_and_its_address() {
    assert_eq!(
        found("voir [le site](https://e.fr) fin"),
        [("[le site](https://e.fr)", Some("le site"))]
    );
    assert_eq!(
        found("[a](b)[c](d)"),
        [("[a](b)", Some("a")), ("[c](d)", Some("c"))]
    );
    assert_eq!(found("é [à](ü)"), [("[à](ü)", Some("à"))]);
}

#[test]
fn an_image_has_no_text_to_select() {
    assert_eq!(
        found("une ![photo](p.png) fin"),
        [("![photo](p.png)", None)]
    );
    assert_eq!(found("![a](b)"), [("![a](b)", None)]);
}

#[test]
fn what_is_not_a_link_is_skipped() {
    assert!(found("[a] (b)").is_empty());
    assert!(found("[a](b").is_empty());
    assert!(found("[a").is_empty());
    assert!(found("x[^a-1111] y").is_empty());
    assert!(found("[[Note]](x)").is_empty());
    assert!(found("[[Note").is_empty());
    assert_eq!(found("[[Note]] [a](b)"), [("[a](b)", Some("a"))]);
    assert_eq!(found("[ [a](b)"), [("[ [a](b)", Some(" [a"))]);
    assert_eq!(found("[[x [a](b)"), [("[a](b)", Some("a"))]);
}

#[test]
fn positions_are_those_of_the_note() {
    let content = "ligne\n\nun **gras**";
    let found = constructions(content, 7..content.len());
    assert_eq!(found[0].whole, 10..18);
    assert_eq!(found[0].inside, Some(12..16));
    let link = constructions("ab\n[t](u)", 3..9);
    assert_eq!(link[0].whole, 3..9);
    assert_eq!(link[0].inside, Some(4..5));
}

#[test]
fn a_selection_cuts_a_construction_when_it_crosses_one_of_its_marks() {
    let bold = Construction {
        whole: 2..10,
        inside: Some(4..8),
    };
    for cut in [0..3, 0..5, 3..5, 5..9, 9..12, 7..12, 2..9, 3..10] {
        assert!(bold.is_cut_by(&cut), "{cut:?}");
    }
    for kept in [0..2, 10..12, 4..8, 5..6, 4..5, 2..10, 0..12, 1..10, 2..11] {
        assert!(!bold.is_cut_by(&kept), "{kept:?}");
    }
    let image = Construction {
        whole: 2..10,
        inside: None,
    };
    assert!(image.is_cut_by(&(4..5)));
    assert!(!image.is_cut_by(&(2..10)));
}
