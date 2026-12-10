use super::*;

#[test]
fn only_the_two_tools_that_talk_about_the_screen_use_it() {
    let using: Vec<_> = AppTool::ALL.iter().filter(|t| t.uses_screen()).collect();
    assert_eq!(using, [&AppTool::ViewedNote, &AppTool::ShowNote]);
}

#[test]
fn every_tool_but_the_list_of_workspaces_aims_at_a_workspace() {
    let others: Vec<_> = AppTool::ALL
        .iter()
        .filter(|t| !t.aims_at_a_workspace())
        .collect();
    assert_eq!(others, [&AppTool::ListWorkspaces]);
}

#[test]
fn the_list_of_workspaces_reads_without_changing_and_has_no_target() {
    assert_eq!(AppTool::ListWorkspaces.name(), "list_workspaces");
    assert_eq!(
        AppTool::ListWorkspaces.full_name(),
        "mcp__malorean_notes__list_workspaces"
    );
    assert!(!AppTool::ListWorkspaces.changes_notes());
    assert_eq!(AppTool::ListWorkspaces.target_field(), None);
    assert_eq!(AppTool::ALL[0], AppTool::ListWorkspaces);
}

#[test]
fn each_tool_is_found_by_its_name_and_its_claude_code_name() {
    for tool in AppTool::ALL {
        assert_eq!(AppTool::named(tool.name()), Some(tool));
        assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
    }
    assert_eq!(
        AppTool::SearchNotes.full_name(),
        "mcp__malorean_notes__search_notes"
    );
    assert_eq!(AppTool::named("rm"), None);
    assert_eq!(AppTool::SearchByMeaning.name(), "search_by_meaning");
    assert_eq!(
        AppTool::SearchByMeaning.full_name(),
        "mcp__malorean_notes__search_by_meaning"
    );
    assert_eq!(AppTool::ALL[2], AppTool::SearchByMeaning);
}

#[test]
fn a_tool_of_another_server_or_a_built_in_tool_is_not_an_app_tool() {
    assert_eq!(AppTool::of_full_name("search_notes"), None);
    assert_eq!(AppTool::of_full_name("mcp__autre__search_notes"), None);
    assert_eq!(
        AppTool::of_full_name("mcp__malorean_notes_search_notes"),
        None
    );
    assert_eq!(AppTool::of_full_name("mcp__malorean__search_notes"), None);
    assert_eq!(AppTool::of_full_name("Read"), None);
    assert_eq!(AppTool::of_full_name("mcp__malorean_notes__inconnu"), None);
}

#[test]
fn tool_names_are_distinct() {
    let mut names: Vec<_> = AppTool::ALL.iter().map(|tool| tool.name()).collect();
    assert!(names.iter().all(|name| !name.is_empty()));
    names.sort_unstable();
    names.dedup();
    assert_eq!(names.len(), AppTool::ALL.len());
}

/// Les outils qui changent des notes, dans l'ordre de `ALL`.
const CHANGING_NOTES: [&str; 62] = [
    "create_note",
    "create_folder",
    "rename_folder",
    "move_folder",
    "trash_folder",
    "create_note_from_template",
    "trash_note",
    "rename_note",
    "move_note",
    "restore_version",
    "replace_in_note",
    "create_canvas",
    "add_canvas_card",
    "change_canvas_card",
    "move_canvas_card",
    "resize_canvas_card",
    "remove_canvas_card",
    "add_canvas_arrow",
    "change_canvas_arrow",
    "remove_canvas_arrow",
    "add_canvas_group",
    "change_canvas_group",
    "add_tags",
    "remove_tags",
    "pin_note",
    "unpin_note",
    "add_favorite",
    "remove_favorite",
    "add_attachment",
    "create_research_notebook",
    "add_entry",
    "create_mind_map",
    "add_mind_map_child",
    "add_mind_map_sibling",
    "add_mind_map_root",
    "edit_mind_map_node",
    "color_mind_map_node",
    "move_mind_map_node",
    "delete_mind_map_node",
    "create_crm",
    "create_crm_action",
    "change_crm_action",
    "move_crm_action",
    "delete_crm_action",
    "create_crm_person",
    "change_crm_person",
    "delete_crm_person",
    "create_crm_company",
    "change_crm_company",
    "delete_crm_company",
    "create_crm_project",
    "change_crm_project",
    "delete_crm_project",
    "change_crm_stages",
    "add_agenda_12_event",
    "close_agenda_12_event",
    "find_or_create_reporting",
    "add_reporting_entry",
    "add_in_or_out",
    "change_in_or_out",
    "delete_in_or_out",
    "add_to_inbox",
];

