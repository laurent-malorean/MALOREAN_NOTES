//! La recherche, l'ordre de la liste, les liens entre notes et l'ouverture rapide, appelés comme le fait l'interface.

use crate::workspace_window::{call, ok, window};

use api::{
    LinkResolutionItem, LinkableItem, LinkingNoteItem, NoteListItem, SearchResultItem,
    WorkspaceNoteItem,
};
use serde_json::json;

#[test]
fn the_interface_searches_the_whole_workspace_by_its_query_argument() {
    let window = window(&[("a.md", "# Alpha\nété"), ("Travail/b.md", "# Bêta\nhiver")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let results: Vec<SearchResultItem> = ok(call(
        &window,
        "search_notes",
        json!({ "query": "ete", "order": "modified" }),
    ));
    assert_eq!(
        results.iter().map(|r| r.path.as_str()).collect::<Vec<_>>(),
        ["a.md"]
    );
}

#[test]
fn the_interface_chooses_the_order_of_the_list_by_its_order_argument() {
    let window = window(&[("a.md", "# alpha\npain"), ("b.md", "# Bêta\npain")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let paths = |command: &str, args: serde_json::Value| -> Vec<String> {
        let notes: Vec<NoteListItem> = ok(call(&window, command, args));
        notes.into_iter().map(|n| n.path).collect()
    };
    let by_title = json!({ "folder": "", "order": "title" });
    assert_eq!(paths("list_notes", by_title), ["a.md", "b.md"]);
    let by_date = json!({ "folder": "", "order": "modified" });
    assert_eq!(paths("list_notes", by_date), ["b.md", "a.md"]);
    let results: Vec<SearchResultItem> = ok(call(
        &window,
        "search_notes",
        json!({ "query": "pain", "order": "title" }),
    ));
    assert_eq!(results[0].path, "a.md");
}

#[test]
fn the_interface_follows_links_between_notes_by_title_and_path() {
    let window = window(&[
        ("courses.md", "# Courses"),
        ("b.md", "# Lundi\n[[courses]]"),
    ]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let resolved: Vec<LinkResolutionItem> = ok(call(
        &window,
        "resolve_links",
        json!({ "targets": ["Courses", "Mardi"] }),
    ));
    assert_eq!(
        resolved,
        [
            LinkResolutionItem::Found {
                path: "courses.md".into()
            },
            LinkResolutionItem::Missing
        ]
    );
    let linkable: Vec<LinkableItem> = ok(call(&window, "list_linkable", json!({})));
    assert_eq!(linkable.len(), 2);
    let backlinks: Vec<LinkingNoteItem> = ok(call(
        &window,
        "list_backlinks",
        json!({ "path": "courses.md" }),
    ));
    assert_eq!(
        backlinks
            .iter()
            .map(|n| n.title.as_str())
            .collect::<Vec<_>>(),
        ["Lundi"]
    );
}

#[test]
fn the_interface_lists_every_note_of_the_workspace_for_quick_open() {
    let window = window(&[("a.md", "# Alpha"), ("Travail/b.md", "# Bêta")]);
    call(&window, "reopen_last_workspace", json!({})).unwrap();
    let notes: Vec<WorkspaceNoteItem> = ok(call(&window, "list_all_notes", json!({})));
    assert_eq!(
        notes.iter().map(|n| n.path.as_str()).collect::<Vec<_>>(),
        ["Travail/b.md", "a.md"]
    );
}
