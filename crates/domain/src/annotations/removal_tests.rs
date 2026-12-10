use std::ops::Range;

use super::{definition_zone, groups, removed_zones, separation};

/// Les lignes de la définition qui commence par `start` dans `content` (sans sa fin de ligne).
fn lines(content: &str, start: &str) -> Range<usize> {
    let from = content.find(start).expect("définition présente");
    let end = content[from..]
        .find('\n')
        .map_or(content.len(), |at| from + at);
    from..end
}

/// `content` sans les zones qui partent quand les définitions `removed` partent ensemble, parmi
/// `all`.
fn without(content: &str, all: &[&str], removed: &[&str]) -> String {
    let all: Vec<Range<usize>> = all.iter().map(|start| lines(content, start)).collect();
    let removed: Vec<Range<usize>> = removed.iter().map(|start| lines(content, start)).collect();
    let mut out = String::new();
    let mut kept = 0;
    for zone in removed_zones(content, &all, &removed) {
        out.push_str(&content[kept..zone.start]);
        kept = zone.end;
    }
    out + &content[kept..]
}

/// Une liste d'une seule étendue.
fn one(range: Range<usize>) -> Vec<Range<usize>> {
    vec![range]
}

const THREE: &str = "X\n\n[^a-1]: un\n[^a-2]: deux\n[^a-3]: trois\n";
const ALL: [&str; 3] = ["[^a-1]", "[^a-2]", "[^a-3]"];

#[test]
fn removing_a_whole_group_removes_its_separating_blank_line() {
    assert_eq!(without(THREE, &ALL, &ALL), "X\n");
    let two = "Suite.\n\n[^a-1]: un\n[^a-2]: deux\n";
    assert_eq!(
        without(two, &["[^a-1]", "[^a-2]"], &["[^a-1]", "[^a-2]"]),
        "Suite.\n"
    );
}

#[test]
fn removing_part_of_a_group_keeps_the_others_glued_and_the_blank_line() {
    assert_eq!(
        without(THREE, &ALL, &["[^a-1]"]),
        "X\n\n[^a-2]: deux\n[^a-3]: trois\n"
    );
    assert_eq!(
        without(THREE, &ALL, &["[^a-2]"]),
        "X\n\n[^a-1]: un\n[^a-3]: trois\n"
    );
    assert_eq!(
        without(THREE, &ALL, &["[^a-3]"]),
        "X\n\n[^a-1]: un\n[^a-2]: deux\n"
    );
    assert_eq!(
        without(THREE, &ALL, &["[^a-2]", "[^a-3]"]),
        "X\n\n[^a-1]: un\n"
    );
    assert_eq!(
        without(THREE, &ALL, &["[^a-1]", "[^a-3]"]),
        "X\n\n[^a-2]: deux\n"
    );
    assert_eq!(
        without(THREE, &ALL, &["[^a-1]", "[^a-2]"]),
        "X\n\n[^a-3]: trois\n"
    );
}

#[test]
fn a_group_followed_by_text_keeps_its_blank_line() {
    let content = "X\n\n[^a-1]: un\n[^a-2]: deux\nSuite\n";
    let all = ["[^a-1]", "[^a-2]"];
    assert_eq!(without(content, &all, &all), "X\n\nSuite\n");
}

#[test]
fn a_group_followed_by_a_blank_line_loses_the_one_before_it() {
    let content = "X\n\n[^a-1]: un\n\nSuite\n";
    assert_eq!(without(content, &["[^a-1]"], &["[^a-1]"]), "X\n\nSuite\n");
}

#[test]
fn a_group_glued_to_the_text_before_has_no_separation() {
    let content = "X\n[^a-1]: un\n";
    assert_eq!(without(content, &["[^a-1]"], &["[^a-1]"]), "X\n");
    assert_eq!(separation(content, &[lines(content, "[^a-1]")]), None);
}

#[test]
fn a_group_at_the_start_of_the_text_goes_with_its_last_line_end() {
    let content = "[^a-1]: un\n[^a-2]: deux\n";
    let all = ["[^a-1]", "[^a-2]"];
    assert_eq!(without(content, &all, &all), "");
    assert_eq!(without(content, &all, &["[^a-1]"]), "[^a-2]: deux\n");
    assert_eq!(without(content, &all, &["[^a-2]"]), "[^a-1]: un\n");
    assert_eq!(
        separation(
            content,
            &[lines(content, "[^a-1]"), lines(content, "[^a-2]")]
        ),
        Some(23..24)
    );
}

#[test]
fn a_group_at_the_start_without_a_final_line_end_has_no_separation() {
    let content = "[^a-1]: un";
    assert_eq!(separation(content, &one(0..10)), None);
    assert_eq!(definition_zone(content, &(0..10)), 0..10);
}

#[test]
fn a_definition_left_in_the_group_keeps_the_separation() {
    // La seconde définition reste : le groupe ne part pas en entier.
    let content = "X\n\n[^a-1]: un\n[^a-2]: deux\n";
    assert_eq!(
        without(content, &["[^a-1]", "[^a-2]"], &["[^a-1]"]),
        "X\n\n[^a-2]: deux\n"
    );
}

