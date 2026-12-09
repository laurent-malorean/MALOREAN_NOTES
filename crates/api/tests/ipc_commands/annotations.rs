//! Les annotations d'une note, appelées comme le fait l'interface : arguments en `camelCase`, texte
//! montré en entier, positions en unités UTF-16, refus rendus dans la réponse (et non en erreur).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::workspace_window::{call, window};

use serde_json::{Value, json};

/// Le pont de l'interface : les noms des commandes et des arguments qu'il envoie.
const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/annotations.ts");

/// Un emoji avant le passage : 2 unités UTF-16 pour 4 octets, donc les positions des deux comptes
/// diffèrent dès la première annotation.
const NOTE: &str = "# Note\n\n😀 un mot ici\n\n==deux mots==[^a-1111] fin\n\n[^a-1111]: à voir\n";
const NOTEBOOK: &str = "---\ntype: cahier-de-recherche\n---\n# C\n\nun mot\n";

/// La position en unités UTF-16 du début de `part` dans `text`.
fn unit_of(text: &str, part: &str) -> usize {
    let byte = text.find(part).unwrap();
    text[..byte].encode_utf16().count()
}

/// Applique des changements en unités UTF-16 au texte, dans l'ordre du texte.
fn apply(text: &str, changes: &Value) -> String {
    let units: Vec<u16> = text.encode_utf16().collect();
    let mut out: Vec<u16> = Vec::new();
    let mut kept = 0;
    for change in changes.as_array().unwrap() {
        let from = usize::try_from(change["from"].as_u64().unwrap()).unwrap();
        let to = usize::try_from(change["to"].as_u64().unwrap()).unwrap();
        out.extend_from_slice(&units[kept..from]);
        out.extend(change["insert"].as_str().unwrap().encode_utf16());
        kept = to;
    }
    out.extend_from_slice(&units[kept..]);
    String::from_utf16(&out).unwrap()
}

#[test]
fn the_annotations_of_the_shown_text_are_read_with_utf16_positions() {
    let window = window(&[]);
    let read = call(&window, "read_annotations", json!({ "text": NOTE })).unwrap();
    let from = unit_of(NOTE, "deux mots");
    assert_eq!(read["annotable"], true);
    let annotations = read["annotations"].as_array().unwrap();
    assert_eq!(annotations.len(), 1);
    assert_eq!(annotations[0]["id"], "a-1111");
    assert_eq!(annotations[0]["text"], "à voir");
    assert_eq!(
        annotations[0]["passage"]["text"],
        json!({ "from": from, "to": from + "deux mots".len() })
    );
    assert_eq!(
        annotations[0]["passage"]["opening"],
        json!({ "from": from - 2, "to": from })
    );
    assert_eq!(annotations[0]["passage"]["block"]["from"], from - 2);
    let definition = unit_of(NOTE, "[^a-1111]: à voir");
    assert_eq!(
        annotations[0]["definition"],
        json!({ "from": definition, "to": definition + "[^a-1111]: à voir".chars().count() })
    );
}

#[test]
fn a_content_that_is_not_a_note_is_read_as_not_annotable() {
    let window = window(&[]);
    let read = call(&window, "read_annotations", json!({ "text": NOTEBOOK })).unwrap();
    assert_eq!(read, json!({ "annotable": false, "annotations": [] }));
}

#[test]
fn the_target_of_a_selection_is_new_annotated_or_refused_in_the_answer() {
    let window = window(&[]);
    let from = unit_of(NOTE, "un mot");
    let target = |from: usize, to: usize| {
        call(
            &window,
            "annotation_target",
            json!({ "text": NOTE, "from": from, "to": to }),
        )
        .unwrap()
    };
    assert_eq!(
        target(from - 1, from + 7),
        json!({ "kind": "new", "from": from, "to": from + 6 })
    );
    let passage = unit_of(NOTE, "deux mots");
    assert_eq!(
        target(passage, passage + 9),
        json!({ "kind": "annotated", "id": "a-1111" })
    );
    assert_eq!(
        target(from, from),
        json!({ "kind": "refused", "reason": "noSelection" })
    );
    assert_eq!(
        target(from - 1, from + 100),
        json!({ "kind": "refused", "reason": "position" })
    );
    let in_notebook = call(
        &window,
        "annotation_target",
        json!({ "text": NOTEBOOK, "from": 33, "to": 35 }),
    )
    .unwrap();
    assert_eq!(
        in_notebook,
        json!({ "kind": "refused", "reason": "notAnnotable" })
    );
}

