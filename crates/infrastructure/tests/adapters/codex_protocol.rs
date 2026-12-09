//! La concordance avec le vrai Codex : quand il est installé sur ce Mac, le schéma de son
//! protocole (`codex app-server generate-json-schema`, qui n'appelle ni le réseau ni le compte)
//! doit encore connaître chaque demande, annonce et champ que l'adaptateur emploie, et que les
//! flux enregistrés et le faux Codex reprennent. Sans Codex installé, le test ne vérifie rien.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::collections::BTreeSet;
use std::path::Path;
use std::process::Command;

use serde_json::Value;
use tempfile::TempDir;

/// Le Codex de l'application ChatGPT, celui de la fiche 0176.
const REAL_CODEX: &str = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex";

/// Les valeurs de la liste fermée qu'emploie l'adaptateur : méthodes, types d'éléments, états,
/// décisions.
const NAMES: [&str; 27] = [
    "initialize",
    "config/read",
    "thread/start",
    "thread/resume",
    "turn/start",
    "account/read",
    "model/list",
    "turn/started",
    "item/started",
    "item/completed",
    "thread/tokenUsage/updated",
    "account/rateLimits/updated",
    "turn/completed",
    "item/fileChange/requestApproval",
    "accept",
    "decline",
    "agentMessage",
    "mcpToolCall",
    "fileChange",
    "webSearch",
    "openPage",
    "collabAgentToolCall",
    "spawnAgent",
    "completed",
    "failed",
    "interrupted",
    "read-only",
];

/// Les champs qu'emploie l'adaptateur, par définition du schéma.
const FIELDS: [(&str, &[&str]); 9] = [
    (
        "ThreadStartParams",
        &["cwd", "sandbox", "approvalPolicy", "model", "config"],
    ),
    (
        "ThreadResumeParams",
        &[
            "threadId",
            "cwd",
            "sandbox",
            "approvalPolicy",
            "model",
            "config",
        ],
    ),
    ("TurnStartParams", &["threadId", "input", "effort", "model"]),
    ("ThreadTokenUsage", &["last", "total", "modelContextWindow"]),
    (
        "RateLimitWindow",
        &["usedPercent", "windowDurationMins", "resetsAt"],
    ),
    ("Model", &["id", "displayName", "hidden"]),
    ("ConfigReadParams", &["cwd"]),
    ("Turn", &["status", "error", "durationMs"]),
    ("TurnCompletedNotification", &["threadId", "turn"]),
];

/// Toutes les valeurs de listes fermées (`enum`) du schéma.
fn names(value: &Value, found: &mut BTreeSet<String>) {
    match value {
        Value::Object(map) => {
            if let Some(Value::Array(listed)) = map.get("enum") {
                found.extend(listed.iter().filter_map(Value::as_str).map(str::to_owned));
            }
            map.values().for_each(|inner| names(inner, found));
        }
        Value::Array(items) => items.iter().for_each(|inner| names(inner, found)),
        _ => {}
    }
}

fn read(folder: &Path, name: &str) -> Value {
    let text = std::fs::read_to_string(folder.join(name)).unwrap();
    serde_json::from_str(&text).unwrap()
}

#[test]
fn the_installed_codex_still_speaks_the_protocol_the_adapter_uses() {
    if !Path::new(REAL_CODEX).is_file() {
        return;
    }
    let folder = TempDir::new().unwrap();
    let status = Command::new(REAL_CODEX)
        .args(["app-server", "generate-json-schema", "--out"])
        .arg(folder.path())
        .status()
        .unwrap();
    assert!(status.success());
    let both = [
        read(folder.path(), "codex_app_server_protocol.schemas.json"),
        read(folder.path(), "codex_app_server_protocol.v2.schemas.json"),
    ];
    let mut found = BTreeSet::new();
    both.iter().for_each(|schema| names(schema, &mut found));
    for name in NAMES {
        assert!(
            found.contains(name),
            "{name} n'est plus dans le protocole de Codex"
        );
    }
    let definitions = &both[1]["definitions"];
    for (definition, fields) in FIELDS {
        let properties = &definitions[definition]["properties"];
        for field in fields {
            assert!(
                properties.get(field).is_some(),
                "{definition}.{field} n'est plus dans le protocole de Codex"
            );
        }
    }
}