#[test]
fn the_zone_of_a_definition_is_its_lines_and_the_line_end_before_them() {
    let content = "X\n\n[^a-1]: un\n    suite\n";
    let lines = 3..23;
    assert_eq!(&content[lines.clone()], "[^a-1]: un\n    suite");
    assert_eq!(definition_zone(content, &lines), 2..23);
    let crlf = "X\r\n\r\n[^a-1]: un\r\n";
    assert_eq!(definition_zone(crlf, &(5..15)), 3..15);
    assert_eq!(separation(crlf, &one(5..15)), Some(1..3));
}

#[test]
fn the_separation_runs_from_the_end_of_the_text_before_to_the_zone_of_the_first() {
    let content = "X\n\n[^a-1]: un\n";
    assert_eq!(separation(content, &one(3..13)), Some(1..2));
    // Plusieurs lignes vides : seule la dernière part.
    let content = "X\n\n\n[^a-1]: un\n";
    assert_eq!(separation(content, &one(4..14)), Some(2..3));
    // Une ligne vide faite d'espaces part aussi.
    let content = "X\n  \n[^a-1]: un\n";
    assert_eq!(separation(content, &one(5..15)), Some(1..4));
}

#[test]
fn a_blank_first_line_before_the_group_is_not_a_separation() {
    let content = "\n[^a-1]: un\n";
    assert_eq!(separation(content, &one(1..11)), None);
    assert_eq!(separation(&content[..0], &[]), None);
}

#[test]
fn glued_definitions_make_one_group_and_a_blank_line_cuts_two() {
    let content = "[^a-1]: un\n[^a-2]: deux\n\n[^a-3]: trois\n";
    let all = [0..10, 11..23, 25..38];
    assert_eq!(
        groups(content, &[all[2].clone(), all[0].clone(), all[1].clone()]),
        [vec![0..10, 11..23], one(25..38)]
    );
    assert!(groups(content, &[]).is_empty());
}

#[test]
fn two_zones_that_touch_are_merged_in_the_order_of_the_text() {
    let all = [3..13, 14..26, 27..40];
    let zones = removed_zones(THREE, &all, &[all[2].clone(), all[0].clone()]);
    assert_eq!(zones, [2..13, 26..40]);
    let zones = removed_zones(THREE, &all, &all);
    assert_eq!(zones, one(1..40));
}

/// Ce que l'écran fait de la lecture pour retirer `removed` (des indices d'annotations) : la
/// réunion de leurs zones et des séparations que portent seulement des annotations retirées.
fn screen_union(read: &super::super::AnnotationsRead, removed: &[usize]) -> Vec<Range<usize>> {
    let mut zones: Vec<Range<usize>> = removed
        .iter()
        .map(|&at| read.annotations[at].definition_zone.clone())
        .collect();
    for (at, annotation) in read.annotations.iter().enumerate() {
        let Some(separation) = annotation.separation.clone() else {
            continue;
        };
        let all_go = read
            .annotations
            .iter()
            .enumerate()
            .filter(|(_, other)| other.separation.as_ref() == Some(&separation))
            .all(|(other, _)| removed.contains(&other));
        if removed.contains(&at) && all_go && !zones.contains(&separation) {
            zones.push(separation);
        }
    }
    zones.sort_by_key(|zone| zone.start);
    let mut merged: Vec<Range<usize>> = Vec::new();
    for zone in zones {
        match merged.last_mut() {
            Some(last) if zone.start <= last.end => last.end = last.end.max(zone.end),
            _ => merged.push(zone),
        }
    }
    merged
}

#[test]
fn the_zones_and_separations_of_the_reading_give_the_same_removals_for_every_subset() {
    // La lecture que reçoit l'écran suffit à retirer n'importe quelles annotations ensemble : la
    // réunion de ses zones donne ce que la règle des retraits donne.
    for content in [
        "Un ==a==[^a-1111] ==b==[^a-2222] ==c==[^a-3333]\n\n[^a-1111]: un\n[^a-2222]: deux\n[^a-3333]: trois\n",
        "[^a-1111]: un\n[^a-2222]: deux\n\nUn ==a==[^a-1111] ==b==[^a-2222] ==c==[^a-3333]\n\n[^a-3333]: trois",
        "Un ==a==[^a-1111] ==b==[^a-2222]\n\n[^a-1111]: un\n[^a-9zzz]: o\n[^a-2222]: deux\nSuite\n",
        "Un ==a==[^a-1111] ==b==[^a-2222]\r\n\r\n[^a-1111]: un\r\n    suite\r\n[^a-2222]: deux\r\n",
    ] {
        let read = super::super::read_annotations(content);
        let all = read.definitions();
        let count = read.annotations.len();
        for mask in 1..(1_usize << count) {
            let removed: Vec<usize> = (0..count).filter(|at| mask & (1 << at) != 0).collect();
            let lines: Vec<Range<usize>> = removed
                .iter()
                .map(|&at| read.annotations[at].definition.clone())
                .collect();
            assert_eq!(
                screen_union(&read, &removed),
                removed_zones(content, &all, &lines),
                "{content:?} {removed:?}"
            );
        }
    }
}
