use super::*;

#[test]
fn every_tool_is_in_exactly_one_part_and_every_part_has_tools() {
    for tool in AppTool::ALL {
        let parts: Vec<_> = AppToolPart::ALL
            .into_iter()
            .filter(|part| part.tools().contains(&tool))
            .collect();
        assert_eq!(parts.len(), 1, "{tool:?}");
        assert_eq!(tool.part(), parts[0]);
    }
    let listed: usize = AppToolPart::ALL.iter().map(|part| part.tools().len()).sum();
    assert_eq!(listed, AppTool::ALL.len());
    assert!(AppToolPart::ALL.iter().all(|part| !part.tools().is_empty()));
}

#[test]
fn the_parts_are_those_of_the_pages_of_the_mcp_documentation_in_their_order() {
    let ids: Vec<_> = AppToolPart::ALL.iter().map(|part| part.id()).collect();
    assert_eq!(
        ids,
        [
            "workspaces-and-screen",
            "search",
            "notes",
            "folders",
            "tags-and-pins",
            "favorites",
            "history",
            "templates",
            "attachments",
            "research-notebook",
            "mind-map",
            "canvas",
            "crm",
            "agenda-12",
            "reporting",
            "in-out",
            "inbox"
        ]
    );
}

#[test]
fn the_tools_of_a_part_are_named_after_their_page() {
    let names = |part: AppToolPart| -> Vec<&'static str> {
        part.tools().iter().map(|tool| tool.name()).collect()
    };
    assert_eq!(
        names(AppToolPart::Notes),
        [
            "read_note",
            "create_note",
            "replace_in_note",
            "rename_note",
            "move_note",
            "trash_note"
        ]
    );
    assert_eq!(AppToolPart::MindMap.tools().len(), 9);
    assert_eq!(AppToolPart::Canvas.tools().len(), 12);
    assert_eq!(AppToolPart::Crm.tools().len(), 16);
    assert_eq!(AppToolPart::Agenda12.tools().len(), 3);
    assert_eq!(AppToolPart::Attachments.tools(), [AppTool::AddAttachment]);
    assert_eq!(AppTool::ShowNote.part(), AppToolPart::WorkspacesAndScreen);
    assert_eq!(AppTool::LinkingNotes.part(), AppToolPart::Search);
}

#[test]
fn the_reporting_part_holds_the_tool_that_finds_the_reporting_then_the_tool_that_adds_a_line() {
    assert_eq!(
        AppToolPart::Reporting.tools(),
        [AppTool::FindOrCreateReporting, AppTool::AddReportingEntry]
    );
    assert_eq!(
        AppTool::FindOrCreateReporting.part(),
        AppToolPart::Reporting
    );
    assert_eq!(AppTool::AddReportingEntry.part(), AppToolPart::Reporting);
}

#[test]
fn the_key_of_a_summary_is_the_name_of_the_tool_with_dashes() {
    assert_eq!(AppTool::ReadNote.summary_key(), "outils-mcp-read-note");
    assert_eq!(
        AppTool::AddAgenda12Event.summary_key(),
        "outils-mcp-add-agenda-12-event"
    );
    let keys: std::collections::HashSet<_> =
        AppTool::ALL.iter().map(|tool| tool.summary_key()).collect();
    assert_eq!(keys.len(), AppTool::ALL.len());
}
