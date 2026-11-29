//! Les descriptions des outils du CRM (fiche 0081) : leurs champs, ce qu'ils rendent, ce qui est
//! refusé, dits à l'IA.

use domain::app_tools::AppTool;

use super::catalog::tool_description;

fn fields(tool: AppTool) -> Vec<String> {
    let mut fields: Vec<_> = tool_description(tool)["inputSchema"]["properties"]
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect();
    fields.sort();
    fields
}

fn description(tool: AppTool) -> String {
    tool_description(tool)["description"]
        .as_str()
        .unwrap()
        .to_owned()
}

fn says(tool: AppTool, expected: &[&str]) {
    let description = description(tool);
    for word in expected {
        assert!(description.contains(word), "{tool:?} : {word}");
    }
}

#[test]
fn reading_a_crm_takes_its_path_and_the_filters_of_the_screen() {
    assert_eq!(
        fields(AppTool::ReadCrm),
        [
            "company",
            "path",
            "person",
            "projects",
            "search",
            "tags",
            "workspace"
        ]
    );
}

#[test]
fn reading_a_crm_tells_what_it_gives_how_it_is_cut_and_how_to_list_the_crms() {
    says(
        AppTool::ReadCrm,
        &[
            "`columns`",
            "`people`",
            "`companies`",
            "`projects`",
            "`nodata`",
            "`stages`",
            "`ref`",
            "`fiche`",
            "`late_days`",
            "`due_today`",
            "`checklists`",
            "`comments`",
            "`index`",
            "`tally`",
            "`career`",
            "34,000 characters for the actions",
            "`truncated`",
            "`message`",
            "never a silent cut",
            "NODATA: the people without a company",
            "`search_notes`",
            "`content_type`: `crm`",
            "Refused if the note is not a CRM",
        ],
    );
}

const EXPECTED_FIELDS: [(AppTool, &[&str]); 14] = [
    (
        AppTool::CreateCrmAction,
        &[
            "channel",
            "color",
            "date",
            "description",
            "linked_notes",
            "path",
            "people",
            "project",
            "status",
            "tags",
            "title",
            "workspace",
        ],
    ),
    (
        AppTool::ChangeCrmAction,
        &[
            "action",
            "channel",
            "color",
            "comment",
            "date",
            "done",
            "item",
            "linked_notes",
            "list",
            "name",
            "operation",
            "path",
            "person",
            "project",
            "text",
            "title",
            "workspace",
        ],
    ),
    (
        AppTool::MoveCrmAction,
        &["action", "at_end", "before", "path", "status", "workspace"],
    ),
    (AppTool::DeleteCrmAction, &["action", "path", "workspace"]),
    (
        AppTool::CreateCrmPerson,
        &["company", "name", "path", "workspace"],
    ),
    (
        AppTool::ChangeCrmPerson,
        &[
            "company",
            "day",
            "field",
            "name",
            "notes",
            "operation",
            "path",
            "person",
            "value",
            "workspace",
        ],
    ),
    (AppTool::DeleteCrmPerson, &["path", "person", "workspace"]),
    (AppTool::CreateCrmCompany, &["name", "path", "workspace"]),
    (
        AppTool::ChangeCrmCompany,
        &[
            "company",
            "field",
            "name",
            "notes",
            "operation",
            "path",
            "value",
            "workspace",
        ],
    ),
    (AppTool::DeleteCrmCompany, &["company", "path", "workspace"]),
    (AppTool::CreateCrmProject, &["name", "path", "workspace"]),
    (
        AppTool::ChangeCrmProject,
        &["color", "name", "operation", "path", "project", "workspace"],
    ),
    (AppTool::DeleteCrmProject, &["path", "project", "workspace"]),
    (
        AppTool::ChangeCrmStages,
        &[
            "from",
            "index",
            "name",
            "operation",
            "path",
            "to",
            "workspace",
        ],
    ),
];

#[test]
fn each_tool_that_changes_a_crm_takes_the_fields_of_its_decision() {
    for (tool, expected) in EXPECTED_FIELDS {
        assert_eq!(fields(tool), expected, "{tool:?}");
    }
}

