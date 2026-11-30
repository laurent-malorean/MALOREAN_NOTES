//! L'outil `add_reporting_entry`, joué par son protocole sur des faux : la ligne ajoutée à la fin de la section du
//! jour du reporting de la semaine, retrouvé ou créé comme par `find_or_create_reporting`.

use application::NoteStore;
use domain::{Folder, NotePath};
use serde_json::json;

use super::workspaces_tests::{World, world};
use crate::ReportingSettingsItem;

const WEEK_47: &str = "agenda52/2026/47-16Nov-22Nov.md";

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

fn write(world: &World, path: &str, content: &str) {
    world
        .travail
        .write(&NotePath::parse(path).unwrap(), content)
        .unwrap();
}

#[test]
fn without_a_date_the_line_goes_under_today_in_a_reporting_created_on_the_fly() {
    // L'horloge de test est au lundi 16 novembre 2026, semaine 47.
    let world = allowed();
    let result = world.found("add_reporting_entry", json!({ "text": "revue du devis" }));
    assert_eq!(
        result,
        json!({
            "path": WEEK_47,
            "week": 47,
            "year": 2026,
            "date": "2026-11-16",
            "created": true,
            "section_created": false,
        })
    );
    assert_eq!(
        text(&world, WEEK_47),
        "---\ntype: reporting\n---\n# Semaine 47 : du 16 novembre au 22 novembre 2026\n\n## Lundi 16 novembre\n- revue du devis\n\n## Mardi 17 novembre\n\n## Mercredi 18 novembre\n\n## Jeudi 19 novembre\n\n## Vendredi 20 novembre\n"
    );
}

#[test]
fn a_date_gives_the_week_and_the_day_of_the_line() {
    let world = allowed();
    let result = world.found(
        "add_reporting_entry",
        json!({ "text": "appel", "date": "2026-12-02" }),
    );
    assert_eq!(result["path"], "agenda52/2026/49-30Nov-06Dec.md");
    assert_eq!(
        (result["week"].clone(), result["year"].clone()),
        (json!(49), json!(2026))
    );
    assert_eq!(result["date"], "2026-12-02");
    assert_eq!(result["created"], true);
    assert!(
        text(&world, "agenda52/2026/49-30Nov-06Dec.md")
            .contains("## Mercredi 2 décembre\n- appel\n\n## Jeudi 3 décembre\n")
    );
}

#[test]
fn the_week_across_two_years_is_found_from_either_year_and_keeps_one_file() {
    let world = allowed();
    let first = world.found(
        "add_reporting_entry",
        json!({ "text": "veille", "date": "2025-12-31" }),
    );
    assert_eq!(first["path"], "agenda52/2026/01-29Dec-04Jan.md");
    assert_eq!(
        (first["week"].clone(), first["year"].clone()),
        (json!(1), json!(2026))
    );
    let second = world.found(
        "add_reporting_entry",
        json!({ "text": "jour", "date": "2026-01-01" }),
    );
    assert_eq!(second["path"], first["path"]);
    assert_eq!(second["created"], false);
    assert!(
        text(&world, "agenda52/2026/01-29Dec-04Jan.md")
            .contains("## Mercredi 31 décembre\n- veille\n\n## Jeudi 1er janvier\n- jour\n")
    );
    let names = world
        .travail
        .names(&Folder::parse("agenda52/2026").unwrap())
        .unwrap();
    assert_eq!(names.len(), 1);
}

#[test]
fn a_repeated_call_adds_the_lines_in_order_and_finds_the_file() {
    let world = allowed();
    let first = world.found("add_reporting_entry", json!({ "text": "un" }));
    let second = world.found("add_reporting_entry", json!({ "text": "deux" }));
    assert_eq!(first["created"], true);
    assert_eq!(second["created"], false);
    assert_eq!(second["section_created"], false);
    assert!(text(&world, WEEK_47).contains("## Lundi 16 novembre\n- un\n- deux\n\n## Mardi"));
}

#[test]
fn a_day_without_a_section_gets_a_section_at_the_end_of_the_file() {
    // Le samedi 21 novembre est un jour inactif : le reporting neuf n'a pas sa section.
    let world = allowed();
    world.found("add_reporting_entry", json!({ "text": "lundi" }));
    let result = world.found(
        "add_reporting_entry",
        json!({ "text": "samedi", "date": "2026-11-21" }),
    );
    assert_eq!(result["section_created"], true);
    assert_eq!(result["created"], false);
    assert!(
        text(&world, WEEK_47)
            .ends_with("## Vendredi 20 novembre\n\n## Samedi 21 novembre\n- samedi\n")
    );
    let again = world.found(
        "add_reporting_entry",
        json!({ "text": "encore", "date": "2026-11-21" }),
    );
    assert_eq!(again["section_created"], false);
    assert!(text(&world, WEEK_47).ends_with("## Samedi 21 novembre\n- samedi\n- encore\n"));
}

#[test]
fn only_the_insertion_changes_in_a_reporting_the_user_has_edited() {
    let world = allowed();
    let before = "---\ntype: reporting\n---\n# Mon titre  \n\nintro libre\n\n## Lundi 16 novembre\n\n\t- à moi  \n\n## Mardi 17 novembre\n- é\n";
    write(&world, WEEK_47, before);
    world.found("add_reporting_entry", json!({ "text": "ajout" }));
    assert_eq!(
        text(&world, WEEK_47),
        before.replace("\t- à moi  \n", "\t- à moi  \n- ajout\n")
    );
}