#[test]
fn only_the_tools_that_create_change_move_or_trash_a_note_change_notes() {
    let changing: Vec<_> = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.changes_notes())
        .map(AppTool::name)
        .collect();
    assert_eq!(changing, CHANGING_NOTES);
}

#[test]
fn each_tool_says_what_it_targets() {
    let targets: Vec<_> = AppTool::ALL.map(AppTool::target_field).into();
    let path = Some("path");
    // Avant les outils du CRM : le même nombre d'outils que dans `ALL` jusqu'à `CreateCrm`.
    const ALL_BEFORE_CRM: usize = 53;
    let title = Some("title");
    let before_crm = [
        vec![None, Some("query"), Some("question"), None, None],
        vec![path; 3],
        vec![None],
        vec![path; 2],
        vec![title],
        vec![path; 4],
        vec![title],
        vec![path; 5],
        vec![title],
        // Les outils du canvas, des étiquettes, des épingles, puis des favoris (lire : sans cible).
        vec![path; 16],
        vec![None],
        vec![path],
        vec![title],
        vec![path],
        vec![title],
        vec![path; 8],
        vec![title],
    ]
    .concat();
    assert_eq!(targets[..ALL_BEFORE_CRM], before_crm);
    // Les quinze outils du CRM (lire, puis changer) visent leur CRM, les trois de l'agenda 12 leur
    // agenda 12, puis viennent les deux outils du reporting (une semaine, aucun chemin), les quatre de
    // l'IN/OUT (lire une période, ajouter par son titre, changer et supprimer par son chemin), celui de
    // l'Inbox (rien à montrer : un texte ou un fichier), puis les deux outils de l'écran.
    assert_eq!(targets[ALL_BEFORE_CRM..ALL_BEFORE_CRM + 18], [path; 18]);
    assert_eq!(
        targets[ALL_BEFORE_CRM + 18..],
        [None, None, None, title, path, path, None, None, path]
    );
}

#[test]
fn reading_a_note_changes_nothing_and_targets_its_path() {
    let tool = AppTool::ReadNote;
    assert_eq!(tool.name(), "read_note");
    assert_eq!(tool.full_name(), "mcp__malorean_notes__read_note");
    assert_eq!(
        AppTool::of_full_name("mcp__malorean_notes__read_note"),
        Some(tool)
    );
    assert!(!tool.changes_notes());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), Some("path"));
    let at = AppTool::ALL.iter().position(|t| *t == tool).unwrap();
    assert_eq!(AppTool::ALL[at - 1], AppTool::LinkingNotes);
}

#[test]
fn reading_a_mind_map_changes_nothing_and_targets_its_path() {
    let tool = AppTool::ReadMindMap;
    assert_eq!(tool.name(), "read_mind_map");
    assert_eq!(tool.full_name(), "mcp__malorean_notes__read_mind_map");
    assert_eq!(
        AppTool::of_full_name("mcp__malorean_notes__read_mind_map"),
        Some(tool)
    );
    assert!(!tool.changes_notes());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), Some("path"));
    let at = AppTool::ALL.iter().position(|t| *t == tool).unwrap();
    assert_eq!(AppTool::ALL[at - 1], AppTool::CreateMindMap);
}

#[test]
fn replacing_a_text_changes_a_note_and_targets_its_path() {
    let tool = AppTool::ReplaceInNote;
    assert_eq!(tool.name(), "replace_in_note");
    assert_eq!(tool.full_name(), "mcp__malorean_notes__replace_in_note");
    assert!(tool.changes_notes());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), Some("path"));
    let at = AppTool::ALL.iter().position(|t| *t == tool).unwrap();
    assert_eq!(AppTool::ALL[at - 1], AppTool::RestoreVersion);
}

