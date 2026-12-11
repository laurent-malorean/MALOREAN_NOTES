//! Les commandes que les fichiers du pont par sujet (annotations, Claude, favoris, Inbox, sens, saisie vocale) appellent
//! existent, comme `ipc.rs` le vérifie pour `index.ts`.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::sync::Arc;

use api::Session;
use api::commands::invoke_handler;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use application::{Preferences, Workspace, WorkspaceLocation, WorkspaceName, Workspaces};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

/// Les fichiers du pont par sujet, que `index.ts` réexporte (`ipc.rs` lit `index.ts` seul).
const SUBJECT_FILES: &str = concat!(
    include_str!("../../../../ui/src/bridge/annotations.ts"),
    include_str!("../../../../ui/src/bridge/claude.ts"),
    include_str!("../../../../ui/src/bridge/favorites.ts"),
    include_str!("../../../../ui/src/bridge/inbox.ts"),
    include_str!("../../../../ui/src/bridge/meaning.ts"),
    include_str!("../../../../ui/src/bridge/voice.ts"),
);

/// Une fenêtre simulée sur un espace de travail en mémoire, déjà rouvrable.
fn window(notes: &[(&str, &str)]) -> WebviewWindow<MockRuntime> {
    let preferences = FakePreferences::default();
    let first = Workspace {
        name: WorkspaceName::new("Notes").unwrap(),
        location: WorkspaceLocation::new("/Users/moi/Notes").unwrap(),
    };
    preferences
        .save_workspaces(&Workspaces::default().added(first).unwrap())
        .unwrap();
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(
            notes,
        )))),
        Arc::new(preferences),
        Arc::new(FixedClock::default()),
    );
    let app = mock_builder()
        .manage(Arc::new(session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap()
}

/// L'IPC tel qu'il part vers l'interface : une erreur est une clé de texte et ses paramètres.
fn call_raw(
    window: &WebviewWindow<MockRuntime>,
    command: &str,
    args: Value,
) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(args),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request).map(|body| body.deserialize::<Value>().unwrap())
}

#[test]
fn every_command_called_by_the_subject_files_exists() {
    let window = window(&[]);
    let called: Vec<&str> = SUBJECT_FILES
        .split("invoke<")
        .skip(1)
        .filter_map(|rest| rest.split('"').nth(1))
        .collect();
    assert!(called.len() >= 20, "commandes trouvées : {called:?}");
    for command in called
        .into_iter()
        // Cette commande ouvre les réglages du Mac : le simulateur n'a pas de quoi.
        .filter(|c| *c != "open_voice_privacy_settings")
    {
        let message = call_raw(&window, command, json!({}))
            .err()
            .map(|e| e.to_string())
            .unwrap_or_default();
        assert!(!message.contains("not found"), "{command} : {message}");
    }
}
