//! Les pièces jointes et les adresses ouvertes depuis une note, appelées comme le fait l'interface.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::workspace_window::{call, error_message, ok, window};

use api::AttachedFile;
use serde_json::json;
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/index.ts");

fn opened_with(notes: &[(&str, &str)]) -> WebviewWindow<MockRuntime> {
    let window = window(notes);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    window
}

/// `content` en base64 : les octets d'un fichier ne voyagent jamais en corps brut.
const PNG_BASE64: &str = "iVBORw==";

#[test]
fn a_dropped_file_is_attached_under_its_name_whatever_way_the_webview_carries_it() {
    let window = opened_with(&[("Voyages/été.md", "# Été")]);
    // Arguments JSON ordinaires : ils arrivent pareil par `ipc://` et par le repli `postMessage`.
    let attached: AttachedFile = ok(call(
        &window,
        "attach_file",
        json!({
            "note": "Voyages/été.md",
            "fileName": "billet d'avion.pdf",
            "content": PNG_BASE64,
        }),
    ));
    assert_eq!(
        attached.markdown,
        "[billet d'avion.pdf](été.assets/billet%20d'avion.pdf)"
    );
    assert!(BRIDGE_SOURCE.contains("\"attach_file\", {"));
    assert!(!BRIDGE_SOURCE.contains("headers"));
}

#[test]
fn a_pasted_image_is_named_after_the_moment() {
    let window = opened_with(&[("a.md", "# A")]);
    let attached: AttachedFile = ok(call(
        &window,
        "attach_file",
        json!({ "note": "a.md", "mediaType": "image/png", "content": PNG_BASE64 }),
    ));
    assert_eq!(attached.markdown, "![](a.assets/image-2026-11-16-1830.png)");
}

#[test]
fn an_incomplete_attachment_is_refused() {
    let window = opened_with(&[("a.md", "# A")]);
    let refused = "le fichier à joindre n'a pas été reçu en entier";
    for content in ["pas du base64 !", "", "iVBOR"] {
        let broken = call(
            &window,
            "attach_file",
            json!({ "note": "a.md", "mediaType": "image/png", "content": content }),
        );
        assert_eq!(error_message(broken), refused);
    }
    let no_name = call(
        &window,
        "attach_file",
        json!({ "note": "a.md", "content": PNG_BASE64 }),
    );
    assert_eq!(error_message(no_name), refused);
}

#[test]
fn only_web_addresses_and_attachments_of_the_note_can_be_opened() {
    let window = opened_with(&[("a.md", "# A")]);
    let elsewhere = call(
        &window,
        "open_link_target",
        json!({ "path": "a.md", "target": "../../etc/passwd" }),
    );
    assert_eq!(
        error_message(elsewhere),
        "« ../../etc/passwd » n'est pas une pièce jointe de la note"
    );
    let missing = call(
        &window,
        "open_link_target",
        json!({ "path": "a.md", "target": "a.assets/absent.pdf" }),
    );
    assert_eq!(
        error_message(missing),
        "la pièce jointe « absent.pdf » est introuvable"
    );
}