#[test]
fn the_folder_tools_are_named_ordered_and_guarded_as_their_decision_says() {
    let names: Vec<_> = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.name().ends_with("_folder") || tool.name() == "list_folders")
        .map(AppTool::name)
        .collect();
    assert_eq!(
        names,
        [
            "list_folders",
            "create_folder",
            "rename_folder",
            "move_folder",
            "trash_folder"
        ]
    );
    assert_eq!(
        AppTool::TrashFolder.full_name(),
        "mcp__malorean_notes__trash_folder"
    );
    assert_eq!(
        AppTool::of_full_name("mcp__malorean_notes__rename_folder"),
        Some(AppTool::RenameFolder)
    );
    assert!(!AppTool::ListFolders.changes_notes());
    assert_eq!(AppTool::ListFolders.target_field(), None);
    for tool in [
        AppTool::ListFolders,
        AppTool::RenameFolder,
        AppTool::MoveFolder,
        AppTool::TrashFolder,
    ] {
        assert!(tool.aims_at_a_workspace(), "{tool:?}");
        assert!(!tool.uses_screen(), "{tool:?}");
    }
}

#[test]
fn reading_a_canvas_changes_nothing_and_targets_its_path() {
    let tool = AppTool::ReadCanvas;
    assert_eq!(tool.name(), "read_canvas");
    assert_eq!(tool.full_name(), "mcp__malorean_notes__read_canvas");
    assert_eq!(
        AppTool::of_full_name("mcp__malorean_notes__read_canvas"),
        Some(tool)
    );
    assert!(!tool.changes_notes());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), Some("path"));
    let at = AppTool::ALL.iter().position(|t| *t == tool).unwrap();
    assert_eq!(AppTool::ALL[at - 1], AppTool::ReadNote);
}

#[test]
fn the_ten_tools_that_change_a_canvas_are_named_ordered_and_guarded_as_their_decision_says() {
    let names: Vec<_> = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.name().contains("_canvas_"))
        .map(AppTool::name)
        .collect();
    assert_eq!(
        names,
        [
            "add_canvas_card",
            "change_canvas_card",
            "move_canvas_card",
            "resize_canvas_card",
            "remove_canvas_card",
            "add_canvas_arrow",
            "change_canvas_arrow",
            "remove_canvas_arrow",
            "add_canvas_group",
            "change_canvas_group"
        ]
    );
    let first = AppTool::ALL
        .iter()
        .position(|t| *t == AppTool::AddCanvasCard)
        .unwrap();
    assert_eq!(AppTool::ALL[first - 1], AppTool::CreateCanvas);
    assert_eq!(AppTool::ALL[first + 10], AppTool::AddTags);
}

#[test]
fn a_key_is_never_empty_and_never_shown() {
    assert_eq!(AppToolsKey::new(""), None);
    let key = AppToolsKey::new("secret").unwrap();
    assert_eq!(key.as_str(), "secret");
    assert_eq!(format!("{key:?}"), "AppToolsKey(..)");
}

#[test]
fn each_tool_that_changes_a_canvas_is_guarded_aims_at_a_workspace_and_targets_its_path() {
    let names = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.name().contains("_canvas_"))
        .map(AppTool::name);
    for name in names {
        let tool = AppTool::named(name).unwrap();
        assert!(tool.changes_notes(), "{name}");
        assert!(tool.aims_at_a_workspace(), "{name}");
        assert!(!tool.uses_screen(), "{name}");
        assert_eq!(tool.target_field(), Some("path"), "{name}");
        assert_eq!(tool.full_name(), format!("mcp__malorean_notes__{name}"));
        assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
    }
}

#[test]
fn only_the_fourteen_crm_tools_change_a_crm() {
    let changing: Vec<_> = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.changes_a_crm())
        .collect();
    assert_eq!(changing.len(), 14);
    assert!(changing.iter().all(|tool| tool.name().contains("_crm_")));
    assert!(!AppTool::ReadCrm.changes_a_crm());
    assert!(!AppTool::CreateCrm.changes_a_crm());
}

#[test]
fn reading_a_crm_changes_nothing_targets_its_path_and_follows_the_creation_of_a_crm() {
    let tool = AppTool::ReadCrm;
    assert_eq!(tool.name(), "read_crm");
    assert_eq!(tool.full_name(), "mcp__malorean_notes__read_crm");
    assert_eq!(
        AppTool::of_full_name("mcp__malorean_notes__read_crm"),
        Some(tool)
    );
    assert!(!tool.changes_notes());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), Some("path"));
    let at = AppTool::ALL.iter().position(|t| *t == tool).unwrap();
    assert_eq!(AppTool::ALL[at - 1], AppTool::CreateCrm);
}

