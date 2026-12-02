//! Une note ouverte chez l'utilisateur, ou changée en même temps par plusieurs IA : aucune
//! modification n'en écrase une autre en silence (fiches 0146 et 0150). Les outils passent par les
//! mêmes cas d'usage que l'écran ; c'est le stockage réel, sur le disque, qui est mis à l'épreuve.

use std::thread;

use serde_json::json;

use crate::atelier::Workshop;
use crate::disque;
use crate::verdict::defects;

/// Le nombre d'IA qui changent la même note en même temps.
const AIS: usize = 8;

#[test]
fn several_ais_changing_the_same_note_at_once_lose_no_change() {
    let workshop = Workshop::new();
    let words: Vec<String> = (0..AIS).map(|n| format!("mot{n}")).collect();
    workshop.put(
        "Travail/liste.md",
        &format!("# Liste\n\n{}\n", words.join(" ")),
    );
    workshop.session.rebuild_index().unwrap();

    thread::scope(|scope| {
        for (n, word) in words.iter().enumerate() {
            let workshop = &workshop;
            scope.spawn(move || {
                let reply = workshop.call(
                    "replace_in_note",
                    &json!({ "path": "Travail/liste.md", "old_text": word, "new_text": format!("fait{n}") }),
                );
                assert!(!reply.failed, "{}", reply.text);
            });
        }
    });

    let text = workshop.text("Travail/liste.md").unwrap();
    for n in 0..AIS {
        assert!(
            text.contains(&format!("fait{n}")),
            "changement perdu : fait{n} dans {text}"
        );
    }
}

#[test]
fn an_ai_change_and_the_save_of_the_open_note_never_overwrite_each_other_in_silence() {
    let workshop = Workshop::new();
    let path = workshop.seeds.note.clone();
    // L'utilisateur a la note ouverte dans l'éditeur, avec l'empreinte du texte qu'il a lu.
    let open = workshop.session.read_note(&path).unwrap();

    // Pendant ce temps une IA change la note par l'outil.
    let reply = workshop.call(
        "replace_in_note",
        &json!({ "path": path, "old_text": "du projet", "new_text": "du projet changé par l'IA" }),
    );
    assert!(!reply.failed, "{}", reply.text);

    // L'utilisateur enregistre son texte, qui part de l'ancien.
    let mine = open
        .content
        .replace("# Projet", "# Projet, retouché par moi");
    let saved = workshop
        .session
        .save_note(&path, &mine, &open.fingerprint)
        .unwrap();

    let current = workshop.text(&saved.path).unwrap();
    let copy = saved
        .conflict_copy
        .as_ref()
        .and_then(|copy| workshop.text(copy));
    let everything = format!("{current}\n{}", copy.unwrap_or_default());
    assert!(
        everything.contains("retouché par moi"),
        "le texte de l'utilisateur est perdu : {everything}"
    );
    assert!(
        everything.contains("changé par l'IA"),
        "le changement de l'IA est perdu en silence : {everything}"
    );
}

#[test]
fn an_ai_change_to_a_note_never_leaves_a_half_written_file() {
    let workshop = Workshop::new();
    let big = "x".repeat(300_000);
    workshop.put("Travail/gros.md", &format!("# Gros\n\nAVANT {big}\n"));
    workshop.session.rebuild_index().unwrap();

    thread::scope(|scope| {
        for text in ["A", "B", "C"] {
            let workshop = &workshop;
            scope.spawn(move || {
                workshop.call(
                    "replace_in_note",
                    &json!({ "path": "Travail/gros.md", "old_text": "AVANT", "new_text": text }),
                );
            });
        }
        scope.spawn(|| {
            for _ in 0..50 {
                let seen = workshop.text("Travail/gros.md").unwrap_or_default();
                assert!(
                    seen.ends_with('\n') && seen.len() > 300_000,
                    "lecture d'une note à moitié écrite : {}",
                    seen.len()
                );
            }
        });
    });
}

#[test]
fn a_write_that_fails_leaves_the_note_as_it_was_and_no_temporary_file() {
    let workshop = Workshop::new();
    let folder = workshop.workspace().join("Travail");
    let before = workshop.survey();

    disque::set_writable(&folder, false);
    let changed = workshop.call(
        "replace_in_note",
        &json!({ "path": "Travail/projet.md", "old_text": "projet", "new_text": "autre" }),
    );
    let created = workshop.call(
        "create_note",
        &json!({ "title": "neuve", "folder": "Travail" }),
    );
    let after = workshop.survey();
    disque::set_writable(&folder, true);

    for reply in [&changed, &created] {
        assert!(reply.failed, "{}", reply.text);
        assert!(defects(&before, &after, reply).is_empty());
    }
    // Seule trace permise : la copie de l'ancien texte que l'historique garde avant l'écriture.
    let changes: Vec<String> = before
        .differences(&after)
        .into_iter()
        .filter(|line| !line.contains(".history/"))
        .collect();
    assert!(changes.is_empty(), "{changes:?}");
}
