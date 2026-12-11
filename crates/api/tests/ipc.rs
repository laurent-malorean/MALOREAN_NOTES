//! Les commandes, appelées comme le fait l'interface : nom, arguments JSON, réponse JSON.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

mod common;
use std::sync::Arc;

use api::commands::{WORKSPACE_CHANGED_EVENT, invoke_handler};
use api::{
    NoteContent, NoteListItem, SaveResult, SavedNote, Session, WorkspaceChanged, WorkspaceInfo,
    WorkspaceItem,
};
use application::testing::{
    FakeOpener, FakePreferences, FakeWatcher, FixedClock, InMemoryNoteStore,
};
use application::{
    Preferences, Workspace, WorkspaceChange, WorkspaceLocation, WorkspaceName, WorkspaceWatcher,
    Workspaces,
};
use domain::NotePath;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{Listener, Manager, WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../ui/src/bridge/index.ts");

/// Une fenêtre simulée, branchée sur un espace de travail en mémoire déjà rouvrable.
fn window(notes: &[(&str, &str)]) -> WebviewWindow<MockRuntime> {
    window_watched_by(notes, Arc::new(FakeWatcher::default()))
}

/// La même fenêtre, dont l'espace de travail est surveillée par `watcher`.
fn window_watched_by(
    notes: &[(&str, &str)],
    watcher: Arc<FakeWatcher>,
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
    .with_watcher(watcher as Arc<dyn WorkspaceWatcher>);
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
    call_from(window, "tauri://localhost", command, args)
}

fn call_from(
    window: &WebviewWindow<MockRuntime>,
    origin: &str,
    command: &str,
    args: Value,
) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: origin.parse().unwrap(),
        body: InvokeBody::Json(args),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request)
        .map(|body| body.deserialize::<Value>().unwrap())
        .map_err(common::as_shown)
}

fn ok<T: DeserializeOwned>(result: Result<Value, Value>) -> T {
    serde_json::from_value(result.unwrap()).unwrap()
}

fn error_message(result: Result<Value, Value>) -> String {
    result.unwrap_err()["message"]
        .as_str()
        .unwrap_or_default()
        .to_owned()
}

#[test]
fn nothing_can_be_listed_before_a_workspace_is_open() {
    let window = window(&[]);
    assert_eq!(
        error_message(call(
            &window,
            "list_notes",
            json!({ "folder": "", "order": "modified" })
        )),
        "aucun espace de travail n'est ouvert"
    );
}

#[test]
fn the_last_workspace_is_reopened_then_listed() {
    let window = window(&[("a.md", "# Alpha")]);
    let workspace: Option<WorkspaceInfo> = ok(call(&window, "reopen_last_workspace", json!({})));
    assert_eq!(workspace.map(|l| l.name), Some("Notes".into()));
    let notes: Vec<NoteListItem> = ok(call(
        &window,
        "list_notes",
        json!({ "folder": "", "order": "modified" }),
    ));
    assert_eq!(
        notes.iter().map(|n| n.title.as_str()).collect::<Vec<_>>(),
        ["Alpha"]
    );
}

