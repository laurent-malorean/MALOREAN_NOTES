//! Un argument présent du mauvais type est refusé par les outils qui créent, changent ou rangent une
//! note, jamais remplacé en silence par sa valeur par défaut ; `move_note` exige son dossier.

use serde_json::json;

use super::tests::{found, notes_workspace, opened, refused};
use crate::session::Session;

/// Joue `tool` avec `arguments` pendant un tour ; rend ce qu'il rend, lu en JSON.
fn done(session: &Session, tool: &str, arguments: serde_json::Value) -> serde_json::Value {
    let tools = session.open_tools(notes_workspace()).unwrap();
    found(session, tools.key().as_str(), tool, arguments)
}

/// Joue `tool`, qui échoue ; rend pourquoi.
fn failed(session: &Session, tool: &str, arguments: serde_json::Value) -> String {
    let tools = session.open_tools(notes_workspace()).unwrap();
    refused(session, tools.key().as_str(), tool, arguments)
}

fn text(session: &Session, path: &str) -> String {
    session.read_note(path).unwrap().content
}

#[test]
fn a_move_without_folder_is_refused_and_the_note_does_not_move_to_the_root() {
    let session = opened(&[("Travail/b.md", "# B")]);
    for arguments in [
        json!({ "path": "Travail/b.md" }),
        json!({ "path": "Travail/b.md", "folder": null }),
    ] {
        assert_eq!(
            failed(&session, "move_note", arguments),
            "`folder` is missing: give the destination folder, or an empty text for the root"
        );
    }
    assert_eq!(
        failed(
            &session,
            "move_note",
            json!({ "path": "Travail/b.md", "folder": 7 })
        ),
        "`folder` must be a text"
    );
    assert_eq!(text(&session, "Travail/b.md"), "# B");
}

#[test]
fn a_field_of_the_wrong_type_is_refused_instead_of_taking_its_default() {
    let session = opened(&[("Travail/b.md", "# B\nun\nun")]);
    for folder in [json!(7), json!(true), json!(["Travail"]), json!({})] {
        assert_eq!(
            failed(
                &session,
                "create_note",
                json!({ "title": "Idée", "folder": folder })
            ),
            "`folder` must be a text"
        );
    }
    assert_eq!(
        failed(
            &session,
            "replace_in_note",
            json!({ "path": "Travail/b.md", "old_text": "un", "new_text": "1", "replace_all": "oui" })
        ),
        "`replace_all` is true or false"
    );
    assert_eq!(
        failed(
            &session,
            "create_note",
            json!({ "title": "Idée", "text": 5 })
        ),
        "`text` must be a text"
    );
    assert_eq!(
        failed(
            &session,
            "add_tags",
            json!({ "path": "Travail/b.md", "tags": "maison" })
        ),
        "`tags` is a list of texts"
    );
    assert_eq!(
        failed(
            &session,
            "add_tags",
            json!({ "path": "Travail/b.md", "tags": ["maison", 3] })
        ),
        "`tags` is a list of texts"
    );
    assert_eq!(text(&session, "Travail/b.md"), "# B\nun\nun");
    assert!(session.read_note("idee.md").is_err());
}

#[test]
fn an_absent_or_null_optional_field_still_takes_its_default() {
    let session = opened(&[("Travail/b.md", "# B\nun")]);
    let created = done(
        &session,
        "create_note",
        json!({ "title": "Idée", "folder": null, "text": null }),
    );
    assert_eq!(created, json!({ "path": "idee.md" }));
    let replaced = done(
        &session,
        "replace_in_note",
        json!({ "path": "Travail/b.md", "old_text": "un", "new_text": "1", "replace_all": null }),
    );
    assert_eq!(replaced["path"], "Travail/b.md");
}
