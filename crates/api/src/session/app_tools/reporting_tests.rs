//! L'outil du reporting de la semaine, joué par son protocole sur des faux : les mêmes règles que la commande de
//! l'interface (réglages de l'espace visé, nom du fichier, année du quatrième jour, jamais un second fichier).

use application::NoteStore;
use domain::{Folder, NotePath};
use serde_json::json;

use super::workspaces_tests::{World, world};
use crate::ReportingSettingsItem;

/// Une IA branchée qui voit « Notes » et « Travail » (l'espace ouvert chez l'utilisateur est « Travail »).
fn allowed() -> World {
    let world = world();
    world.allow(&["Notes", "Travail"]);
    world
}

fn text(world: &World, path: &str) -> String {
    world
        .travail
        .read(&NotePath::parse(path).unwrap())
        .unwrap()
        .content
}

#[test]
fn without_a_date_the_week_of_today_is_created_in_the_workspace_with_its_sections() {
    // L'horloge de test est au lundi 16 novembre 2026, semaine 47.
    let world = allowed();
    let result = world.found("find_or_create_reporting", json!({}));
    assert_eq!(
        result,
        json!({
            "path": "agenda52/2026/47-16Nov-22Nov.md",
            "week": 47,
            "year": 2026,
            "first_day": "2026-11-16",
            "last_day": "2026-11-22",
            "created": true,
        })
    );
    let content = text(&world, "agenda52/2026/47-16Nov-22Nov.md");
    assert!(content.starts_with("---\ntype: reporting\n---\n# Semaine 47 : du 16 novembre au 22 novembre 2026\n\n## Lundi 16 novembre\n"));
    assert!(content.ends_with("## Vendredi 20 novembre\n"));
}

#[test]
fn a_second_call_finds_the_same_file_without_touching_it() {
    let world = allowed();
    world.found("find_or_create_reporting", json!({}));
    let path = NotePath::parse("agenda52/2026/47-16Nov-22Nov.md").unwrap();
    world.travail.write(&path, "écrit par l'IA").unwrap();
    let again = world.found("find_or_create_reporting", json!({}));
    assert_eq!(again["created"], false);
    assert_eq!(again["path"], "agenda52/2026/47-16Nov-22Nov.md");
    assert_eq!(
        text(&world, "agenda52/2026/47-16Nov-22Nov.md"),
        "écrit par l'IA"
    );
    let names = world
        .travail
        .names(&Folder::parse("agenda52/2026").unwrap())
        .unwrap();
    assert_eq!(names.len(), 1);
}

#[test]
fn any_day_of_a_week_gives_that_week() {
    let world = allowed();
    let first = world.found("find_or_create_reporting", json!({ "date": "2026-12-02" }));
    assert_eq!(first["path"], "agenda52/2026/49-30Nov-06Dec.md");
    assert_eq!(
        (first["week"].clone(), first["year"].clone()),
        (json!(49), json!(2026))
    );
    assert_eq!(first["created"], true);
    let sunday = world.found("find_or_create_reporting", json!({ "date": "2026-12-06" }));
    assert_eq!(sunday["path"], first["path"]);
    assert_eq!(sunday["created"], false);
}

#[test]
fn the_week_across_two_years_goes_in_the_folder_of_its_fourth_day() {
    let world = allowed();
    let result = world.found("find_or_create_reporting", json!({ "date": "2026-01-01" }));
    assert_eq!(result["path"], "agenda52/2026/01-29Dec-04Jan.md");
    assert_eq!(result["week"], 1);
    assert_eq!(result["first_day"], "2025-12-29");
    let last = world.found("find_or_create_reporting", json!({ "date": "2027-01-02" }));
    assert_eq!(last["path"], "agenda52/2026/53-28Dec-03Jan.md");
    assert_eq!(
        (last["week"].clone(), last["year"].clone()),
        (json!(53), json!(2026))
    );
}