#[test]
fn the_fourteen_tools_that_change_a_crm_are_named_and_ordered_as_their_decision_says() {
    let names: Vec<_> = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.name().contains("_crm_"))
        .map(AppTool::name)
        .collect();
    assert_eq!(
        names,
        [
            "create_crm_action",
            "change_crm_action",
            "move_crm_action",
            "delete_crm_action",
            "create_crm_person",
            "change_crm_person",
            "delete_crm_person",
            "create_crm_company",
            "change_crm_company",
            "delete_crm_company",
            "create_crm_project",
            "change_crm_project",
            "delete_crm_project",
            "change_crm_stages",
        ]
    );
    let first = AppTool::ALL
        .iter()
        .position(|t| *t == AppTool::CreateCrmAction)
        .unwrap();
    assert_eq!(AppTool::ALL[first - 1], AppTool::ReadCrm);
    assert_eq!(AppTool::ALL[first + 14], AppTool::ReadAgenda12);
}

#[test]
fn the_three_agenda_12_tools_follow_the_crm_tools_read_first() {
    let first = AppTool::ALL
        .iter()
        .position(|t| *t == AppTool::ReadAgenda12)
        .unwrap();
    assert_eq!(AppTool::ALL[first - 1], AppTool::ChangeCrmStages);
    assert_eq!(AppTool::ALL[first + 1], AppTool::AddAgenda12Event);
    assert_eq!(AppTool::ALL[first + 2], AppTool::CloseAgenda12Event);
    assert_eq!(AppTool::ALL[first + 3], AppTool::FindOrCreateReporting);
    assert_eq!(AppTool::ALL[first + 4], AppTool::AddReportingEntry);
    assert_eq!(AppTool::ALL[first + 5], AppTool::ReadInOut);
}

#[test]
fn the_four_in_out_tools_follow_the_reporting_read_first_and_only_reading_changes_nothing() {
    let first = AppTool::ALL
        .iter()
        .position(|t| *t == AppTool::ReadInOut)
        .unwrap();
    let names: Vec<_> = AppTool::ALL[first..first + 5]
        .iter()
        .map(|tool| tool.name())
        .collect();
    assert_eq!(
        names,
        [
            "read_in_out",
            "add_in_or_out",
            "change_in_or_out",
            "delete_in_or_out",
            "add_to_inbox"
        ]
    );
    assert!(!AppTool::ReadInOut.changes_notes());
    assert!(AppTool::DeleteInOrOut.changes_notes());
    assert!(!AppTool::AddInOrOut.changes_a_crm());
    assert_eq!(
        AppTool::ReadInOut.part(),
        crate::app_tool_part::AppToolPart::InOut
    );
}

#[test]
fn the_reporting_tool_creates_a_file_so_the_web_guard_holds_it_and_it_targets_no_path() {
    let tool = AppTool::FindOrCreateReporting;
    assert_eq!(tool.name(), "find_or_create_reporting");
    assert_eq!(
        tool.full_name(),
        "mcp__malorean_notes__find_or_create_reporting"
    );
    assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
    assert!(tool.changes_notes());
    assert!(!tool.changes_a_crm());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), None);
    assert_eq!(tool.summary_key(), "outils-mcp-find-or-create-reporting");
}

#[test]
fn the_tool_that_adds_a_reporting_line_writes_a_file_so_the_web_guard_holds_it_and_it_targets_no_path()
 {
    let tool = AppTool::AddReportingEntry;
    assert_eq!(tool.name(), "add_reporting_entry");
    assert_eq!(tool.full_name(), "mcp__malorean_notes__add_reporting_entry");
    assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
    assert!(tool.changes_notes());
    assert!(!tool.changes_a_crm());
    assert!(tool.aims_at_a_workspace());
    assert!(!tool.uses_screen());
    assert_eq!(tool.target_field(), None);
    assert_eq!(tool.summary_key(), "outils-mcp-add-reporting-entry");
}

