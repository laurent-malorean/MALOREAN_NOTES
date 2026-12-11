//! Les commandes de l'export, appelées comme le fait l'interface : nom, arguments JSON.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

mod common;

use std::sync::Arc;

use api::Session;
use api::commands::invoke_handler;
use application::testing::{
    FakeOpener, FakePreferences, FixedClock, InMemoryClipboard, InMemoryExportStore,
    InMemoryNoteStore,
};
use application::{Preferences, Workspace, WorkspaceLocation, WorkspaceName, Workspaces};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../ui/src/bridge/index.ts");

/// Une fenêtre simulée sur un espace de travail en mémoire, dont les exports vont dans `exports`.
fn window(notes: &[(&str, &str)], exports: Arc<InMemoryExportStore>) -> WebviewWindow<MockRuntime> {
    window_with_chosen(notes, exports, &[])
}

/// La même fenêtre, où l'utilisateur a déjà choisi les fichiers `chosen` dans la fenêtre
/// d'enregistrement du Mac.
fn window_with_chosen(
    notes: &[(&str, &str)],
    exports: Arc<InMemoryExportStore>,
    chosen: &[&str],
) -> WebviewWindow<MockRuntime> {
    let preferences = FakePreferences::default();
    let first = Workspace {
        name: WorkspaceName::new("Notes").unwrap(),
        location: WorkspaceLocation::new("/Users/moi/Notes").unwrap(),
    };
    preferences
        .save_workspaces(&Workspaces::default().added(first).unwrap())
        .unwrap();
    let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(notes)));
    let session = Session::new(
        Arc::new(opener),
        Arc::new(preferences),
        Arc::new(FixedClock::default()),
    )
    .with_exports(exports);
    for file in chosen {
        session
            .chosen_export(Some(std::path::Path::new(file)))
            .unwrap();
    }
    let app = mock_builder()
        .manage(Arc::new(session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap()
}

fn call(window: &WebviewWindow<MockRuntime>, command: &str, args: Value) -> Result<Value, Value> {
    send(window, command, InvokeBody::Json(args), &[])
}

/// Envoie une commande comme l'interface : un corps, et des en-têtes encodés comme une adresse.
fn send(
    window: &WebviewWindow<MockRuntime>,
    command: &str,
    body: InvokeBody,
    headers: &[(&str, &str)],
) -> Result<Value, Value> {
    let mut map = tauri::http::HeaderMap::new();
    for (name, value) in headers {
        map.insert(
            tauri::http::HeaderName::from_bytes(name.as_bytes()).unwrap(),
            value.parse().unwrap(),
        );
    }
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body,
        headers: map,
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request)
        .map(|body| body.deserialize::<Value>().unwrap())
        .map_err(common::as_shown)
}

#[test]
fn a_note_is_exported_in_markdown_with_the_argument_names_used_by_the_interface() {
    let exports = Arc::new(InMemoryExportStore::default());
    let window = window_with_chosen(
        &[("a.md", "# Alpha\ntexte")],
        Arc::clone(&exports),
        &["/Users/moi/Documents/Alpha.md"],
    );
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let args = json!({ "path": "a.md", "destination": "/Users/moi/Documents/Alpha.md" });
    call(&window, "export_markdown", args).unwrap();
    assert_eq!(
        exports.file("/Users/moi/Documents/Alpha.md"),
        Some(b"# Alpha\ntexte".to_vec())
    );
    assert!(BRIDGE_SOURCE.contains("\"export_markdown\", { path, destination }"));
}

#[test]
fn an_export_to_a_file_the_user_did_not_choose_is_refused_by_the_three_commands() {
    let exports = Arc::new(InMemoryExportStore::default());
    let window = window_with_chosen(
        &[("a.md", "# Alpha")],
        Arc::clone(&exports),
        &["/Users/moi/Documents/Alpha.md"],
    );
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let elsewhere = "/Users/moi/Library/LaunchAgents/x.plist";
    let said = "n'a pas été choisi dans la fenêtre d'enregistrement : rien n'est écrit";
    for (command, args) in [
        (
            "export_markdown",
            json!({ "path": "a.md", "destination": elsewhere }),
        ),
        (
            "export_image",
            json!({ "destination": elsewhere, "png": "iVBORw==" }),
        ),
        ("export_pdf", json!({ "destination": elsewhere })),
    ] {
        let refused = call(&window, command, args).unwrap_err();
        assert!(
            refused["message"].as_str().unwrap().ends_with(said),
            "{command}"
        );
    }
    assert_eq!(exports.file(elsewhere), None);
}

