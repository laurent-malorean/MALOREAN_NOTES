//! Les outils MCP créent un dossier ou un contenu dans le dossier qui existe déjà sous une autre
//! casse (`Journal` pour `journal`), comme l'écran (fiche 0172).

use serde_json::json;

use super::folders_tests::{call, fails, with_a_crm};
use super::tests::opened;

#[test]
fn asking_for_a_folder_that_exists_under_another_case_changes_nothing_and_gives_the_real_path() {
    let session = opened(&[("Travail/Réunions/lundi.md", "# Lundi")]);

    assert_eq!(
        call(
            &session,
            "create_folder",
            json!({ "path": "travail/réunions" })
        ),
        json!({ "path": "Travail/Réunions" })
    );
    assert_eq!(
        call(&session, "list_folders", json!({})),
        json!({ "folders": ["Travail", "Travail/Réunions"] })
    );
}

#[test]
fn a_new_level_under_a_folder_of_another_case_goes_in_the_real_folder() {
    let session = opened(&[("Travail/plan.md", "# Plan")]);

    assert_eq!(
        call(&session, "create_folder", json!({ "path": "TRAVAIL/Neuf" })),
        json!({ "path": "Travail/Neuf" })
    );
}

#[test]
fn a_content_created_in_a_folder_of_another_case_is_written_in_the_real_folder() {
    let session = opened(&[("Travail/plan.md", "# Plan")]);

    assert_eq!(
        call(
            &session,
            "create_note",
            json!({ "title": "Idée", "folder": "travail" })
        ),
        json!({ "path": "Travail/idee.md" })
    );
    assert_eq!(
        call(&session, "list_folders", json!({})),
        json!({ "folders": ["Travail"] })
    );
}

#[test]
fn the_folder_of_the_fiches_of_a_crm_is_refused_under_any_spelling_of_its_path() {
    let session = with_a_crm();

    let said = fails(
        &session,
        "create_note",
        json!({ "title": "intrus", "folder": "clients/CRM1/actions" }),
    );
    assert!(said.contains("réservé aux fiches"), "{said}");
}
