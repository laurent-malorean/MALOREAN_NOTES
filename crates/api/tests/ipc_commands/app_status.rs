//! Les commandes de ce que l'application dit d'elle-même, appelées comme le fait l'interface (nom,
//! réponse JSON en camelCase) : les avertissements du moment et le dossier du journal technique
//! (fiche 0153), la version de l'application avec son commit (fiche 0165), l'état des composants et le diagnostic local (fiche 0169). L'ouverture du dossier
//! dans le Finder passe par un ouvreur que l'assemblage fournit (le plugin d'ouverture du Mac) : ici,
//! un double note le chemin demandé, rien ne s'ouvre vraiment.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::common;

use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use api::commands::app_status::{FinderOpening, TechnicalLogFolder};
use api::commands::invoke_handler;
use api::{AppBuildItem, Session};
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

const BRIDGE_SOURCE: &str = include_str!("../../../../ui/src/bridge/app-status.ts");

/// Une fenêtre simulée ; `preferences` : les préférences de la session ; `folder` : le dossier du journal.
fn window(preferences: FakePreferences, folder: Option<&str>) -> WebviewWindow<MockRuntime> {
    window_built(
        preferences,
        folder,
        AppBuildItem::new("1.2.3", Some("0aa67dc2e1ab"), false),
    )
}

/// La même, avec la version et le commit que l'assemblage a fixés à la compilation.
fn window_built(
    preferences: FakePreferences,
    folder: Option<&str>,
    build: AppBuildItem,
) -> WebviewWindow<MockRuntime> {
    window_opening(preferences, folder, build, FinderOpening::new(|_| Ok(())))
}

/// La même, avec l'ouvreur du Finder que l'assemblage donnerait à la commande d'ouverture.
fn window_opening(
    preferences: FakePreferences,
    folder: Option<&str>,
    build: AppBuildItem,
    opening: FinderOpening,
) -> WebviewWindow<MockRuntime> {
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::default()))),
        Arc::new(preferences),
        Arc::new(FixedClock::default()),
    );
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    let app = mock_builder()
        .manage(Arc::new(session))
        .manage(TechnicalLogFolder(folder.map(PathBuf::from)))
        .manage(build)
        .manage(opening)
        .invoke_handler(invoke_handler())
        .build(mock_context(noop_assets()))
        .unwrap();
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap()
}

fn call(window: &WebviewWindow<MockRuntime>, command: &str) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(json!({})),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    get_ipc_response(window, request)
        .map(|body| body.deserialize::<Value>().unwrap())
        .map_err(common::as_shown)
}

#[test]
fn a_clean_start_has_no_warning() {
    let window = window(FakePreferences::default(), None);
    assert_eq!(
        call(&window, "app_warnings").unwrap(),
        json!({ "indexToRebuild": false, "preferencesSetAside": false })
    );
}

#[test]
fn damaged_preferences_set_aside_are_a_warning() {
    let window = window(FakePreferences::default().with_set_aside(), None);
    assert_eq!(
        call(&window, "app_warnings").unwrap(),
        json!({ "indexToRebuild": false, "preferencesSetAside": true })
    );
}

#[test]
fn the_log_folder_is_given_as_the_finder_shows_it() {
    let window = window(
        FakePreferences::default(),
        Some("/Users/moi/Library/Application Support/MALOREAN Notes/logs"),
    );
    assert_eq!(
        call(&window, "technical_log_folder").unwrap(),
        json!("/Users/moi/Library/Application Support/MALOREAN Notes/logs")
    );
}

#[test]
fn a_silent_log_has_no_folder_and_says_so() {
    let window = window(FakePreferences::default(), None);
    assert_eq!(
        call(&window, "technical_log_folder").unwrap_err(),
        json!({ "message": "le journal technique n'est pas disponible" })
    );
}

/// Une fenêtre dont l'ouvreur note les chemins demandés, et ces chemins ; l'ouvreur répond `answer`.
fn window_that_records_openings(
    folder: Option<&str>,
    answer: Result<(), &'static str>,
) -> (WebviewWindow<MockRuntime>, Arc<Mutex<Vec<String>>>) {
    let asked = Arc::new(Mutex::new(Vec::new()));
    let noted = Arc::clone(&asked);
    let opening = FinderOpening::new(move |path| {
        noted.lock().unwrap().push(path.to_owned());
        answer.map_err(str::to_owned)
    });
    let build = AppBuildItem::new("1.2.3", None, false);
    let window = window_opening(FakePreferences::default(), folder, build, opening);
    (window, asked)
}