#[test]
fn a_pdf_is_refused_outside_a_complete_path() {
    let window = window(&[], Arc::new(InMemoryExportStore::default()));
    let refused = call(&window, "export_pdf", json!({ "destination": "Alpha.pdf" }));
    assert_eq!(
        refused.unwrap_err()["message"],
        "emplacement d'export invalide : « Alpha.pdf »"
    );
    assert!(BRIDGE_SOURCE.contains("\"export_pdf\", { destination }"));
    assert!(BRIDGE_SOURCE.contains("\"choose_export_file\", { title, format, folder, near }"));
}

#[test]
fn printing_asks_the_window_for_its_print_panel() {
    let window = window(&[], Arc::new(InMemoryExportStore::default()));
    // Le simulateur de Tauri n'a pas de WebKit : l'interface n'est jamais imprimée, et le dit.
    // Hors macOS (jamais livré, seulement la mutation de nuit, fiche 0184) : l'impression n'existe pas.
    let said = if cfg!(target_os = "macos") {
        "erreur interne"
    } else {
        "l'impression n'a pas pu commencer : l'impression n'existe que sur macOS"
    };
    let refused = call(&window, "print_page", json!({}));
    assert!(
        refused.unwrap_err()["message"]
            .as_str()
            .unwrap()
            .starts_with(said)
    );
    assert!(BRIDGE_SOURCE.contains("invoke<null>(\"print_page\")"));
}

#[test]
fn copying_puts_the_html_and_the_plain_text_or_the_markdown_on_the_clipboard() {
    let clipboard = Arc::new(InMemoryClipboard::default());
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    )
    .with_clipboard(Arc::clone(&clipboard) as _);
    let app = mock_builder()
        .manage(Arc::new(session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap();
    let args = json!({ "html": "<p><em>Été</em></p>", "text": "Été" });
    call(&window, "copy_rich_text", args).unwrap();
    assert_eq!(
        clipboard.copied(),
        Some((Some("<p><em>Été</em></p>".to_owned()), "Été".to_owned()))
    );
    assert!(BRIDGE_SOURCE.contains("\"copy_rich_text\", { html, text }"));
    call(
        &window,
        "copy_plain_text",
        json!({ "text": "# Été\n\n*là*\n" }),
    )
    .unwrap();
    assert_eq!(
        clipboard.copied(),
        Some((None, "# Été\n\n*là*\n".to_owned()))
    );
    assert!(BRIDGE_SOURCE.contains("\"copy_plain_text\", { text }"));
    assert_eq!(
        call(&window, "clipboard_plain_text", json!({})).unwrap(),
        json!("# Été\n\n*là*\n")
    );
    assert!(BRIDGE_SOURCE.contains("\"clipboard_plain_text\""));
}

#[test]
fn copying_without_a_clipboard_says_so() {
    let window = window(&[], Arc::new(InMemoryExportStore::default()));
    let refused = call(&window, "copy_rich_text", json!({ "html": "", "text": "" }));
    assert_eq!(
        refused.unwrap_err()["message"],
        "le presse-papiers n'est pas disponible"
    );
    let refused = call(&window, "copy_plain_text", json!({ "text": "" }));
    assert_eq!(
        refused.unwrap_err()["message"],
        "le presse-papiers n'est pas disponible"
    );
    let refused = call(&window, "clipboard_plain_text", json!({}));
    assert_eq!(
        refused.unwrap_err()["message"],
        "le presse-papiers n'est pas disponible"
    );
}

#[test]
fn an_image_is_written_to_its_destination_whatever_way_the_webview_carries_it() {
    let exports = Arc::new(InMemoryExportStore::default());
    let window = window_with_chosen(
        &[],
        Arc::clone(&exports),
        &["/Users/moi/Documents/Carte été.png"],
    );
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    // Les arguments sont du JSON ordinaire : ils arrivent pareil par le protocole `ipc://`
    // et par le repli `postMessage` de Tauri (où un corps brut deviendrait une liste JSON).
    let args = json!({ "destination": "/Users/moi/Documents/Carte été.png", "png": "iVBORw==" });
    call(&window, "export_image", args).unwrap();
    assert_eq!(
        exports.file("/Users/moi/Documents/Carte été.png"),
        Some(b"\x89PNG".to_vec())
    );
    assert!(BRIDGE_SOURCE.contains("\"export_image\", { destination, png: base64(png) }"));
}

#[test]
fn an_image_that_is_not_complete_is_refused_with_a_message() {
    let window = window(&[], Arc::new(InMemoryExportStore::default()));
    let message = "l'image à enregistrer n'a pas été reçue en entier";
    for png in ["pas du base64 !", "", "iVBOR"] {
        let refused = call(
            &window,
            "export_image",
            json!({ "destination": "/Carte.png", "png": png }),
        )
        .unwrap_err();
        assert_eq!(refused["message"], message);
    }
}
