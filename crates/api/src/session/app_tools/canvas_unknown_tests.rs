//! Un canvas qui porte une carte d'une sorte inconnue (ajoutée par un module d'Obsidian) et des
//! `null` facultatifs : les outils du canvas le lisent, le changent et le réécrivent sans rien perdre
//! (bug vu le 26/11, `doc/format/canvas.md`, § 7 et 8).

use serde_json::json;

use super::canvas_changing_tests::{done, failed, text};
use super::tests::opened;
use crate::session::Session;

const WIDGET: &str =
    r#"{"id":"w","type":"widget","x":5,"y":6,"width":7,"height":8,"state":{"n":[1,2.50,null]}}"#;
const TO_WIDGET: &str =
    r#"{"id":"e1","fromNode":"a","fromSide":"right","toNode":"w","toSide":"left"}"#;
const PLAIN: &str = r#"{"id":"e2","fromNode":"a","fromSide":"bottom","toNode":"b","toSide":"top"}"#;
const A: &str = r#"{"id":"a","type":"text","text":"Un","x":0,"y":0,"width":100,"height":50}"#;
const B: &str = r#"{"id":"b","type":"text","text":"Deux","x":0,"y":200,"width":100,"height":50}"#;

/// Le fichier tel que l'application l'écrit : la carte inconnue entre les deux cartes texte.
fn written(nodes: &[&str], edges: &[&str]) -> String {
    format!(
        "{{\n\t\"nodes\":[\n\t\t{}\n\t],\n\t\"edges\":[\n\t\t{}\n\t]\n}}",
        nodes.join(",\n\t\t"),
        edges.join(",\n\t\t")
    )
    .replace("[\n\t\t\n\t]", "[]")
}

fn with_unknown() -> (Session, String) {
    let file = written(&[A, WIDGET, B], &[TO_WIDGET, PLAIN]);
    (opened(&[("board.canvas", &file)]), file)
}

#[test]
fn reading_skips_the_unknown_card_and_its_arrows_without_failing() {
    let (session, _) = with_unknown();
    let tools = session.open_tools(super::tests::notes_workspace()).unwrap();
    let read = super::tests::found(
        &session,
        tools.key().as_str(),
        "read_canvas",
        json!({ "path": "board.canvas" }),
    );
    assert_eq!(read["card_count"], 2);
    assert_eq!(read["arrow_count"], 1);
    let ids: Vec<&str> = read["cards"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| c["id"].as_str().unwrap())
        .collect();
    assert_eq!(ids, ["a", "b"]);
    assert_eq!(read["arrows"][0]["id"], "e2");
}

#[test]
fn a_card_added_by_a_tool_leaves_the_unknown_card_and_its_arrow_as_they_were() {
    let (session, file) = with_unknown();
    let added = done(
        &session,
        "add_canvas_card",
        json!({ "path": "board.canvas", "type": "text", "text": "Neuf", "x": 300, "y": 0 }),
    );
    let new = added["card"]["id"].as_str().unwrap().to_owned();
    let new_line = format!(
        r#"{{"id":"{new}","type":"text","text":"Neuf","x":300,"y":0,"width":250,"height":60}}"#
    );
    assert_eq!(
        text(&session),
        written(&[A, WIDGET, B, &new_line], &[TO_WIDGET, PLAIN])
    );
    assert!(text(&session).starts_with(&file[..file.find(B).unwrap()]));
}

#[test]
fn a_tool_cannot_reach_the_unknown_card_and_says_so_like_for_any_missing_card() {
    let (session, file) = with_unknown();
    let refused = failed(
        &session,
        "change_canvas_card",
        json!({ "path": "board.canvas", "id": "w", "text": "x" }),
    );
    assert!(refused.contains("« w » n'existe pas"));
    let moved = failed(
        &session,
        "move_canvas_card",
        json!({ "path": "board.canvas", "id": "w", "x": 1, "y": 1 }),
    );
    assert!(moved.contains("« w » n'existe pas"));
    let arrow = failed(
        &session,
        "add_canvas_arrow",
        json!({ "path": "board.canvas", "from": "a", "to": "w" }),
    );
    assert!(arrow.contains("« w » n'existe pas"));
    assert_eq!(text(&session), file);
}

#[test]
fn removing_a_card_removes_its_hidden_arrow_and_keeps_the_unknown_card() {
    let (session, _) = with_unknown();
    let removed = done(
        &session,
        "remove_canvas_card",
        json!({ "path": "board.canvas", "id": "a" }),
    );
    assert_eq!(removed["removed_arrows"], json!(["e2"]));
    assert_eq!(text(&session), written(&[WIDGET, B], &[]));
}

#[test]
fn a_group_added_by_a_tool_goes_to_the_back_without_moving_the_unknown_card() {
    let (session, _) = with_unknown();
    let added = done(
        &session,
        "add_canvas_group",
        json!({ "path": "board.canvas", "cards": ["a"], "label": "G" }),
    );
    let written = text(&session);
    let id = added["card"]["id"].as_str().unwrap();
    let at = |id: &str| written.find(&format!(r#""id":"{id}""#)).unwrap();
    assert!(at(id) < at("a"));
    assert!(at("a") < at("w"));
    assert!(at("w") < at("b"));
}

#[test]
fn a_null_in_an_optional_field_is_read_as_absent_by_the_tools() {
    let node =
        r#"{"id":"a","type":"text","text":"Un","x":0,"y":0,"width":100,"height":50,"color":null}"#;
    let session = opened(&[("board.canvas", &format!(r#"{{"nodes":[{node}]}}"#))]);
    let tools = session.open_tools(super::tests::notes_workspace()).unwrap();
    let read = super::tests::found(
        &session,
        tools.key().as_str(),
        "read_canvas",
        json!({ "path": "board.canvas" }),
    );
    assert_eq!(read["cards"][0]["color"], json!(null));
    assert!(read["cards"][0].get("other_color").is_none());
}
