//! Les serveurs MCP extérieurs permis, gardés dans les préférences pour chaque assistant
//! (fiches 0105 et 0176) : jamais dans un espace de travail, survivant à un redémarrage.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use application::{Preferences, Workspace, WorkspaceLocation, WorkspaceName, Workspaces};
use domain::MeaningModel;
use domain::assistant::Assistant;
use domain::external_servers::ServerName;
use infrastructure::JsonPreferences;
use tempfile::TempDir;

fn one(name: &str, folder: &str) -> Workspaces {
    Workspaces::default()
        .added(Workspace {
            name: WorkspaceName::new(name).unwrap(),
            location: WorkspaceLocation::new(folder).unwrap(),
        })
        .unwrap()
}

/// Les préférences écrites dans un fichier qui contient `text`.
fn written(text: &str) -> (TempDir, JsonPreferences) {
    let dir = TempDir::new().unwrap();
    let file = dir.path().join("preferences.json");
    std::fs::write(&file, text).unwrap();
    (dir, JsonPreferences::new(file))
}

fn server(name: &str) -> ServerName {
    ServerName::new(name).unwrap()
}

#[test]
fn a_file_without_the_servers_field_allows_no_server_and_none_is_written_until_one_is_allowed() {
    let (dir, preferences) = written(
        r#"{ "workspaces": [{ "name": "Notes", "folder": "/Users/moi/Notes" }], "active": "Notes" }"#,
    );
    assert_eq!(
        preferences.allowed_servers(Assistant::ClaudeCode).unwrap(),
        []
    );
    preferences.save_meaning_model(MeaningModel::Large).unwrap();
    preferences.save_voice_language(Some("fr-FR")).unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(!text.contains("mcp"), "{text}");

    preferences
        .save_allowed_servers(
            Assistant::ClaudeCode,
            &[server("claude.ai Noota"), server("mon serveur")],
        )
        .unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(
        text.contains(r#""allowed_mcp_servers": ["#) && text.contains(r#""claude.ai Noota""#),
        "{text}"
    );
    preferences
        .save_allowed_servers(Assistant::ClaudeCode, &[])
        .unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(!text.contains("mcp"), "{text}");
}

#[test]
fn the_allowed_servers_survive_a_restart_and_an_illegible_name_is_forgotten() {
    let (dir, preferences) = written(
        r#"{ "allowed_mcp_servers": ["claude.ai Noota", "", "  ", "a\nb", " mon serveur "] }"#,
    );
    assert_eq!(
        preferences.allowed_servers(Assistant::ClaudeCode).unwrap(),
        [server("claude.ai Noota"), server("mon serveur")]
    );
    let file = dir.path().join("preferences.json");
    preferences
        .save_allowed_servers(Assistant::ClaudeCode, &[server("claude.ai Slack")])
        .unwrap();
    assert_eq!(
        JsonPreferences::new(file)
            .allowed_servers(Assistant::ClaudeCode)
            .unwrap(),
        [server("claude.ai Slack")]
    );
}

#[test]
fn the_allowed_servers_are_kept_when_the_workspaces_are_saved_and_never_written_in_one() {
    let (dir, preferences) = written(r#"{ "allowed_mcp_servers": ["claude.ai Noota"] }"#);
    preferences
        .save_workspaces(&one("Notes", "/Users/moi/Notes"))
        .unwrap();
    assert_eq!(
        preferences.allowed_servers(Assistant::ClaudeCode).unwrap(),
        [server("claude.ai Noota")]
    );
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    let kept: serde_json::Value = serde_json::from_str(&text).unwrap();
    assert!(kept["workspaces"][0].get("allowed_mcp_servers").is_none());
}

#[test]
fn the_servers_allowed_to_codex_are_kept_apart_from_those_of_claude() {
    let (dir, preferences) = written(r#"{ "allowed_mcp_servers": ["claude.ai Noota"] }"#);
    assert_eq!(preferences.allowed_servers(Assistant::Codex).unwrap(), []);
    preferences
        .save_allowed_servers(Assistant::Codex, &[server("ChatGPT Google Drive")])
        .unwrap();
    let text = std::fs::read_to_string(dir.path().join("preferences.json")).unwrap();
    assert!(
        text.contains(r#""codex_allowed_mcp_servers": ["#)
            && text.contains(r#""ChatGPT Google Drive""#),
        "{text}"
    );
    let file = dir.path().join("preferences.json");
    let reread = JsonPreferences::new(file);
    assert_eq!(
        reread.allowed_servers(Assistant::Codex).unwrap(),
        [server("ChatGPT Google Drive")]
    );
    assert_eq!(
        reread.allowed_servers(Assistant::ClaudeCode).unwrap(),
        [server("claude.ai Noota")]
    );
    reread
        .save_workspaces(&one("Notes", "/Users/moi/Notes"))
        .unwrap();
    assert_eq!(
        reread.allowed_servers(Assistant::Codex).unwrap(),
        [server("ChatGPT Google Drive")]
    );
}