#[test]
fn a_selection_is_annotated_then_the_text_of_the_annotation_is_changed_then_removed() {
    let window = window(&[]);
    let from = unit_of(NOTE, "un mot");
    let annotated = call(
        &window,
        "annotate_selection",
        json!({ "text": NOTE, "from": from, "to": from + 6, "remark": "  à creuser\n" }),
    )
    .unwrap();
    assert_eq!(annotated["kind"], "changed");
    let id = annotated["id"].as_str().unwrap().to_owned();
    assert!(id.starts_with("a-") && id.len() == 6, "{id}");
    let written = apply(NOTE, &annotated["changes"]);
    assert_eq!(
        written,
        format!(
            "# Note\n\n😀 ==un mot==[^{id}] ici\n\n==deux mots==[^a-1111] fin\n\n[^a-1111]: à voir\n[^{id}]: à creuser\n"
        )
    );
    let changed = call(
        &window,
        "change_annotation",
        json!({ "text": written, "id": id, "remark": "autre" }),
    )
    .unwrap();
    assert_eq!(changed["kind"], "changed");
    let rewritten = apply(&written, &changed["changes"]);
    assert_eq!(rewritten, written.replace("à creuser", "autre"));
    let removed = call(
        &window,
        "remove_annotation",
        json!({ "text": rewritten, "id": id }),
    )
    .unwrap();
    assert_eq!(removed["kind"], "changed");
    assert_eq!(removed["id"], json!(id));
    assert_eq!(apply(&rewritten, &removed["changes"]), NOTE);
}

#[test]
fn annotating_the_passage_of_an_annotation_gives_that_annotation() {
    let window = window(&[]);
    let from = unit_of(NOTE, "deux mots");
    let existing = call(
        &window,
        "annotate_selection",
        json!({ "text": NOTE, "from": from, "to": from + 9, "remark": "x" }),
    )
    .unwrap();
    assert_eq!(existing, json!({ "kind": "existing", "id": "a-1111" }));
}

#[test]
fn the_refusals_come_in_the_answer_as_codes() {
    let window = window(&[]);
    let from = unit_of(NOTE, "un mot");
    let refused = |command: &str, args: Value| call(&window, command, args).unwrap();
    assert_eq!(
        refused(
            "annotate_selection",
            json!({ "text": NOTE, "from": from, "to": from + 6, "remark": "  " })
        ),
        json!({ "kind": "refused", "reason": "emptyText" })
    );
    assert_eq!(
        refused(
            "annotate_selection",
            json!({ "text": NOTE, "from": from, "to": from, "remark": "x" })
        ),
        json!({ "kind": "refused", "reason": "noSelection" })
    );
    assert_eq!(
        refused(
            "change_annotation",
            json!({ "text": NOTE, "id": "a-9999", "remark": "x" })
        ),
        json!({ "kind": "refused", "reason": "unknownAnnotation" })
    );
    assert_eq!(
        refused("remove_annotation", json!({ "text": NOTE, "id": "a-9999" })),
        json!({ "kind": "refused", "reason": "unknownAnnotation" })
    );
    assert_eq!(
        refused(
            "annotate_selection",
            json!({ "text": NOTEBOOK, "from": 33, "to": 35, "remark": "x" })
        ),
        json!({ "kind": "refused", "reason": "notAnnotable" })
    );
}

#[test]
fn the_bridge_sends_the_command_and_argument_names_these_tests_use() {
    for call in [
        "\"read_annotations\", { text }",
        "\"annotation_target\", { text, from, to }",
        "\"annotate_selection\", { text, from, to, remark }",
        "\"change_annotation\", { text, id, remark }",
        "\"remove_annotation\", { text, id }",
    ] {
        assert!(BRIDGE_SOURCE.contains(call), "{call}");
    }
}
