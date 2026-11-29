//! La création d'un cahier de recherche par l'outil `create_research_notebook`, jouée par son
//! protocole sur des faux (fiche 0087) : les règles de l'écran, puis `add_entry` sur le cahier neuf.

use serde_json::json;

use super::canvas_changing_tests::{done, failed};
use super::tests::opened;

const NEW_NOTEBOOK: &str = "---\ntype: cahier-de-recherche\n---\n# Levures\n";

#[test]
fn a_notebook_is_created_without_entry_with_the_name_taken_from_its_title_in_a_folder_made_on_the_way()
 {
    let session = opened(&[("Labo/levures.md", "# Autre")]);

    let created = done(
        &session,
        "create_research_notebook",
        json!({ "title": "  Levures ", "folder": "Labo" }),
    );
    let at_root = done(
        &session,
        "create_research_notebook",
        json!({ "title": "Mon cahier" }),
    );
    let in_new_folder = done(
        &session,
        "create_research_notebook",
        json!({ "title": "Essais", "folder": "Labo/2027" }),
    );

    assert_eq!(created, json!({ "path": "Labo/levures-2.md" }));
    assert_eq!(at_root, json!({ "path": "mon-cahier.md" }));
    assert_eq!(in_new_folder, json!({ "path": "Labo/2027/essais.md" }));
    assert_eq!(
        session.read_note("Labo/levures-2.md").unwrap().content,
        "---\ntype: cahier-de-recherche\n---\n# Levures 2\n"
    );
    assert_eq!(
        session.read_note("Labo/levures.md").unwrap().content,
        "# Autre"
    );
    assert!(
        session
            .list_folders()
            .unwrap()
            .contains(&"Labo/2027".to_owned())
    );
}

#[test]
fn a_notebook_without_a_title_or_with_a_bad_folder_is_refused_and_nothing_is_written() {
    let session = opened(&[]);

    assert_eq!(
        failed(&session, "create_research_notebook", json!({})),
        "`title` is missing"
    );
    assert_eq!(
        failed(
            &session,
            "create_research_notebook",
            json!({ "title": "  ", "folder": "Labo" })
        ),
        "`title` is missing"
    );
    assert_eq!(
        failed(
            &session,
            "create_research_notebook",
            json!({ "title": "X", "folder": "../x" })
        ),
        "nom de dossier invalide : « ../x »"
    );
    assert!(session.list_folders().unwrap().is_empty());
}

#[test]
fn an_entry_is_added_to_a_notebook_just_created_and_the_entries_are_read_back() {
    let session = opened(&[]);
    let path = done(
        &session,
        "create_research_notebook",
        json!({ "title": "Levures" }),
    )["path"]
        .as_str()
        .unwrap()
        .to_owned();
    assert_eq!(path, "levures.md");
    assert!(session.list_entries(&path).unwrap().is_empty());

    let added = done(
        &session,
        "add_entry",
        json!({ "path": path, "text": "Levure A\nmousse" }),
    );

    assert_eq!(added["path"], "levures.md");
    assert_eq!(added["entry"]["text"], "Levure A\nmousse");
    let entries = session.list_entries(&path).unwrap();
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].text, "Levure A\nmousse");
    assert!(
        session
            .read_note(&path)
            .unwrap()
            .content
            .starts_with(NEW_NOTEBOOK)
    );
}

/// Le cahier que partage ce test avec l'écran (`ui/src/editor/research-notebook-numbering.browser.test.ts`) :
/// trois entrées reconnues parmi des puces ordinaires, une entrée mal formée et une entrée sous un
/// jour incomplet.
#[test]
fn the_entry_added_by_the_tool_takes_the_number_the_screen_counts_after_the_recognized_entries() {
    let shared: serde_json::Value = serde_json::from_str(include_str!(
        "../../../../../ui/test-support/notebook-numbering.json"
    ))
    .unwrap();
    let lines: Vec<&str> = shared["lines"]
        .as_array()
        .unwrap()
        .iter()
        .map(|line| line.as_str().unwrap())
        .collect();
    let recognized = shared["entries"].as_array().unwrap().len() as u64;
    let content = lines.join("\n");
    let session = opened(&[("levures.md", content.as_str())]);

    let added = done(
        &session,
        "add_entry",
        json!({ "path": "levures.md", "text": "quatrième" }),
    );

    assert_eq!(added["entry"]["number"], recognized + 1);
    assert_eq!(added["entry"]["number"], 4);
}

#[test]
fn a_notebook_is_created_in_another_workspace_without_touching_the_open_one() {
    let world = super::workspaces_tests::world();
    world.allow(&["Notes", "Travail"]);

    let created = world.found(
        "create_research_notebook",
        json!({ "title": "Ailleurs", "folder": "Labo", "workspace": "Notes" }),
    );

    assert_eq!(created, json!({ "path": "Labo/ailleurs.md" }));
    let path = domain::NotePath::parse("Labo/ailleurs.md").unwrap();
    assert_eq!(
        application::NoteStore::read(&*world.notes, &path)
            .unwrap()
            .content,
        "---\ntype: cahier-de-recherche\n---\n# Ailleurs\n"
    );
    assert!(application::NoteStore::read(&*world.travail, &path).is_err());
    assert_eq!(world.opened_name(), "Travail");
}

#[test]
fn the_catalog_tells_how_to_create_a_notebook_and_where_the_entries_go() {
    use domain::app_tools::AppTool;

    use super::catalog::tool_description;
    let describe = |tool: AppTool| {
        tool_description(tool)["description"]
            .as_str()
            .unwrap()
            .to_owned()
    };
    let mut fields: Vec<_> =
        tool_description(AppTool::CreateResearchNotebook)["inputSchema"]["properties"]
            .as_object()
            .unwrap()
            .keys()
            .cloned()
            .collect();
    fields.sort();
    assert_eq!(fields, ["folder", "title", "workspace"]);
    for expected in [
        "Creates a research notebook",
        "type: cahier-de-recherche",
        "file name derived from the title",
        "never overwriting",
        "created with its parents",
        "with no entry",
        "Returns its path",
        "`add_entry`",
    ] {
        assert!(
            describe(AppTool::CreateResearchNotebook).contains(expected),
            "{expected}"
        );
    }
    assert!(describe(AppTool::AddEntry).contains("created by `create_research_notebook`"));
    assert!(
        describe(AppTool::CreateNote)
            .contains("a research notebook with `create_research_notebook`")
    );
}
