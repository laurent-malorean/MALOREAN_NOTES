//! Les commandes de l'Inbox, appelées comme le fait l'interface : les noms des commandes et des
//! arguments, les champs en `camelCase`. L'horloge des tests est arrêtée le 16 novembre 2026 à 18h30.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::workspace_window::{call, error_message, ok, window};

use api::{InboxItemItem, InboxSettingsItem, InboxViewItem, SavedNote};
use serde_json::json;
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

fn opened() -> WebviewWindow<MockRuntime> {
    let window = window(&[("voyage.md", "# Voyage\n")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    window
}

fn activate(window: &WebviewWindow<MockRuntime>) {
    call(
        window,
        "set_inbox_settings",
        json!({ "settings": { "active": true } }),
    )
    .unwrap();
}

#[test]
fn the_settings_start_inactive_then_are_chosen() {
    let window = opened();
    let settings: InboxSettingsItem = ok(call(&window, "inbox_settings", json!({})));
    assert!(!settings.active);
    activate(&window);
    assert_eq!(
        call(&window, "inbox_settings", json!({})).unwrap(),
        json!({ "active": true })
    );
}

#[test]
fn an_inactive_inbox_refuses_everything() {
    let window = opened();
    let inactive = "L'Inbox n'est pas activée dans cet espace de travail.";
    for (command, arguments) in [
        ("read_inbox", json!({})),
        ("count_inbox", json!({})),
        ("read_inbox_item", json!({ "path": "inbox/a.md" })),
        ("add_text_to_inbox", json!({ "text": "a", "pasted": false })),
        (
            "change_inbox_text",
            json!({ "path": "inbox/a.md", "text": "b" }),
        ),
        ("delete_inbox_item", json!({ "path": "inbox/a.md" })),
        (
            "paste_inbox_item",
            json!({ "path": "inbox/a.md", "into": "voyage.md" }),
        ),
    ] {
        assert_eq!(
            error_message(call(&window, command, arguments)),
            inactive,
            "{command}"
        );
    }
}

/// L'Inbox activée, avec un texte ajouté ; rend la fenêtre et le chemin de l'élément.
fn with_a_text() -> (WebviewWindow<MockRuntime>, String) {
    let window = opened();
    activate(&window);
    let added: SavedNote = ok(call(
        &window,
        "add_text_to_inbox",
        json!({ "text": "Rappeler Paul", "pasted": false }),
    ));
    (window, added.path)
}

#[test]
fn an_added_text_is_counted_and_read_in_its_week() {
    let (window, path) = with_a_text();
    assert_eq!(path, "inbox/2026-11-16-1830.md");
    let count: u32 = ok(call(&window, "count_inbox", json!({})));
    assert_eq!(count, 1);
    let view = call(&window, "read_inbox", json!({})).unwrap();
    assert_eq!(view["count"], 1);
    assert_eq!(view["weeks"][0]["year"], 2026);
    assert_eq!(view["weeks"][0]["number"], 47);
    let item = &view["weeks"][0]["items"][0];
    assert_eq!(item["kind"], "text");
    assert_eq!(item["added"], "2026-11-16T18:30");
    assert_eq!(item["preview"], json!(["Rappeler Paul"]));
    assert_eq!(item["fileName"], json!(null));
    let _: InboxViewItem = ok(Ok(view));
}

#[test]
fn a_changed_text_is_pasted_into_a_note_and_leaves_the_inbox() {
    let (window, path) = with_a_text();
    call(
        &window,
        "change_inbox_text",
        json!({ "path": path, "text": "Rappeler Paul demain" }),
    )
    .unwrap();
    let read: InboxItemItem = ok(call(&window, "read_inbox_item", json!({ "path": path })));
    assert_eq!(read.text.as_deref(), Some("Rappeler Paul demain"));
    let pasted = call(
        &window,
        "paste_inbox_item",
        json!({ "path": path, "into": "voyage.md" }),
    )
    .unwrap();
    assert_eq!(pasted, "Rappeler Paul demain");
    assert_eq!(call(&window, "count_inbox", json!({})).unwrap(), 0);
}

#[test]
fn a_pasted_address_is_a_web_address_and_a_deleted_item_goes_to_the_trash() {
    let window = opened();
    activate(&window);
    let added: SavedNote = ok(call(
        &window,
        "add_text_to_inbox",
        json!({ "text": "https://a.org", "pasted": true }),
    ));
    let read = call(&window, "read_inbox_item", json!({ "path": added.path })).unwrap();
    assert_eq!(read["kind"], "webAddress");
    assert_eq!(read["address"], "https://a.org");
    let trashed = call(&window, "delete_inbox_item", json!({ "path": added.path })).unwrap();
    assert!(
        trashed.as_str().unwrap().contains("2026-11-16-1830"),
        "{trashed}"
    );
    assert_eq!(
        error_message(call(
            &window,
            "read_inbox_item",
            json!({ "path": added.path })
        )),
        "Cet élément n'est plus dans l'Inbox."
    );
}

#[test]
fn a_file_arrives_in_base64_by_its_name_or_its_type() {
    let window = opened();
    activate(&window);
    let image: SavedNote = ok(call(
        &window,
        "add_file_to_inbox",
        json!({ "fileName": "vue.png", "content": "UE5H" }),
    ));
    let read = call(&window, "read_inbox_item", json!({ "path": image.path })).unwrap();
    assert_eq!(read["kind"], "image");
    assert_eq!(read["file"], "inbox/2026-11-16-1830.assets/vue.png");
    assert_eq!(read["fileName"], "vue.png");
    let pasted: SavedNote = ok(call(
        &window,
        "add_file_to_inbox",
        json!({ "mediaType": "application/pdf", "content": "UERG" }),
    ));
    let pdf = call(&window, "read_inbox_item", json!({ "path": pasted.path })).unwrap();
    assert_eq!(pdf["kind"], "pdf");
    assert_eq!(
        error_message(call(
            &window,
            "add_file_to_inbox",
            json!({ "fileName": "a.zip", "content": "UE5H" })
        )),
        "« a.zip » est refusé : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), les PDF et les fichiers .txt et .md."
    );
    assert!(call(&window, "add_file_to_inbox", json!({ "content": "UE5H" })).is_err());
    assert!(
        call(
            &window,
            "add_file_to_inbox",
            json!({ "fileName": "a.png", "content": "pas du base64" })
        )
        .is_err()
    );
    let markdown = call(
        &window,
        "paste_inbox_item",
        json!({ "path": image.path, "into": "voyage.md" }),
    )
    .unwrap();
    assert_eq!(markdown, "![](voyage.assets/vue.png)");
}
