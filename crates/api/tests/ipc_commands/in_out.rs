//! Les commandes de l'IN/OUT, appelées comme le fait l'interface : les noms des commandes et des
//! arguments, les champs en `camelCase`. L'horloge des tests est arrêtée en novembre 2026.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::workspace_window::{call, error_message, ok, window};

use api::{InOutItem, InOutSettingsItem, SavedNote};
use serde_json::{Value, json};
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

fn opened() -> WebviewWindow<MockRuntime> {
    let window = window(&[]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    window
}

fn activate(window: &WebviewWindow<MockRuntime>) {
    call(
        window,
        "set_in_out_settings",
        json!({ "settings": { "active": true, "weights": { "small": 1, "medium": 3, "large": 10 } } }),
    )
    .unwrap();
}

fn draft(title: &str, kind: &str, month: u32) -> Value {
    json!({
        "title": title, "kind": kind, "size": "medium", "month": month, "year": 2026,
        "link": "Article", "text": "Notes.",
    })
}

#[test]
fn the_settings_start_inactive_with_the_default_weights_then_are_chosen() {
    let window = opened();
    let settings: InOutSettingsItem = ok(call(&window, "in_out_settings", json!({})));
    assert!(!settings.active);
    assert_eq!(
        serde_json::to_value(settings).unwrap()["weights"],
        json!({ "small": 1, "medium": 3, "large": 10 })
    );
    let chosen = json!({ "active": true, "weights": { "small": 2, "medium": 4, "large": 100 } });
    call(
        &window,
        "set_in_out_settings",
        json!({ "settings": chosen }),
    )
    .unwrap();
    assert_eq!(call(&window, "in_out_settings", json!({})).unwrap(), chosen);
    let refused = json!({ "active": true, "weights": { "small": 0, "medium": 4, "large": 100 } });
    assert!(
        call(
            &window,
            "set_in_out_settings",
            json!({ "settings": refused })
        )
        .is_err()
    );
}

#[test]
fn an_inactive_in_out_refuses_reading_and_adding() {
    let window = opened();
    let read = call(
        &window,
        "read_in_out",
        json!({ "period": { "kind": "rolling", "months": 3 } }),
    );
    assert_eq!(
        error_message(read),
        "L'IN/OUT n'est pas activé dans cet espace de travail."
    );
    assert!(
        call(
            &window,
            "add_in_or_out",
            json!({ "draft": draft("Lire", "in", 11) })
        )
        .is_err()
    );
}

#[test]
fn an_in_is_added_then_read_with_its_figures() {
    let window = opened();
    activate(&window);
    let added: SavedNote = ok(call(
        &window,
        "add_in_or_out",
        json!({ "draft": draft("Lire un livre", "in", 11) }),
    ));
    assert_eq!(added.path, "in-out/lire-un-livre.md");
    let read: InOutItem = ok(call(&window, "read_in_out", json!({ "period": null })));
    assert_eq!((read.current_year, read.current_month), (2026, 11));
    assert_eq!(read.total.points_in, 3);
    assert_eq!(read.total.percent_in, Some(100));
    assert_eq!(read.months.len(), 12);
    assert!(read.months[11].future);
    let shown = serde_json::to_value(&read.entries[0]).unwrap();
    assert_eq!(
        shown,
        json!({
            "path": "in-out/lire-un-livre.md", "title": "Lire un livre", "kind": "in",
            "size": "medium", "month": 11, "year": 2026, "link": "Article", "text": "Notes.",
            "points": 3,
        })
    );
}

#[test]
fn an_in_is_changed_then_put_in_the_trash_and_restored() {
    let window = opened();
    activate(&window);
    let added: SavedNote = ok(call(
        &window,
        "add_in_or_out",
        json!({ "draft": draft("Lire un livre", "in", 11) }),
    ));
    call(
        &window,
        "change_in_or_out",
        json!({ "path": added.path, "draft": draft("Écrire", "out", 10) }),
    )
    .unwrap();
    let read: InOutItem = ok(call(
        &window,
        "read_in_out",
        json!({ "period": { "kind": "rolling", "months": 3 } }),
    ));
    assert_eq!(read.total.points_out, 3);
    assert_eq!(read.entries[0].title, "Écrire");
    let future = call(
        &window,
        "change_in_or_out",
        json!({ "path": added.path, "draft": draft("Écrire", "out", 12) }),
    );
    assert_eq!(error_message(future), "Un mois futur est refusé.");
    let mut draft_too_old = draft("Écrire", "out", 12);
    draft_too_old["year"] = json!(1899);
    let too_old = call(
        &window,
        "change_in_or_out",
        json!({ "path": added.path, "draft": draft_too_old }),
    );
    assert_eq!(error_message(too_old), "Un mois d'avant 1900 est refusé.");
    let trashed: String = ok(call(
        &window,
        "delete_in_or_out",
        json!({ "path": added.path }),
    ));
    let restored: SavedNote = ok(call(&window, "restore_note", json!({ "path": trashed })));
    assert_eq!(restored.path, "in-out/lire-un-livre.md");
}

#[test]
fn a_wrong_period_is_refused() {
    let window = opened();
    activate(&window);
    assert!(
        call(
            &window,
            "read_in_out",
            json!({ "period": { "kind": "rolling", "months": 4 } }),
        )
        .is_err()
    );
    assert!(
        call(
            &window,
            "read_in_out",
            json!({ "period": { "kind": "year", "year": 26 } }),
        )
        .is_err()
    );
}
