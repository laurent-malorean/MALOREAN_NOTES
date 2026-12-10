//! Les commandes de la colonne Codex, appelées comme le fait l'interface (nom, arguments JSON en
//! camelCase), sur le faux Codex (fiche 0176) : modèles, tour, arrêt, déconnexion et connexion.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use api::Session;
use api::commands::invoke_handler;
use application::CodexModelInfo;
use application::testing::{FakeCodex, FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use domain::claude::{ClaudeEvent, ConversationId};
use domain::codex::{CodexEffort, CodexModel};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{Listener, WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/codex.ts");

/// Le temps laissé à un tour arrêté pour rendre la main : bien au-delà de ce qu'il lui faut.
const STOP_DELAY: Duration = Duration::from_secs(10);

/// L'intervalle entre deux regards sur un tour.
const STEP: Duration = Duration::from_millis(10);

/// Vrai dès que `done` l'est, ou faux après [`STOP_DELAY`].
fn within_delay(mut done: impl FnMut() -> bool) -> bool {
    let steps = STOP_DELAY.as_millis() / STEP.as_millis();
    done()
        || (0..steps).any(|_| {
            thread::sleep(STEP);
            done()
        })
}

/// Une fenêtre simulée sur un espace de travail ouvert, avec ce Codex.
fn window(codex: &Arc<FakeCodex>) -> (Arc<Session>, WebviewWindow<MockRuntime>) {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    )
    .with_codex(Arc::clone(codex) as Arc<dyn application::Codex>);
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    let session = Arc::new(session);
    let app = mock_builder()
        .manage(Arc::clone(&session))
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap();
    (session, window)
}

fn call(window: &WebviewWindow<MockRuntime>, command: &str, args: Value) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(args),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request)
        .map(|body| body.deserialize::<Value>().unwrap())
        .map_err(common::as_shown)
}

/// Les charges reçues par l'interface sous le nom d'événement `name`.
fn listened(window: &WebviewWindow<MockRuntime>, name: &str) -> Arc<Mutex<Vec<Value>>> {
    let received = Arc::new(Mutex::new(Vec::new()));
    let kept = Arc::clone(&received);
    window.listen_any(name, move |event| {
        kept.lock()
            .unwrap()
            .push(serde_json::from_str::<Value>(event.payload()).unwrap());
    });
    received
}

fn send(window: &WebviewWindow<MockRuntime>) -> Result<Value, Value> {
    call(
        window,
        "send_to_codex",
        json!({ "message": "Salut", "conversation": null, "settings": { "model": null, "effort": null }, "changesAllowed": false }),
    )
}

#[test]
fn the_models_of_codex_reach_the_interface() {
    let codex = Arc::new(
        FakeCodex::replaying(Vec::new()).with_models(vec![CodexModelInfo {
            model: CodexModel::new("gpt-6.1-sol").unwrap(),
            label: "GPT-6.1-Sol".to_owned(),
            efforts: vec![CodexEffort::Ultra],
        }]),
    );
    let (_, window) = window(&codex);
    let models = call(&window, "codex_models", json!({})).unwrap();
    assert_eq!(models[0]["id"], "gpt-6.1-sol");
    assert_eq!(models[0]["label"], "GPT-6.1-Sol");
    assert_eq!(models.as_array().unwrap().len(), 1);
    assert!(BRIDGE_SOURCE.contains("\"codex_models\""));
}

#[test]
fn each_event_of_a_turn_of_codex_reaches_the_interface_under_its_name() {
    let codex = Arc::new(FakeCodex::replaying(vec![
        ClaudeEvent::ConversationStarted(ConversationId::new("c1").unwrap()),
    ]));
    let (_, window) = window(&codex);
    let received = listened(&window, api::commands::codex::CODEX_EVENT);
    assert_eq!(send(&window), Ok(Value::Null));
    assert_eq!(codex.requests()[0].3, "Salut");
    assert_eq!(
        *received.lock().unwrap(),
        [json!({ "kind": "conversationStarted", "conversation": "c1" })]
    );
    for name in ["\"send_to_codex\"", "\"codex-event\""] {
        assert!(BRIDGE_SOURCE.contains(name), "{name} absent du pont");
    }
}

#[test]
fn a_running_turn_of_codex_stops_under_the_name_used_by_the_interface() {
    let codex = Arc::new(FakeCodex::hanging(Vec::new()));
    let (_, window) = window(&codex);
    std::thread::scope(|scope| {
        let running = scope.spawn(|| send(&window));
        within_delay(|| !codex.requests().is_empty() || running.is_finished());
        assert_eq!(codex.requests().len(), 1, "le tour n'a pas commencé");
        assert_eq!(call(&window, "stop_codex", json!({})), Ok(Value::Null));
        let stopped = within_delay(|| running.is_finished());
        // Le faux Codex est arrêté ici si la commande ne l'a pas fait, pour que le test finisse.
        application::Codex::stop(&*codex);
        assert!(stopped, "la commande n'a pas arrêté le tour");
        assert!(running.join().unwrap().is_err());
    });
    assert!(BRIDGE_SOURCE.contains("\"stop_codex\""));
}

#[test]
fn logging_out_and_in_goes_through_the_commands_of_the_interface() {
    let codex = Arc::new(FakeCodex::replaying(Vec::new()));
    let (_, window) = window(&codex);
    assert_eq!(
        call(&window, "log_out_of_codex", json!({})),
        Ok(Value::Null)
    );
    let status = call(&window, "codex_status", json!({})).unwrap();
    assert_eq!(status["kind"], "unavailable");
    let addresses = listened(&window, api::commands::codex::CODEX_SIGN_IN);
    assert_eq!(call(&window, "log_in_to_codex", json!({})), Ok(Value::Null));
    let status = call(&window, "codex_status", json!({})).unwrap();
    assert_eq!(status["kind"], "ready");
    assert_eq!(
        *addresses.lock().unwrap(),
        [json!(FakeCodex::SIGN_IN_ADDRESS)]
    );
    for name in [
        "\"log_out_of_codex\"",
        "\"log_in_to_codex\"",
        "\"codex-sign-in\"",
    ] {
        assert!(BRIDGE_SOURCE.contains(name), "{name} absent du pont");
    }
}