#[test]
fn a_text_on_several_lines_is_one_item_with_its_next_lines_indented() {
    let world = allowed();
    world.found(
        "add_reporting_entry",
        json!({ "text": "appel client\nsuite : devis\n\nrappeler jeudi\n" }),
    );
    assert!(text(&world, WEEK_47).contains(
        "## Lundi 16 novembre\n- appel client\n  suite : devis\n\n  rappeler jeudi\n\n## Mardi"
    ));
}

#[test]
fn an_empty_or_missing_text_is_refused_and_nothing_is_created() {
    let world = allowed();
    for arguments in [
        json!({}),
        json!({ "text": "" }),
        json!({ "text": " \n\t" }),
        json!({ "text": 3 }),
    ] {
        let said = world.refused("add_reporting_entry", arguments);
        assert!(said.contains("text"), "{said}");
    }
    assert!(
        !world
            .travail
            .folders()
            .unwrap()
            .contains(&Folder::parse("agenda52").unwrap())
    );
    assert!(
        world
            .refused("add_reporting_entry", json!({ "text": "  " }))
            .contains("is empty")
    );
}

#[test]
fn an_invalid_date_is_refused_and_nothing_is_created_or_changed() {
    let world = allowed();
    write(&world, WEEK_47, "# T\n\n## Lundi 16 novembre\n");
    for date in ["2026-02-30", "demain", "2026-1-5"] {
        let said = world.refused("add_reporting_entry", json!({ "text": "x", "date": date }));
        assert!(said.contains("jour invalide"), "{said}");
    }
    assert_eq!(text(&world, WEEK_47), "# T\n\n## Lundi 16 novembre\n");
    assert!(
        !world
            .travail
            .folders()
            .unwrap()
            .contains(&Folder::parse("agenda52/2025").unwrap())
    );
}

#[test]
fn the_text_before_the_change_is_kept_as_a_version() {
    let world = allowed();
    world.found("add_reporting_entry", json!({ "text": "un" }));
    let before = text(&world, WEEK_47);
    world.found("add_reporting_entry", json!({ "text": "deux" }));
    // L'espace ouvert chez l'utilisateur est « Travail » : c'est son historique que lit la session.
    let versions = world.session.list_versions(WEEK_47).unwrap();
    assert!(!versions.is_empty());
    let kept: Vec<String> = versions
        .iter()
        .map(|version| world.session.read_version(WEEK_47, &version.id).unwrap())
        .collect();
    assert!(kept.contains(&before), "{kept:?}");
    assert!(!before.contains("- deux"));
}

#[test]
fn the_line_is_read_back_with_read_note_and_the_reporting_is_found_by_its_type() {
    let world = allowed();
    let result = world.found(
        "add_reporting_entry",
        json!({ "text": "revue", "date": "2026-12-02" }),
    );
    let path = result["path"].as_str().unwrap();
    let read = world.found("read_note", json!({ "path": path }));
    assert!(
        read["body"]
            .as_str()
            .unwrap()
            .contains("## Mercredi 2 décembre\n- revue\n")
    );
    let found = world.found("search_notes", json!({ "content_type": "reporting" }));
    assert_eq!(found.as_array().unwrap().len(), 1);
}

#[test]
fn the_settings_and_the_files_of_the_aimed_workspace_decide() {
    let world = allowed();
    world
        .session
        .set_reporting_settings(&ReportingSettingsItem {
            folder: "Suivi".to_owned(),
            week_start: "sunday".to_owned(),
            active_days: vec!["saturday".to_owned()],
        })
        .unwrap();
    let travail = world.found(
        "add_reporting_entry",
        json!({ "text": "x", "date": "2026-11-30" }),
    );
    assert_eq!(travail["path"], "Suivi/2026/48-29Nov-05Dec.md");
    // Le lundi n'a pas de section dans ce réglage : elle est ajoutée.
    assert_eq!(travail["section_created"], true);
    let notes = world.found(
        "add_reporting_entry",
        json!({ "text": "y", "date": "2026-11-30", "workspace": "Notes" }),
    );
    assert_eq!(notes["path"], "agenda52/2026/49-30Nov-06Dec.md");
    assert_eq!(notes["section_created"], false);
    assert!(
        world
            .notes
            .read(&NotePath::parse("agenda52/2026/49-30Nov-06Dec.md").unwrap())
            .unwrap()
            .content
            .contains("## Lundi 30 novembre\n- y\n")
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
fn a_workspace_the_user_did_not_allow_is_refused_and_nothing_is_written() {
    let world = world();
    let said = world.refused(
        "add_reporting_entry",
        json!({ "text": "x", "workspace": "Notes" }),
    );
    assert!(said.contains("Notes"), "{said}");
}

#[test]
fn the_tool_requires_the_text_and_describes_its_arguments() {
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
        .find(|tool| tool["name"] == "add_reporting_entry")
        .unwrap();
    let description = tool["description"].as_str().unwrap();
    for expected in [
        "end of the section",
        "`find_or_create_reporting`",
        "indented",
    ] {
        assert!(description.contains(expected), "{expected}");
    }
    let properties = &tool["inputSchema"]["properties"];
    assert!(
        properties["text"]["description"]
            .as_str()
            .unwrap()
            .contains("bullet")
    );
    assert!(
        properties["date"]["description"]
            .as_str()
            .unwrap()
            .contains("YYYY-MM-DD")
    );
    assert!(properties["workspace"].is_object());
    assert_eq!(tool["inputSchema"]["required"], json!(["text"]));
}