#[test]
fn each_agenda_12_tool_has_its_name_its_guard_and_its_target() {
    for (tool, name, changes) in [
        (AppTool::ReadAgenda12, "read_agenda_12", false),
        (AppTool::AddAgenda12Event, "add_agenda_12_event", true),
        (AppTool::CloseAgenda12Event, "close_agenda_12_event", true),
    ] {
        assert_eq!(tool.name(), name);
        assert_eq!(tool.full_name(), format!("mcp__malorean_notes__{name}"));
        assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
        assert_eq!(tool.changes_notes(), changes, "{name}");
        assert!(!tool.changes_a_crm(), "{name}");
        assert!(tool.aims_at_a_workspace(), "{name}");
        assert!(!tool.uses_screen(), "{name}");
        assert_eq!(tool.target_field(), Some("path"), "{name}");
    }
}

#[test]
fn each_tool_that_changes_a_crm_is_guarded_aims_at_a_workspace_and_targets_its_path() {
    let names = AppTool::ALL
        .into_iter()
        .filter(|tool| tool.name().contains("_crm_"))
        .map(AppTool::name);
    for name in names {
        let tool = AppTool::named(name).unwrap();
        assert!(tool.changes_notes(), "{name}");
        assert!(tool.changes_a_crm(), "{name}");
        assert!(tool.aims_at_a_workspace(), "{name}");
        assert!(!tool.uses_screen(), "{name}");
        assert_eq!(tool.target_field(), Some("path"), "{name}");
        assert_eq!(tool.full_name(), format!("mcp__malorean_notes__{name}"));
        assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
    }
}

#[test]
fn the_crm_changing_tools_are_said_in_one_sentence() {
    assert_eq!(
        crm_changing_tools_said(),
        "create_crm_action, change_crm_action, move_crm_action, delete_crm_action, \
         create_crm_person, change_crm_person, delete_crm_person, create_crm_company, \
         change_crm_company, delete_crm_company, create_crm_project, change_crm_project, \
         delete_crm_project or change_crm_stages"
    );
}

/// Ce que sait de lui un outil de création qui vise un titre : nom, nom de Claude Code, garde-fou
/// du web, espace de travail, écran, CRM, cible ; rend sa place dans `ALL`.
fn assert_creating_tool(tool: AppTool, name: &str) -> usize {
    assert_eq!(tool.name(), name);
    assert_eq!(tool.full_name(), format!("mcp__malorean_notes__{name}"));
    assert_eq!(AppTool::of_full_name(&tool.full_name()), Some(tool));
    assert_eq!(
        [
            tool.changes_notes(),
            tool.aims_at_a_workspace(),
            tool.uses_screen(),
            tool.changes_a_crm()
        ],
        [true, true, false, false]
    );
    assert_eq!(tool.target_field(), Some("title"));
    AppTool::ALL.iter().position(|t| *t == tool).unwrap()
}

#[test]
fn creating_a_canvas_comes_before_the_tools_that_fill_it() {
    let at = assert_creating_tool(AppTool::CreateCanvas, "create_canvas");
    assert_eq!(AppTool::ALL[at - 1], AppTool::ReplaceInNote);
    assert_eq!(AppTool::ALL[at + 1], AppTool::AddCanvasCard);
}

#[test]
fn creating_a_research_notebook_comes_before_adding_an_entry() {
    let at = assert_creating_tool(AppTool::CreateResearchNotebook, "create_research_notebook");
    assert_eq!(AppTool::ALL[at - 1], AppTool::AddAttachment);
    assert_eq!(AppTool::ALL[at + 1], AppTool::AddEntry);
}

#[test]
fn the_inbox_tool_follows_the_in_out_tools_and_changes_notes() {
    let first = AppTool::ALL
        .iter()
        .position(|t| *t == AppTool::AddToInbox)
        .unwrap();
    assert_eq!(AppTool::ALL[first - 1], AppTool::DeleteInOrOut);
    assert_eq!(AppTool::ALL[first + 1], AppTool::ViewedNote);
    assert_eq!(AppTool::AddToInbox.name(), "add_to_inbox");
    assert!(AppTool::AddToInbox.changes_notes());
    assert!(!AppTool::AddToInbox.changes_a_crm());
    assert_eq!(AppTool::AddToInbox.target_field(), None);
    assert_eq!(
        AppTool::AddToInbox.part(),
        crate::app_tool_part::AppToolPart::Inbox
    );
}
