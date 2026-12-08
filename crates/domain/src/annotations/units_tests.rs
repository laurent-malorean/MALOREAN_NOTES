use proptest::prelude::*;

use super::*;

/// Les couples (octets, unités) de chaque endroit où `text` peut être coupé.
fn stops_of(text: &str) -> Vec<(usize, usize)> {
    let mut units = 0;
    let mut stops = Vec::new();
    for (byte, character) in text.char_indices() {
        stops.push((byte, units));
        units += character.len_utf16();
    }
    stops.push((text.len(), units));
    stops
}

/// Vérifie la table du texte contre le compte fait à la main : chaque endroit de coupe, dans les
/// deux sens, et ses deux longueurs.
fn assert_converts(text: &str, expected: &[(usize, usize)]) {
    let units = TextUnits::new(text);
    for (byte, unit) in expected {
        assert_eq!(units.to_utf16(*byte), Ok(*unit), "octet {byte}");
        assert_eq!(units.to_utf8(*unit), Ok(*byte), "unité {unit}");
    }
    let (last_byte, last_unit) = *expected.last().unwrap();
    assert_eq!(units.byte_len(), last_byte);
    assert_eq!(units.utf16_len(), last_unit);
}

#[test]
fn ascii_text_counts_the_same_in_both_units() {
    assert_converts("abc", &[(0, 0), (1, 1), (2, 2), (3, 3)]);
}

#[test]
fn an_empty_text_has_only_position_zero() {
    let units = TextUnits::new("");
    assert_eq!(units.to_utf16(0), Ok(0));
    assert_eq!(units.to_utf8(0), Ok(0));
    assert_eq!(units.byte_len(), 0);
    assert_eq!(units.utf16_len(), 0);
    assert_eq!(units.to_utf16(1), Err(RefusedPosition::OutOfText));
    assert_eq!(units.to_utf8(1), Err(RefusedPosition::OutOfText));
}

#[test]
fn a_position_after_the_end_is_refused_in_both_directions() {
    let units = TextUnits::new("a😀b");
    assert_eq!(units.byte_len(), 6);
    assert_eq!(units.utf16_len(), 4);
    assert_eq!(units.to_utf16(6), Ok(4));
    assert_eq!(units.to_utf16(7), Err(RefusedPosition::OutOfText));
    assert_eq!(units.to_utf16(usize::MAX), Err(RefusedPosition::OutOfText));
    assert_eq!(units.to_utf8(4), Ok(6));
    assert_eq!(units.to_utf8(5), Err(RefusedPosition::OutOfText));
    assert_eq!(units.to_utf8(usize::MAX), Err(RefusedPosition::OutOfText));
}

#[test]
fn an_emoji_before_the_passage_shifts_the_units_by_two_for_four_bytes() {
    // 😀 : 4 octets, 2 unités.
    assert_converts("a😀b", &[(0, 0), (1, 1), (5, 3), (6, 4)]);
}

#[test]
fn a_position_inside_an_emoji_is_refused() {
    let units = TextUnits::new("a😀b");
    for byte in [2, 3, 4] {
        assert_eq!(
            units.to_utf16(byte),
            Err(RefusedPosition::InsideCharacter),
            "octet {byte}"
        );
    }
    assert_eq!(units.to_utf8(2), Err(RefusedPosition::InsideSurrogatePair));
}

#[test]
fn a_joined_sequence_is_counted_character_by_character() {
    // 👩 (4 octets, 2 unités), jonction U+200D (3 octets, 1 unité), 💻 (4 octets, 2 unités).
    let text = "👩\u{200D}💻";
    assert_converts(text, &[(0, 0), (4, 2), (7, 3), (11, 5)]);
    let units = TextUnits::new(text);
    for unit in [1, 4] {
        assert_eq!(
            units.to_utf8(unit),
            Err(RefusedPosition::InsideSurrogatePair),
            "unité {unit}"
        );
    }
    for byte in [1, 2, 3, 5, 6, 8, 9, 10] {
        assert_eq!(
            units.to_utf16(byte),
            Err(RefusedPosition::InsideCharacter),
            "octet {byte}"
        );
    }
}

#[test]
fn a_composed_accent_is_one_unit_and_a_decomposed_accent_is_two() {
    // « é » composé : 2 octets, 1 unité.
    assert_converts("\u{e9}", &[(0, 0), (2, 1)]);
    // « e » puis l'accent combinant U+0301 : 1 + 2 octets, 2 unités.
    assert_converts("e\u{301}", &[(0, 0), (1, 1), (3, 2)]);
    let units = TextUnits::new("\u{e9}");
    assert_eq!(units.to_utf16(1), Err(RefusedPosition::InsideCharacter));
    let units = TextUnits::new("e\u{301}");
    assert_eq!(units.to_utf16(2), Err(RefusedPosition::InsideCharacter));
}

#[test]
fn ideograms_are_three_bytes_and_one_unit() {
    let text = "日本語";
    assert_converts(text, &[(0, 0), (3, 1), (6, 2), (9, 3)]);
    let units = TextUnits::new(text);
    assert_eq!(units.to_utf16(4), Err(RefusedPosition::InsideCharacter));
    assert_eq!(units.to_utf16(5), Err(RefusedPosition::InsideCharacter));
    assert_eq!(units.to_utf8(4), Err(RefusedPosition::OutOfText));
}

