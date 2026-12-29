//! Le crochet de l'outil `Artifact`, joué par le vrai shell, comme Claude Code le joue.

use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};

use tempfile::TempDir;

use super::*;

/// Joue le crochet pour l'usage `input` de l'outil ; rend ce qu'il écrit.
fn run(mark: Option<&Path>, input: &Value) -> String {
    let mark = mark.map(|mark| quoted(&mark.display().to_string()));
    let hook = hook(mark.as_deref());
    assert_eq!(hook["matcher"], "Artifact");
    assert_eq!(hook["hooks"][0]["type"], "command");
    let mut shell = Command::new("/bin/sh")
        .args(["-c", hook["hooks"][0]["command"].as_str().unwrap()])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let asked = json!({ "tool_name": "Artifact", "tool_input": input }).to_string();
    shell
        .stdin
        .take()
        .unwrap()
        .write_all(asked.as_bytes())
        .unwrap();
    let output = shell.wait_with_output().unwrap();
    assert!(output.status.success());
    String::from_utf8(output.stdout).unwrap()
}

/// La raison du refus écrit par le crochet.
fn reason(written: &str) -> String {
    let refusal: Value = serde_json::from_str(written).unwrap();
    assert_eq!(refusal["hookSpecificOutput"]["permissionDecision"], "deny");
    refusal["hookSpecificOutput"]["permissionDecisionReason"]
        .as_str()
        .unwrap()
        .to_owned()
}

#[test]
fn a_deletion_is_refused_with_or_without_the_web_guard() {
    let folder = TempDir::new().unwrap();
    let mark = folder.path().join("web-read");
    let deletion = json!({ "action": "delete", "url": "https://claude.ai/artifact/x" });
    assert_eq!(reason(&run(None, &deletion)), DELETION_REFUSED);
    assert_eq!(reason(&run(Some(&mark), &deletion)), DELETION_REFUSED);
    assert!(!mark.exists());
}

#[test]
fn a_publication_goes_through_until_the_web_is_read() {
    let folder = TempDir::new().unwrap();
    let mark = folder.path().join("web-read");
    for publication in [
        json!({ "file_path": "/tmp/page.html" }),
        json!({ "action": "publish", "file_path": "/tmp/page.html" }),
    ] {
        assert_eq!(run(Some(&mark), &publication), "");
        assert!(!mark.exists());
        std::fs::write(&mark, "").unwrap();
        assert_eq!(reason(&run(Some(&mark), &publication)), HELD_BACK);
        std::fs::remove_file(&mark).unwrap();
        assert_eq!(run(None, &publication), "");
    }
}

#[test]
fn reading_or_listing_artifacts_counts_as_reading_the_web_and_is_never_held_back() {
    for action in ["read", "list"] {
        let folder = TempDir::new().unwrap();
        let mark = folder.path().join("web-read");
        assert_eq!(run(Some(&mark), &json!({ "action": action })), "");
        assert!(mark.exists(), "{action}");
        assert_eq!(run(Some(&mark), &json!({ "action": action })), "");
    }
}

#[test]
fn a_text_that_quotes_an_action_is_not_taken_for_it() {
    let folder = TempDir::new().unwrap();
    let mark = folder.path().join("web-read");
    let publication = json!({
        "file_path": "/tmp/page.html",
        "description": "\"action\":\"delete\" puis \"action\":\"read\"",
    });
    assert_eq!(run(Some(&mark), &publication), "");
    assert!(!mark.exists());
}
