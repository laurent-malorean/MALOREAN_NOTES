use super::*;

fn id(text: &str) -> AnnotationId {
    AnnotationId::parse(text).unwrap()
}

/// Un tirage qui rend les nombres donnés, l'un après l'autre.
fn draws(numbers: &[u64]) -> impl FnMut() -> u64 + '_ {
    let mut next = numbers.iter().copied();
    move || next.next().unwrap()
}

#[test]
fn an_identifier_is_a_prefix_and_four_lowercase_letters_or_digits() {
    for text in ["a-7k2q", "a-0000", "a-zzzz", "a-1111", "a-az09", "a-9a9a"] {
        assert_eq!(id(text).as_str(), text);
        assert_eq!(id(text).to_string(), text);
    }
}

#[test]
fn capitals_are_refused() {
    for text in ["a-AB12", "a-7K2Q", "a-7k2Q", "A-7k2q", "A-7K2Q", "a-ZZZZ"] {
        assert_eq!(
            AnnotationId::parse(text),
            Err(InvalidAnnotationId(text.to_owned()))
        );
    }
}

#[test]
fn two_characters_and_five_characters_are_refused() {
    for text in [
        "a-12", "a-12345", "a-", "a-1", "a-123", "a-1a2b3c", "a-abcde",
    ] {
        assert_eq!(
            AnnotationId::parse(text),
            Err(InvalidAnnotationId(text.to_owned()))
        );
    }
}

#[test]
fn another_prefix_or_no_prefix_is_refused() {
    for text in [
        "b-1111", "a1111", "a_1111", "a:1111", "-1111", "1111", "ab-111", "aa-1111", "7k2q",
        "a-a-12", "aa1111", "ab1111", "",
    ] {
        assert_eq!(
            AnnotationId::parse(text),
            Err(InvalidAnnotationId(text.to_owned()))
        );
    }
}

#[test]
fn anything_around_the_identifier_or_inside_it_is_refused() {
    for text in [
        " a-7k2q",
        "a-7k2q ",
        "a-7k2q\n",
        "a- 7k2",
        "[^a-7k2q]",
        "a-7k2-",
        "a-7k_q",
        "a-7é2q",
        "a-7k2é",
        "a-７k2q",
        "a-7k2\u{0301}",
    ] {
        assert!(AnnotationId::parse(text).is_err(), "{text:?} est refusé");
    }
}

#[test]
fn the_refusal_keeps_the_text_that_was_given_and_says_it() {
    let error = AnnotationId::parse("a-12").unwrap_err();
    assert_eq!(error.0, "a-12");
    assert_eq!(
        error.to_string(),
        "identifiant d'annotation invalide : « a-12 »"
    );
}

#[test]
fn a_draw_gives_four_digits_in_base_36_with_the_highest_first() {
    const BASE: u64 = 36;
    let cases = [
        (0, "a-0000"),
        (1, "a-0001"),
        (9, "a-0009"),
        (10, "a-000a"),
        (35, "a-000z"),
        (BASE, "a-0010"),
        (BASE * BASE, "a-0100"),
        (BASE * BASE * BASE, "a-1000"),
        (BASE * BASE * BASE * 35, "a-z000"),
        (BASE * BASE * BASE * BASE - 1, "a-zzzz"),
    ];
    for (number, written) in cases {
        assert_eq!(
            AnnotationId::fresh_with("", draws(&[number])),
            id(written),
            "{number}"
        );
    }
}

#[test]
fn a_draw_beyond_the_last_identifier_starts_again() {
    let fresh = |number: u64| AnnotationId::fresh_with("", draws(&[number]));
    assert_eq!(fresh(36 * 36 * 36 * 36), id("a-0000"));
    assert_eq!(fresh(36 * 36 * 36 * 36 + 7), id("a-0007"));
    assert_eq!(fresh(u64::MAX), id("a-sgsf"));
}

#[test]
fn a_draw_that_is_a_reference_of_the_text_is_drawn_again() {
    let text = "Le devis==[^a-0000] et [^a-0001] aussi.\n\n[^a-0002]: orpheline\n";
    let mut calls = 0;
    let fresh = AnnotationId::fresh_with(text, || {
        calls += 1;
        [0, 1, 2, 3][calls - 1]
    });
    assert_eq!(fresh, id("a-0003"));
    assert_eq!(calls, 4);
}

#[test]
fn a_free_draw_is_taken_at_the_first_try() {
    let mut calls = 0;
    let fresh = AnnotationId::fresh_with("Texte[^1] et a-0000 sans renvoi [^a-0000", || {
        calls += 1;
        0
    });
    assert_eq!(fresh, id("a-0000"));
    assert_eq!(calls, 1);
}

#[test]
fn only_a_whole_reference_takes_an_identifier() {
    for text in [
        "[^a-0005]",
        "x[^a-0005]: y",
        "==u==[^a-0005]",
        "[^a-0005][^a-0006]",
    ] {
        assert_eq!(
            AnnotationId::fresh_with(text, draws(&[5, 9])),
            id("a-0009"),
            "{text:?}"
        );
    }
    for text in [
        "[^a-0005",
        "^a-0005]",
        "[a-0005]",
        "[^a-0005 ]",
        "[^A-0005]",
        "a-0005",
    ] {
        assert_eq!(
            AnnotationId::fresh_with(text, draws(&[5, 9])),
            id("a-0005"),
            "{text:?}"
        );
    }
}

#[test]
fn a_real_footnote_does_not_take_an_identifier() {
    let text = "Texte[^1] et [^a] et [^abcd]\n\n[^1]: source\n";
    assert_eq!(AnnotationId::fresh_with(text, draws(&[0])), id("a-0000"));
}

#[test]
fn a_hundred_identifiers_added_one_after_the_other_are_all_different() {
    let mut text = String::new();
    // Chaque nombre est tiré deux fois : le second tirage tombe sur un renvoi déjà écrit.
    let mut numbers = (0u64..).flat_map(|n| [n, n]);
    let mut ids = Vec::new();
    for _ in 0..100 {
        let fresh = AnnotationId::fresh_with(&text, || numbers.next().unwrap());
        text.push_str(&format!("==x==[^{fresh}]\n"));
        ids.push(fresh);
    }
    let mut distinct = ids.clone();
    distinct.sort_by(|a, b| a.as_str().cmp(b.as_str()));
    distinct.dedup();
    assert_eq!(distinct.len(), 100);
}

#[test]
fn a_real_draw_gives_a_valid_identifier_that_is_not_in_the_text() {
    for _ in 0..200 {
        let fresh = AnnotationId::fresh("Texte ==x==[^a-1111] [^a-2222]");
        assert_eq!(AnnotationId::parse(fresh.as_str()), Ok(fresh.clone()));
        assert_ne!(fresh, id("a-1111"));
        assert_ne!(fresh, id("a-2222"));
    }
}