#[test]
fn opening_the_log_folder_asks_the_finder_for_that_folder() {
    let folder = "/Users/moi/Library/Application Support/MALOREAN Notes/logs";
    let (window, asked) = window_that_records_openings(Some(folder), Ok(()));
    assert_eq!(
        call(&window, "open_technical_log_folder").unwrap(),
        Value::Null
    );
    assert_eq!(*asked.lock().unwrap(), vec![folder.to_owned()]);
}

#[test]
fn a_finder_that_cannot_open_the_log_folder_gives_an_internal_error() {
    let (window, asked) = window_that_records_openings(Some("/logs"), Err("accès refusé"));
    assert_eq!(
        call(&window, "open_technical_log_folder").unwrap_err(),
        json!({ "message": "erreur interne : accès refusé" })
    );
    assert_eq!(asked.lock().unwrap().len(), 1);
}

#[test]
fn a_silent_log_opens_nothing_and_says_so() {
    let (window, asked) = window_that_records_openings(None, Ok(()));
    assert_eq!(
        call(&window, "open_technical_log_folder").unwrap_err(),
        json!({ "message": "le journal technique n'est pas disponible" })
    );
    assert!(asked.lock().unwrap().is_empty());
}

#[test]
fn the_finder_opening_is_named_in_a_debug_trace_without_its_closure() {
    assert_eq!(
        format!("{:?}", FinderOpening::new(|_| Ok(()))),
        "FinderOpening"
    );
}

fn build_answer(build: AppBuildItem) -> Value {
    call(
        &window_built(FakePreferences::default(), None, build),
        "app_build_info",
    )
    .unwrap()
}

#[test]
fn the_build_is_the_version_and_the_commit_fixed_at_compilation() {
    assert_eq!(
        build_answer(AppBuildItem::new("1.2.3", Some("0aa67dc2e1ab"), false)),
        json!({ "version": "1.2.3", "commit": "0aa67dc2e1ab", "modified": false })
    );
}

#[test]
fn a_build_with_uncommitted_changes_says_so() {
    assert_eq!(
        build_answer(AppBuildItem::new("0.1.0", Some("0aa67dc2e1ab"), true)),
        json!({ "version": "0.1.0", "commit": "0aa67dc2e1ab", "modified": true })
    );
}

#[test]
fn a_build_without_a_known_commit_has_none_rather_than_a_text() {
    assert_eq!(
        build_answer(AppBuildItem::new("0.1.0", None, false)),
        json!({ "version": "0.1.0", "commit": null, "modified": false })
    );
}

#[test]
fn the_components_health_names_every_component_with_a_status_and_a_reason() {
    let window = window(FakePreferences::default(), None);
    let answer = call(&window, "components_health").unwrap();
    let items = answer.as_array().unwrap();
    let components: Vec<&str> = items
        .iter()
        .map(|item| item["component"].as_str().unwrap())
        .collect();
    assert_eq!(
        components,
        [
            "workspace",
            "notes-index",
            "meaning-search",
            "app-tools",
            "technical-log",
            "preferences"
        ]
    );
    for item in items {
        assert!(item["status"].is_string() && item["reason"].is_string());
    }
}

#[test]
fn without_probes_the_tools_and_the_log_are_unknown_never_operational() {
    let window = window(FakePreferences::default(), None);
    let answer = call(&window, "components_health").unwrap();
    for item in answer.as_array().unwrap() {
        if item["component"] == "app-tools" || item["component"] == "technical-log" {
            assert_eq!(item["status"], "unknown");
            assert_eq!(item["reason"], "not-checkable");
        }
    }
}

#[test]
fn the_diagnostic_carries_the_build_and_nothing_of_the_workspace() {
    let window = window(FakePreferences::default(), None);
    let text = call(&window, "build_diagnostic").unwrap();
    let text = text.as_str().unwrap();
    assert!(text.contains("1.2.3"));
    assert!(text.contains("0aa67dc2e1ab"));
    assert!(!text.contains("/Users/moi"));
    assert!(text.starts_with("MALOREAN Notes diagnostic\n"));
    assert!(text.contains("workspaces: 1"));
}

#[test]
fn the_bridge_names_the_seven_commands() {
    for name in [
        "\"components_health\"",
        "\"build_diagnostic\"",
        "\"save_diagnostic\"",
        "\"app_build_info\"",
        "\"app_warnings\"",
        "\"technical_log_folder\"",
        "\"open_technical_log_folder\"",
    ] {
        assert!(BRIDGE_SOURCE.contains(name), "{name} absent du pont");
    }
}