#[test]
fn creating_an_action_tells_the_defaults_the_refusals_and_what_it_gives_back() {
    says(
        AppTool::CreateCrmAction,
        &[
            "`title` alone is enough",
            "today and the status `TODO`",
            "empty title or title on several lines",
            "color outside the palette",
            "`ref`",
            "`fiche`",
            "`add_tags`",
        ],
    );
}

#[test]
fn changing_an_action_lists_every_operation_and_where_the_status_and_the_tags_go() {
    says(
        AppTool::ChangeCrmAction,
        &[
            "`operation`",
            "`title`",
            "`date`",
            "`channel`",
            "`project`",
            "`color`",
            "`linked_notes`",
            "`add_person`",
            "`remove_person`",
            "`description`",
            "`add_checklist`",
            "`rename_checklist`",
            "`remove_checklist`",
            "`add_item`",
            "`edit_item`",
            "`check_item`",
            "`remove_item`",
            "`add_comment`",
            "`edit_comment`",
            "`remove_comment`",
            "report on an action, add a comment",
            "`index`",
            "with `move_crm_action`",
            "`add_tags` and `remove_tags`",
            "version history",
        ],
    );
}

#[test]
fn moving_an_action_tells_the_places_and_the_closed_columns() {
    says(
        AppTool::MoveCrmAction,
        &[
            "like dragging its card",
            "`before`",
            "`at_end`",
            "`Done`, `Cancel`) is not ordered",
            "`status` that is not a column of this CRM",
        ],
    );
}

#[test]
fn deleting_a_fiche_goes_to_the_trash_and_asks_for_the_users_request() {
    for tool in [
        AppTool::DeleteCrmAction,
        AppTool::DeleteCrmPerson,
        AppTool::DeleteCrmCompany,
        AppTool::DeleteCrmProject,
    ] {
        says(
            tool,
            &[
                "trash of MALOREAN Notes",
                "Never delete anything unless the user asks",
                "`deleted`",
            ],
        );
    }
}

#[test]
fn people_companies_projects_and_stages_tell_their_operations_and_effects() {
    says(
        AppTool::ChangeCrmPerson,
        &[
            "`rename`",
            "`field`",
            "`role`, `email`, `phone` or `linkedin`",
            "`notes`",
            "`company`",
            "\"Change company\"",
            "`warning`",
        ],
    );
    says(
        AppTool::ChangeCrmCompany,
        &[
            "`rename`",
            "`field`",
            "`site`, `sector`, `address` or `phone`",
            "`notes`",
        ],
    );
    says(
        AppTool::ChangeCrmProject,
        &["`rename`", "`color`", "palette color"],
    );
    says(
        AppTool::ChangeCrmStages,
        &[
            "`add`",
            "`rename`",
            "`remove`",
            "`move`",
            "`index`",
            "all together, or none",
            "at most 40 characters",
            "go back to `TODO`",
        ],
    );
    says(
        AppTool::DeleteCrmCompany,
        &["Each of its people moves to NODATA"],
    );
    says(AppTool::DeleteCrmProject, &["\"No project\""]);
    says(
        AppTool::DeleteCrmPerson,
        &["removes them from the list of people"],
    );
    says(AppTool::CreateCrmProject, &["the least used"]);
}

#[test]
fn creating_a_crm_and_the_note_tools_send_to_the_crm_tools_not_to_the_file_tools() {
    says(
        AppTool::CreateCrm,
        &[
            "`read_crm`",
            "CRM tools",
            "`create_crm_action`",
            "never written by hand",
        ],
    );
    assert!(!description(AppTool::CreateCrm).contains("file tools"));
    says(
        AppTool::ReadNote,
        &["a CRM and its records with `read_crm`"],
    );
    says(
        AppTool::ReplaceInNote,
        &["a CRM record (use `read_crm` and the CRM tools)"],
    );
    assert!(!description(AppTool::RenameNote).contains("file tools"));
}

#[test]
fn the_folder_tree_tells_that_the_folders_of_the_fiches_of_a_crm_are_not_in_it() {
    says(
        AppTool::ListFolders,
        &["folders of the records of a CRM", "CRM tools"],
    );
}
