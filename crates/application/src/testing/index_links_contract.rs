//! Le contrat des liens que l'index garde (fiche 0159) : joué à l'identique sur l'index en mémoire
//! et sur le vrai.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::{Modified, NotePath};

use crate::{IndexedNote, NoteIndex, NoteStamp};

fn note(name: &str, content: &str) -> IndexedNote {
    IndexedNote {
        stamp: NoteStamp {
            path: NotePath::parse(name).unwrap(),
            modified: Modified(1),
            size: content.len() as u64 + 1,
        },
        content: content.to_owned(),
    }
}

/// Les liens de la clé `key`, « chemin → cible », triés.
fn linked(index: &impl NoteIndex, key: &str) -> Vec<String> {
    let mut found: Vec<String> = index
        .links_by_key(key)
        .unwrap()
        .into_iter()
        .map(|(path, target)| format!("{} -> {target}", path.to_path()))
        .collect();
    found.sort();
    found
}

/// Joue le contrat des liens ; `empty_index` fabrique un index vide à chaque appel.
pub fn index_links_contract<I: NoteIndex>(empty_index: impl Fn() -> I) {
    a_note_gives_its_links_under_the_key_of_each_target(&empty_index());
    keeping_a_note_again_replaces_its_links(&empty_index());
    removed_or_cleared_notes_take_their_links_away(&empty_index());
    an_action_only_gives_the_links_of_its_notes_description_and_comments(&empty_index());
    a_link_written_twice_is_given_once_and_two_notes_give_one_each(&empty_index());
    an_entry_link_a_folder_and_a_canvas_are_found_by_their_keys(&empty_index());
    the_text_of_an_annotation_gives_no_link_but_a_passage_does(&empty_index());
}

fn a_note_gives_its_links_under_the_key_of_each_target(index: &impl NoteIndex) {
    assert!(linked(index, "courses").is_empty());
    index
        .put(&[note("a.md", "# A\n[[Courses]] et [[Plan|le plan]]")])
        .unwrap();
    assert_eq!(linked(index, "courses"), ["a.md -> Courses"]);
    assert_eq!(linked(index, "plan"), ["a.md -> Plan"]);
    assert!(linked(index, "le plan").is_empty());
    assert!(linked(index, "").is_empty());
}

fn keeping_a_note_again_replaces_its_links(index: &impl NoteIndex) {
    index.put(&[note("a.md", "# A\n[[Courses]]")]).unwrap();
    index.put(&[note("a.md", "# A\n[[Plan]]")]).unwrap();
    assert!(linked(index, "courses").is_empty());
    assert_eq!(linked(index, "plan"), ["a.md -> Plan"]);
}

fn removed_or_cleared_notes_take_their_links_away(index: &impl NoteIndex) {
    index
        .put(&[
            note("a.md", "# A\n[[Courses]]"),
            note("b.md", "# B\n[[Courses]]"),
        ])
        .unwrap();
    index.remove(&[NotePath::parse("a.md").unwrap()]).unwrap();
    assert_eq!(linked(index, "courses"), ["b.md -> Courses"]);
    index.clear().unwrap();
    assert!(linked(index, "courses").is_empty());
    index.put(&[note("b.md", "# B\n[[Courses]]")]).unwrap();
    assert_eq!(linked(index, "courses"), ["b.md -> Courses"]);
}

fn an_action_only_gives_the_links_of_its_notes_description_and_comments(index: &impl NoteIndex) {
    let action = "---\ntype: crm-action\npersonnes: ['[[jean-dupont]]']\nprojet: '[[refonte]]'\nnotes: ['[[Plan]]']\n---\n# Devis\n\nVoir [[Suite]].";
    index.put(&[note("c/actions/devis.md", action)]).unwrap();
    assert_eq!(linked(index, "plan"), ["c/actions/devis.md -> Plan"]);
    assert_eq!(linked(index, "suite"), ["c/actions/devis.md -> Suite"]);
    assert!(linked(index, "jean-dupont").is_empty());
    assert!(linked(index, "refonte").is_empty());
}

fn a_link_written_twice_is_given_once_and_two_notes_give_one_each(index: &impl NoteIndex) {
    index
        .put(&[
            note("a.md", "# A\n[[Courses]] [[Courses]] [[Courses|encore]]"),
            note("Vieux/b.md", "# B\n[[Courses]]"),
        ])
        .unwrap();
    assert_eq!(
        linked(index, "courses"),
        ["Vieux/b.md -> Courses", "a.md -> Courses"]
    );
}

fn an_entry_link_a_folder_and_a_canvas_are_found_by_their_keys(index: &impl NoteIndex) {
    index
        .put(&[note(
            "a.md",
            "# A\n[[Levures#0007]] [[Vieux/Courses]] [[Plan du projet.canvas]]",
        )])
        .unwrap();
    assert_eq!(linked(index, "levures"), ["a.md -> Levures#0007"]);
    assert_eq!(linked(index, "courses"), ["a.md -> Vieux/Courses"]);
    assert_eq!(linked(index, "vieux/courses"), ["a.md -> Vieux/Courses"]);
    assert_eq!(
        linked(index, "canvas:plan du projet"),
        ["a.md -> Plan du projet.canvas"]
    );
    assert!(linked(index, "plan du projet").is_empty());
}

fn the_text_of_an_annotation_gives_no_link_but_a_passage_does(index: &impl NoteIndex) {
    let annotated =
        "# A\n\nVoir ==[[Plan]] ici==[^a-1111] et [[Courses]].\n\n[^a-1111]: voir [[Autre note]]\n";
    index.put(&[note("a.md", annotated)]).unwrap();
    assert_eq!(linked(index, "plan"), ["a.md -> Plan"]);
    assert_eq!(linked(index, "courses"), ["a.md -> Courses"]);
    assert!(linked(index, "autre note").is_empty());
    let notebook = "---\ntype: cahier-de-recherche\n---\n# Labo\n\n==x==[^a-1111]\n\n[^a-1111]: voir [[Autre note]]\n";
    index.put(&[note("labo.md", notebook)]).unwrap();
    assert_eq!(linked(index, "autre note"), ["labo.md -> Autre note"]);
}
