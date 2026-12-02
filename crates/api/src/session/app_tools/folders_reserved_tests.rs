//! Le dossier des fiches d'un CRM ne reçoit que ses fiches, par les outils MCP comme par les
//! commandes de l'écran (fiche 0158).

use serde_json::json;

use super::folders_tests::{call, fails, with_a_crm};

const RESERVED: &str = "le dossier « Clients/crm1 » est réservé aux fiches de son CRM (ou aux \
événements de son agenda 12) : aucune autre note ni aucun dossier n'y entre";

#[test]
fn nothing_but_the_fiches_of_a_crm_enters_its_folder_by_any_tool_and_the_disk_stays_as_it_was() {
    let session = with_a_crm();
    for (tool, arguments) in [
        (
            "create_note",
            json!({ "title": "intrus", "folder": "Clients/crm1" }),
        ),
        (
            "create_note",
            json!({ "title": "intrus", "folder": "Clients/crm1/actions" }),
        ),
        ("create_folder", json!({ "path": "Clients/crm1/dedans" })),
        (
            "move_folder",
            json!({ "path": "Clients/notes", "folder": "Clients/crm1" }),
        ),
    ] {
        let said = fails(&session, tool, arguments);
        assert!(
            said.contains("est réservé aux fiches de son CRM"),
            "{tool}: {said}"
        );
    }
    let said = fails(
        &session,
        "move_note",
        json!({ "path": "Clients/notes/a.md", "folder": "Clients/crm1" }),
    );
    assert_eq!(said, RESERVED);
    assert!(session.read_note("Clients/notes/a.md").is_ok());
    assert_eq!(
        call(&session, "list_folders", json!({})),
        json!({ "folders": ["Clients", "Clients/notes"] })
    );
}

#[test]
fn the_screen_commands_refuse_with_the_same_key_for_the_folder_of_the_fiches() {
    let session = with_a_crm();
    for error in [
        session
            .move_note("Clients/notes/a.md", "Clients/crm1/actions")
            .unwrap_err(),
        session
            .move_folder("Clients/notes", "Clients/crm1")
            .unwrap_err(),
        session.create_folder("Clients/crm1", "dedans").unwrap_err(),
        session.create_note("Clients/crm1/actions").unwrap_err(),
    ] {
        assert_eq!(
            error.key, "erreurs-dossier-fiches-reserve",
            "{}",
            error.message
        );
    }
}

#[test]
fn a_folder_with_an_ordinary_note_is_not_renamed_to_the_name_of_a_crm_by_the_tools() {
    let session = with_a_crm();
    let said = fails(
        &session,
        "rename_folder",
        json!({ "path": "Clients/notes", "name": "crm1" }),
    );
    assert_eq!(said, RESERVED);
    assert!(session.read_note("Clients/notes/a.md").is_ok());
}