#[test]
fn a_note_is_read_with_the_argument_names_used_by_the_interface() {
    let window = window(&[("a.md", "# Alpha\ntexte")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let note: NoteContent = ok(call(&window, "read_note", json!({ "path": "a.md" })));
    assert_eq!(note.content, "# Alpha\ntexte");
}

#[test]
fn saving_a_new_title_renames_the_file() {
    let window = window(&[("a.md", "# Alpha")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let read: NoteContent = ok(call(&window, "read_note", json!({ "path": "a.md" })));
    let saved: SaveResult = ok(call(
        &window,
        "save_note",
        json!({ "path": "a.md", "content": "# Bêta", "fingerprint": read.fingerprint }),
    ));
    assert_eq!(saved.path, "beta.md");
    assert_eq!(saved.conflict_copy, None);
}

#[test]
fn saving_over_a_version_changed_elsewhere_keeps_it_in_a_conflict_copy() {
    let window = window(&[("a.md", "# Alpha\nailleurs")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let saved: SaveResult = ok(call(
        &window,
        "save_note",
        json!({ "path": "a.md", "content": "# Alpha\nici", "fingerprint": "cbf29ce484222325" }),
    ));
    assert_eq!(
        saved.conflict_copy.as_deref(),
        Some("a (conflit 2026-11-16 18h30).md")
    );
}

#[test]
fn changes_made_outside_the_app_reach_the_interface_as_an_event() {
    let watcher = Arc::new(FakeWatcher::default());
    let window = window_watched_by(&[], Arc::clone(&watcher));
    let (sender, received) = std::sync::mpsc::channel();
    window
        .app_handle()
        .listen_any(WORKSPACE_CHANGED_EVENT, move |event| {
            let _sent = sender.send(event.payload().to_owned());
        });
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    watcher.announce(WorkspaceChange {
        notes: vec![NotePath::parse("Travail/lundi.md").unwrap()],
    });
    let payload = received
        .recv_timeout(application::testing::waiting::WAITING_LIMIT)
        .unwrap();
    let change: WorkspaceChanged = serde_json::from_str(&payload).unwrap();
    assert_eq!(change.notes, ["Travail/lundi.md"]);
    assert!(BRIDGE_SOURCE.contains(&format!("\"{WORKSPACE_CHANGED_EVENT}\"")));
}

#[test]
fn a_created_note_is_untitled() {
    let window = window(&[]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let created: SavedNote = ok(call(
        &window,
        "create_note",
        json!({ "folder": "", "order": "modified" }),
    ));
    assert_eq!(created.path, "sans-titre.md");
}

#[test]
fn the_daily_note_is_asked_with_the_argument_names_used_by_the_interface() {
    let window = window(&[]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let args = json!({ "journal": "Journal", "template": null });
    let created: SavedNote = ok(call(&window, "create_daily_note", args));
    assert_eq!(created.path, "Journal/2026-11-16.md");
}

#[test]
fn a_dangerous_name_sent_by_the_interface_is_refused() {
    let window = window(&[]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let error = error_message(call(
        &window,
        "read_note",
        json!({ "path": "../secret.md" }),
    ));
    assert_eq!(error, "nom de note invalide : « ../secret.md »");
}

#[test]
fn a_missing_argument_is_refused() {
    let window = window(&[]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    assert!(call(&window, "read_note", json!({})).is_err());
}

#[test]
fn every_command_called_by_the_interface_exists() {
    let window = window(&[]);
    let called: Vec<&str> = BRIDGE_SOURCE
        .split("invoke<")
        .skip(1)
        .filter_map(|rest| rest.split('"').nth(1))
        .collect();
    assert!(called.len() >= 6, "commandes trouvées : {called:?}");
    for command in called
        .into_iter()
        // Ces deux commandes ouvrent une fenêtre ou les réglages du Mac : le simulateur n'a pas de quoi.
        .filter(|c| {
            !matches!(
                *c,
                "choose_workspace_folder" | "open_voice_privacy_settings"
            )
        })
    {
        let result = call(&window, command, json!({}));
        let message = result.err().map(|e| e.to_string()).unwrap_or_default();
        assert!(!message.contains("not found"), "{command} : {message}");
    }
}

#[test]
fn a_page_from_the_internet_cannot_call_any_command() {
    let window = window(&[("a.md", "# Alpha")]);
    let result = call_from(
        &window,
        "https://site-malveillant.example",
        "reopen_last_workspace",
        json!({}),
    );
    assert!(result.unwrap_err().to_string().contains("not allowed"));
}

#[test]
fn the_window_can_load_the_files_of_the_open_workspace_only() {
    let window = window(&[]);
    let scope = window.asset_protocol_scope();
    let image = "/Users/moi/Notes/voyage.assets/mer.png";
    assert!(!scope.is_allowed(image));
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    assert!(scope.is_allowed(image));
    assert!(!scope.is_allowed("/Users/moi/Documents/secret.png"));
}

#[test]
fn workspaces_are_handled_by_name_with_the_argument_names_used_by_the_interface() {
    let window = window(&[]);
    let scope = window.asset_protocol_scope();
    let added: WorkspaceInfo = ok(call(
        &window,
        "add_workspace",
        json!({ "name": "Travail", "folder": "/Users/moi/Travail" }),
    ));
    assert_eq!(added.name, "Travail");
    assert!(scope.is_allowed("/Users/moi/Travail/a.assets/b.png"));
    let kept: String = ok(call(
        &window,
        "rename_workspace",
        json!({ "name": "Travail", "newName": "Bureau" }),
    ));
    assert_eq!(kept, "Bureau");
    let opened: WorkspaceInfo = ok(call(&window, "open_workspace", json!({ "name": "Notes" })));
    assert_eq!(opened.path, "/Users/moi/Notes");
    call(&window, "remove_workspace", json!({ "name": "Bureau" })).unwrap();
    let listed: Vec<WorkspaceItem> = ok(call(&window, "list_workspaces", json!({})));
    let names: Vec<_> = listed.iter().map(|w| (w.name.as_str(), w.active)).collect();
    assert_eq!(names, [("Notes", true)]);
}

#[test]
fn the_interface_pins_and_unpins_a_note_by_its_path() {
    let window = window(&[("a.md", "# Alpha"), ("b.md", "# Bêta")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let pinned: NoteContent = ok(call(&window, "pin_note", json!({ "path": "a.md" })));
    assert_eq!(pinned.content, "---\npinned: true\n---\n# Alpha");
    let notes: Vec<NoteListItem> = ok(call(
        &window,
        "list_notes",
        json!({ "folder": "", "order": "modified" }),
    ));
    assert_eq!(
        notes
            .iter()
            .map(|n| (n.path.as_str(), n.pinned))
            .collect::<Vec<_>>(),
        [("a.md", true), ("b.md", false)]
    );
    let unpinned: NoteContent = ok(call(&window, "unpin_note", json!({ "path": "a.md" })));
    assert_eq!(unpinned.content, "# Alpha");
}