#[test]
fn an_ideogram_outside_the_basic_plane_is_a_pair_of_units() {
    // 𠮷 U+20BB7 : 4 octets, 2 unités.
    assert_converts("𠮷a", &[(0, 0), (4, 2), (5, 3)]);
}

#[test]
fn a_passage_over_several_lines_converts_like_any_other() {
    // Chaque fin de ligne est un caractère (`LF`) : un octet, une unité.
    let text = "Le café ☕\nest 👩\u{200D}💻 bon\n日本語 fin";
    let units = TextUnits::new(text);
    let from = text.find("est").unwrap();
    let to = text.find(" fin").unwrap();
    let (unit_from, unit_to) = (units.to_utf16(from).unwrap(), units.to_utf16(to).unwrap());
    let utf16: Vec<u16> = text.encode_utf16().collect();
    assert_eq!(
        String::from_utf16(&utf16[unit_from..unit_to]).unwrap(),
        "est 👩\u{200D}💻 bon\n日本語"
    );
    assert_eq!(units.to_utf8(unit_from), Ok(from));
    assert_eq!(units.to_utf8(unit_to), Ok(to));
}

#[test]
fn each_line_break_counts_for_one_unit_and_one_byte() {
    assert_converts("a\nb\n", &[(0, 0), (1, 1), (2, 2), (3, 3), (4, 4)]);
}

#[test]
fn a_position_in_the_middle_of_a_character_falls_back_to_the_start_of_that_character() {
    // « a😀é » : a = octet 0, 😀 = octets 1 à 4 (unités 1 et 2), é = octets 5 et 6 (unité 3).
    let units = TextUnits::new("a😀é");
    let expected = [
        (0, 0),
        (1, 1),
        (2, 1),
        (3, 1),
        (4, 1),
        (5, 3),
        (6, 3),
        (7, 4),
    ];
    for (byte, unit) in expected {
        assert_eq!(units.utf16_at_or_before(byte), unit, "octet {byte}");
    }
}

#[test]
fn a_position_after_the_end_falls_back_to_the_end_in_units() {
    let units = TextUnits::new("a😀");
    assert_eq!(units.utf16_at_or_before(5), 3);
    assert_eq!(units.utf16_at_or_before(6), 3);
    assert_eq!(units.utf16_at_or_before(usize::MAX), 3);
    assert_eq!(TextUnits::new("").utf16_at_or_before(0), 0);
    assert_eq!(TextUnits::new("").utf16_at_or_before(9), 0);
}

#[test]
fn the_refusals_say_where_the_position_falls() {
    assert_eq!(
        RefusedPosition::OutOfText.to_string(),
        "position hors du texte"
    );
    assert_eq!(
        RefusedPosition::InsideCharacter.to_string(),
        "position au milieu d'un caractère"
    );
    assert_eq!(
        RefusedPosition::InsideSurrogatePair.to_string(),
        "position au milieu d'une paire de substitution"
    );
}

fn any_text() -> impl Strategy<Value = String> {
    proptest::collection::vec(
        prop_oneof![
            3 => proptest::char::range('a', 'z'),
            1 => Just('\n'),
            1 => Just('\u{e9}'),
            1 => Just('\u{301}'),
            1 => Just('\u{200D}'),
            2 => proptest::char::range('\u{3040}', '\u{30ff}'),
            2 => proptest::char::range('\u{1F300}', '\u{1FAFF}'),
            2 => any::<char>(),
        ],
        0..30,
    )
    .prop_map(|characters| characters.into_iter().collect())
}

proptest! {
    #[test]
    fn utf8_to_utf16_to_utf8_gives_the_same_position_for_every_valid_position(text in any_text()) {
        let units = TextUnits::new(&text);
        for (byte, expected_units) in stops_of(&text) {
            let unit = units.to_utf16(byte).unwrap();
            prop_assert_eq!(unit, expected_units);
            prop_assert_eq!(unit, text[..byte].encode_utf16().count());
            prop_assert_eq!(units.to_utf8(unit), Ok(byte));
        }
    }

    #[test]
    fn utf16_to_utf8_to_utf16_gives_the_same_position_for_every_valid_position(text in any_text()) {
        let units = TextUnits::new(&text);
        for (byte, unit) in stops_of(&text) {
            prop_assert_eq!(units.to_utf8(unit), Ok(byte));
            prop_assert_eq!(units.to_utf16(byte), Ok(unit));
        }
    }

    #[test]
    fn every_position_that_is_not_a_cut_is_refused(text in any_text()) {
        let units = TextUnits::new(&text);
        for byte in 0..=text.len() {
            prop_assert_eq!(units.to_utf16(byte).is_ok(), text.is_char_boundary(byte));
        }
        let units_len = text.encode_utf16().count();
        let valid: Vec<usize> = stops_of(&text).into_iter().map(|(_, unit)| unit).collect();
        for unit in 0..=units_len {
            prop_assert_eq!(units.to_utf8(unit).is_ok(), valid.contains(&unit));
        }
        prop_assert_eq!(units.to_utf8(units_len + 1), Err(RefusedPosition::OutOfText));
        prop_assert_eq!(units.to_utf16(text.len() + 1), Err(RefusedPosition::OutOfText));
    }
}