#[test]
fn an_invalid_date_is_refused_and_nothing_is_created() {
    let world = allowed();
    for date in ["2026-02-30", "demain", "2026-1-5"] {
        let said = world.refused("find_or_create_reporting", json!({ "date": date }));
        assert!(said.contains("jour invalide"), "{said}");
    }
    assert!(
        !world
            .travail
            .folders()
            .unwrap()
            .contains(&Folder::parse("agenda52").unwrap())
    );
}

#[test]
fn the_settings_of_the_aimed_workspace_decide_not_those_of_the_open_one() {
    let world = allowed();
    // L'espace ouvert chez l'utilisateur est « Travail » : ses réglages ne sont pas ceux de « Notes ».
    world
        .session
        .set_reporting_settings(&ReportingSettingsItem {
            folder: "Suivi".to_owned(),
            week_start: "sunday".to_owned(),
            active_days: vec!["saturday".to_owned()],
        })
        .unwrap();
    let travail = world.found("find_or_create_reporting", json!({ "date": "2026-11-30" }));
    assert_eq!(travail["path"], "Suivi/2026/48-29Nov-05Dec.md");
    assert_eq!(
        text(&world, "Suivi/2026/48-29Nov-05Dec.md"),
        "---\ntype: reporting\n---\n# Semaine 48 : du 29 novembre au 5 décembre 2026\n\n## Samedi 5 décembre\n"
    );
    let notes = world.found(
        "find_or_create_reporting",
        json!({ "date": "2026-11-30", "workspace": "Notes" }),
    );
    assert_eq!(notes["path"], "agenda52/2026/49-30Nov-06Dec.md");
    assert!(
        world
            .notes
            .read(&NotePath::parse("agenda52/2026/49-30Nov-06Dec.md").unwrap())
            .is_ok()
    );
    assert!(
        !world
            .travail
            .folders()
            .unwrap()
            .contains(&Folder::parse("agenda52").unwrap())
    );
}

#[test]
fn a_workspace_the_user_did_not_allow_is_refused() {
    let world = world();
    let said = world.refused("find_or_create_reporting", json!({ "workspace": "Notes" }));
    assert!(said.contains("Notes"), "{said}");
}

#[test]
fn the_reporting_is_read_and_written_with_the_tools_of_the_notes_and_found_by_its_type() {
    let world = allowed();
    let result = world.found("find_or_create_reporting", json!({ "date": "2026-12-02" }));
    let path = result["path"].as_str().unwrap();

    let read = world.found("read_note", json!({ "path": path }));
    assert_eq!(read["header"], "---\ntype: reporting\n---\n");
    assert!(
        read["body"]
            .as_str()
            .unwrap()
            .contains("## Mercredi 2 décembre")
    );

    let replaced = world.found(
        "replace_in_note",
        json!({
            "path": path,
            "old_text": "## Mercredi 2 décembre\n",
            "new_text": "## Mercredi 2 décembre\n- revue du devis\n",
        }),
    );
    assert_eq!(replaced["path"], path);
    assert!(text(&world, path).contains("## Mercredi 2 décembre\n- revue du devis\n"));

    let found = world.found("search_notes", json!({ "content_type": "reporting" }));
    let found = found.as_array().unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0]["path"], path);
    assert_eq!(found[0]["type"], "reporting");
    let unknown = world.refused("search_notes", json!({ "content_type": "rapport" }));
    assert!(unknown.contains("`reporting`"), "{unknown}");
}

#[test]
fn the_tool_describes_its_optional_date_and_requires_nothing() {
    let world = allowed();
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list" });
    let reply: serde_json::Value = serde_json::from_str(
        &world
            .session
            .answer_connection(&world.key, &request.to_string())
            .unwrap(),
    )
    .unwrap();
    let tool = reply["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .find(|tool| tool["name"] == "find_or_create_reporting")
        .unwrap();
    assert!(tool["description"].as_str().unwrap().contains("fourth day"));
    assert!(
        tool["inputSchema"]["properties"]["date"]["description"]
            .as_str()
            .unwrap()
            .contains("YYYY-MM-DD")
    );
    assert!(tool["inputSchema"]["properties"]["workspace"].is_object());
    assert_eq!(tool["inputSchema"]["required"], json!([]));
}
