//! Ce que Claude lit de chaque outil de l'application : son nom, ce qu'il fait, et ce qu'il
//! attend (schéma JSON de son entrée), dans les mots de l'application (fiche 0040). Ces textes sont
//! écrits pour les IA, en anglais, dans toutes les langues de l'interface (fiche 0110) ; le résumé
//! que lit l'humain est dans le catalogue de textes (`locales/<langue>/outils-mcp.ftl`).

use domain::app_tools::AppTool;
use serde_json::{Value, json};

use super::catalog_mind_map::{
    add_mind_map_child, add_mind_map_root, add_mind_map_sibling, color_mind_map_node,
    delete_mind_map_node, edit_mind_map_node, move_mind_map_node, read_mind_map,
};

mod agenda_12;
mod canvas;
mod crm;
mod favorites;
mod in_out;
mod inbox;
mod notebook;
mod reporting;

/// Un champ texte de l'entrée d'un outil, décrit pour Claude.
pub(super) fn text(description: &str) -> Value {
    json!({ "type": "string", "description": description })
}

/// Le chemin d'une note, tel que les outils l'attendent.
fn note_path() -> Value {
    text("Path of the note from the workspace: `folder/name.md`.")
}

/// Un dossier depuis l'espace de travail, la racine par défaut.
fn folder() -> Value {
    text("The folder from the workspace: `Work/Projects`; the root if absent.")
}

/// L'identifiant d'une version.
fn version() -> Value {
    text("The id of the version, as `list_versions` gives it: `2026-11-18 14h30`.")
}

/// Une liste d'étiquettes.
fn tag_list() -> Value {
    json!({
        "type": "array",
        "items": { "type": "string" },
        "description": "The tags, without `#`: `[\"home\", \"garden\"]`.",
    })
}

/// L'entrée d'un outil : ses champs, et ceux qu'il exige.
pub(super) fn input(properties: Value, required: &[&str]) -> Value {
    json!({ "type": "object", "properties": properties, "required": required })
}

/// Ce que fait un outil, et l'entrée qu'il attend.
pub(super) type Described = (&'static str, Value);

fn list_workspaces() -> Described {
    (
        "The workspaces the user allowed for AIs (checkboxes of the \"Connect an AI\" tab of the \
         Settings), by name: `name`, and `open` for the one that is open on the user's side. No \
         other workspace is visible. If the list is empty, `message` says the user must check \
         one. The other tools aim at the open workspace; to aim at another one from this list, \
         give its name in their `workspace` parameter.",
        input(json!({}), &[]),
    )
}

fn search_notes() -> Described {
    (
        "Searches the notes of the workspace with the MALOREAN Notes index, without browsing the \
         files: the notes that contain all the words of `query` (capitals and accents ignored; \
         each word is also searched inside a longer word: \"tomy\" finds \"anatomy\", this is not \
         a whole-word search), and/or that carry the tag `tag`, and/or stored in `folder` \
         (subfolders included), and/or of a content type (`note`, `cahier-de-recherche`, \
         `carte-mentale`, `crm` or a CRM record: `crm-entreprise`, `crm-personne`, `crm-action`, \
         `crm-projet`, `agenda-12` and its event `agenda-12-evenement`, `reporting`, a weekly \
         reporting, `in` and `out`, the IN and OUT of the IN/OUT, or `inbox`, an item of the Inbox). Returns 100 notes at most: path, title, folder, tags, and an excerpt around the words found; with `query`, \
         also `matches`, the number of occurrences of the searched words in the whole text of \
         the note (inside words too): it helps to judge relevance, a single result may be a word \
         found by chance inside a longer word, and `read_note` reads the whole note to confirm \
         it; for a CRM or a record, also `type` and, for a record, `crm`, the path of its CRM; \
         for an agenda 12 or an event, also `type` and, for an event, `agenda`, the path of its \
         agenda 12; for a weekly reporting, an IN, an OUT or an item of the Inbox, also `type`.",
        input(
            json!({
                "query": text("The words searched in the text of the notes, each also inside a longer word (`tomy` finds `anatomy`)."),
                "tag": text("A tag the notes must carry."),
                "folder": text("A folder from the workspace: `Work/Projects`."),
                "content_type": text(
                    "A content type: `note`, `cahier-de-recherche`, `carte-mentale`, `crm`, \
                     `crm-entreprise`, `crm-personne`, `crm-action`, `crm-projet`, `agenda-12`, \
                     `agenda-12-evenement`, `reporting`, `in`, `out` or `inbox`."
                ),
            }),
            &[],
        ),
    )
}

fn search_by_meaning() -> Described {
    (
        "Searches notes by what they say, not by their exact words: to use when you do not know \
         the words used in the notes (an idea, a question, a synonym). `question` is written as a \
         natural sentence. Returns the closest notes, best ranked first: path, title, and the \
         excerpt found (title of the section, then the beginning of its text); for a CRM or a \
         CRM record, also `type` and, for a record, `crm`, the path of its CRM. If meaning is not \
         available (model not downloaded, computation not finished), the search by words answers \
         alone, and `reason` says why: tell the user.",
        input(
            json!({
                "question": text("What is searched, in one sentence: `how I decided on the budget`."),
                "limit": json!({
                    "type": "integer",
                    "description": "How many notes at most (10 by default, 100 at most).",
                }),
            }),
            &["question"],
        ),
    )
}

fn list_tags() -> Described {
    (
        "Lists the tags of the workspace, each with its number of notes.",
        input(json!({}), &[]),
    )
}

fn list_folders() -> Described {
    (
        "The folder tree of the workspace: `folders`, the paths of all the folders from the \
         workspace root (`Animals`, `Animals/Dogs`), in the order of the MALOREAN Notes tree \
         (each folder followed by its subfolders, in alphabetical order), without the root; an \
         empty folder is there too. Hidden folders, attachment folders (`….assets`), \
         `node_modules` and the trash are not part of it, nor are the folders of the records of \
         a CRM (`clients/` for `clients.md`): a CRM is read and changed with the CRM tools. The \
         notes of a folder are listed with `search_notes` (`folder` parameter).",
        input(json!({}), &[]),
    )
}

fn linking_notes() -> Described {
    (
        "The incoming links of a note: the notes where a `[[title]]` link designates it; an \
         action of a CRM designates it by its linked notes, its description or a comment. For a \
         CRM record, `type` and `crm` (the path of its CRM) are added.",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

fn read_note() -> Described {
    (
        "The whole text of a simple note, to read it or to copy an exact text from it (for \
         example the `old_text` of `replace_in_note`). Returns `path`, `title`, `header` (the \
         header, that is the properties, as written in the file, `---` lines included; empty if \
         the note has none), `body` (all the rest; `header` followed by `body` gives back the \
         file identically), `characters` (the number of characters of the whole body) and \
         `truncated`. A body of more than 60,000 characters is cut at the end of a line: \
         `truncated` is then true and `message` says so, the rest cannot be read with this tool \
         (look for it with `search_notes`). Refused, with an error that says what to do, for a \
         research notebook (it is created with `create_research_notebook`, entries are added \
         with `add_entry`; `search_notes` finds its entries), a mind map (read it with \
         `read_mind_map`), a CRM or a CRM record, a note not found; a canvas is read with \
         `read_canvas` (it is created with `create_canvas`), a CRM and its records with \
         `read_crm`.",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

fn list_templates() -> Described {
    (
        "The names of the note templates (the notes of the templates folder chosen by the user), \
         without their text.",
        input(json!({}), &[]),
    )
}

fn list_versions() -> Described {
    (
        "The version history of a note: each version kept by MALOREAN Notes, the most recent \
         first, with its id and its date.",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

fn read_version() -> Described {
    (
        "The text of a version of a note, designated by the id that `list_versions` gives \
         (`2026-11-18 14h30`).",
        input(
            json!({
                "path": note_path(),
                "version": version(),
            }),
            &["path", "version"],
        ),
    )
}

fn create_note() -> Described {
    (
        "Creates a note following the rules of MALOREAN Notes: title `# title` at the top, file \
         name derived from the title (without overwriting another note), in `folder` (the root \
         by default; created with its parents if it does not exist), with `text` under the \
         title. Returns its path. A note is Markdown: a canvas is created with `create_canvas`, \
         a research notebook with `create_research_notebook`, a mind map with `create_mind_map`, \
         a CRM with `create_crm`.",
        input(
            json!({
                "title": text("The title of the note."),
                "folder": folder(),
                "text": text("The text of the note, in Markdown, under its title."),
            }),
            &["title"],
        ),
    )
}

fn create_folder() -> Described {
    (
        "Creates a folder in the workspace, with each of the folders missing on its path; a \
         folder that already exists is left as it is. To call before `create_note` for a new \
         folder. Returns its path.",
        input(
            json!({
                "path": text(
                    "The path of the folder from the workspace root, separated by `/` \
                     (`Animals/Dogs`).",
                ),
            }),
            &["path"],
        ),
    )
}

/// Le chemin d'un dossier, tel que les outils de dossier l'attendent.
fn folder_path() -> Value {
    text("The path of the folder from the workspace root, separated by `/`: `Animals/Dogs`.")
}

fn rename_folder() -> Described {
    (
        "Renames a folder: it stays in place, with everything it contains (notes, subfolders, \
         attachments, version history; the search index follows). The `[[Folder/title]]` links \
         that write it are not rewritten, as in the application: the folder is only a precision \
         there, the link stays valid as long as the title is unique. Refused, changing nothing, \
         with the message of the application: empty name, hidden (starts with `.`), ending with \
         `.assets`, `node_modules`, containing `/` or `\\`; name already taken by a neighbor \
         folder; folder not found; the workspace root (empty path). Returns the new path of the \
         folder.",
        input(
            json!({
                "path": folder_path(),
                "name": text("The new name of the folder, without `/`: `Hunting dogs`."),
            }),
            &["path", "name"],
        ),
    )
}

fn move_folder() -> Described {
    (
        "Moves a folder into another one, with everything it contains (notes, subfolders, \
         attachments, version history; the search index follows). It keeps its name. The \
         `[[Folder/title]]` links are not rewritten (see `rename_folder`). Refused, changing \
         nothing: folder not found or destination folder not found; destination folder that is \
         the folder itself or one of its subfolders; a folder of the same name already in the \
         destination folder; the workspace root. Returns the new path of the folder.",
        input(
            json!({
                "path": folder_path(),
                "folder": text("The destination folder from the workspace root; `` for the root."),
            }),
            &["path", "folder"],
        ),
    )
}

fn trash_folder() -> Described {
    (
        "Puts a folder, with everything it contains (notes, subfolders, attachments, history), \
         in the MALOREAN Notes trash, at its original path (`Name 2` if it is already there): \
         never erased, the user can restore it; a CRM of the folder goes with its records when \
         their folder is inside this one. Refused: folder not found; the workspace root (empty \
         path). Returns `trashed`, its path in the trash.",
        input(json!({ "path": folder_path() }), &["path"]),
    )
}

fn create_note_from_template() -> Described {
    (
        "Creates a note from a note template: MALOREAN Notes applies the template (date, time \
         and title replaced); no need to read the template. `template` is the name that \
         `list_templates` gives. Returns its path.",
        input(
            json!({
                "template": text("The name of the template, as `list_templates` gives it."),
                "title": text("The title of the new note."),
                "folder": folder(),
            }),
            &["template", "title"],
        ),
    )
}

fn trash_note() -> Described {
    (
        "Puts a note in the MALOREAN Notes trash (never erased: the user can restore it), with \
         its attachments and its history. A CRM goes with its records (companies, people, \
         actions, projects, with their attachments) and comes back with them on restore; an \
         ordinary note stored in the records folder stays in place.",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

fn rename_note() -> Described {
    (
        "Changes the title of a content as \"Rename…\" does on screen: its file and its \
         attachments folder are renamed, its links to its attachments follow; a CRM or an agenda \
         12 takes along the folder of its records or of its events, a canvas takes the name of \
         the title. Refuses a CRM record, an empty title or a name already taken. Returns its \
         new path and the notes where a `[[old title]]` link pointed to it (to be fixed with \
         `read_note` and `replace_in_note` if needed).",
        input(
            json!({ "path": note_path(), "title": text("The new title.") }),
            &["path", "title"],
        ),
    )
}

fn move_note() -> Described {
    (
        "Moves a note into another folder, with its attachments and its history; a name already \
         taken gets a suffix. A CRM takes its records along (its records folder gets the same \
         suffix as it); an ordinary note stored in the records folder stays in place. Returns \
         its new path.",
        input(
            json!({ "path": note_path(), "folder": text("The destination folder from the workspace; an empty text for the root. Required: an absent `folder` is refused, never the root.") }),
            &["path", "folder"],
        ),
    )
}

fn restore_version() -> Described {
    (
        "Puts back into a note the text of one of its versions (id from `list_versions`); its \
         current text is first kept as a version.",
        input(
            json!({ "path": note_path(), "version": version() }),
            &["path", "version"],
        ),
    )
}

fn replace_in_note() -> Described {
    (
        "Replaces a text with another in the text of a simple note, with the rules of MALOREAN \
         Notes: the previous text is kept in the version history, the search index follows, the \
         header (properties) and the rest of the note do not move. `old_text` is copied \
         identically (capitals, accents, spaces, line breaks; never a pattern) and searched in \
         the whole file, header included: read the note first with `read_note` to copy it \
         exactly. To insert, replace a line with itself followed by the new text; to delete, \
         give an empty `new_text`. Refused, changing nothing, with an error that says what to \
         do: `old_text` not found or empty or identical to `new_text`; `old_text` repeated (the \
         error gives the number of occurrences and their lines: add text around it so that it \
         appears only once, or pass `replace_all` as true to replace them all); the note is a \
         research notebook (use `add_entry`; `create_research_notebook` creates one), a mind map \
         (read it with `read_mind_map`, change it with `add_mind_map_child` and the other mind \
         map tools), a canvas (use `read_canvas` and the canvas tools; `create_canvas` creates \
         one) or a CRM or a CRM record (use `read_crm` and the CRM tools). If the replacement \
         changes the `# …` title, the file is renamed after the new title: then use the `path` \
         returned, and think of the notes that link to it (see `rename_note`). If the file cannot \
         be renamed, the text is still replaced and the note keeps its `path`: the result then \
         has a `warning`. Returns `path`, `title` and `replacements` (the number of \
         replacements).",
        input(
            json!({
                "path": note_path(),
                "old_text": text("The text to replace, exact, on one or several lines; never empty."),
                "new_text": text("The new text; empty to delete `old_text`."),
                "replace_all": json!({
                    "type": "boolean",
                    "description": "true to replace all the occurrences of `old_text`; false (the default) refuses a text that appears several times.",
                }),
            }),
            &["path", "old_text", "new_text"],
        ),
    )
}

fn add_tags() -> Described {
    (
        "Adds tags to the header of a note, without touching the rest.",
        input(
            json!({ "path": note_path(), "tags": tag_list() }),
            &["path", "tags"],
        ),
    )
}

fn remove_tags() -> Described {
    (
        "Removes tags from the header of a note, without touching the rest.",
        input(
            json!({ "path": note_path(), "tags": tag_list() }),
            &["path", "tags"],
        ),
    )
}

fn pin_note() -> Described {
    (
        "Pins a note at the top of the list of notes.",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

fn unpin_note() -> Described {
    (
        "Unpins a note.",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

fn add_attachment() -> Described {
    (
        "Adds to a note, as an attachment, an image or a PDF already stored in the workspace: it \
         is copied into the attachments folder of the note (the original file stays where it \
         is) and its link is added at the end of the note.",
        input(
            json!({
                "path": note_path(),
                "file": text("The file to attach, from the workspace: `Documents/plan.pdf`."),
            }),
            &["path", "file"],
        ),
    )
}

fn create_mind_map() -> Described {
    (
        "Creates a mind map (a note whose header carries `type: carte-mentale`) following the \
         rules of MALOREAN Notes: title `# title` at the top, file name derived from the title \
         (without overwriting another note), in `folder` (the root by default; created with its \
         parents if it does not exist). `content`, optional, is the starting list: one `- ` \
         bullet per node, 2 spaces of indentation per level, `> text` under a bullet for its \
         detail, ` <!-- couleur: rouge -->` at the end of a bullet for its color (rouge, orange, \
         jaune, vert, turquoise, bleu, violet, rose, marron, ardoise). Returns its path. \
         Afterwards, the map is read with `read_mind_map` and changed with \
         `add_mind_map_child`, `add_mind_map_sibling`, `add_mind_map_root`, \
         `edit_mind_map_node`, `color_mind_map_node`, `move_mind_map_node` and \
         `delete_mind_map_node`; the `racines` property of the header is kept by the \
         application.",
        input(
            json!({
                "title": text("The title of the map."),
                "folder": folder(),
                "content": text("The starting bullet list; an empty map if absent."),
            }),
            &["title"],
        ),
    )
}

fn create_crm() -> Described {
    (
        "Creates a CRM (a note whose header carries `type: crm`) following the rules of \
         MALOREAN Notes: title `# title` at the top, file name derived from the title (without \
         overwriting another note), in `folder` (the root by default; created with its parents \
         if it does not exist). The title fits on one line and is not empty. Returns its path. \
         Afterwards, the CRM is read with `read_crm` and changed with the CRM tools \
         (`create_crm_action`, `change_crm_action`, `create_crm_person`…): its records are never \
         written by hand.",
        input(
            json!({
                "title": text("The title of the CRM."),
                "folder": folder(),
            }),
            &["title"],
        ),
    )
}

fn viewed_note() -> Described {
    (
        "What the user is looking at in MALOREAN Notes: the note open in the active column (path \
         and title, or nothing) and the text selected in it (empty if none), with the name of \
         the workspace. Useful when they speak of \"this note\" or \"this passage\".",
        input(json!({}), &[]),
    )
}

fn show_note() -> Described {
    (
        "Shows a note to the user: MALOREAN Notes opens it in the active column (for example the \
         note you just created or found).",
        input(json!({ "path": note_path() }), &["path"]),
    )
}

/// Ce que fait l'outil, et l'entrée qu'il attend.
fn described(tool: AppTool) -> Described {
    match tool {
        AppTool::ListWorkspaces => list_workspaces(),
        AppTool::SearchNotes => search_notes(),
        AppTool::SearchByMeaning => search_by_meaning(),
        AppTool::ListTags => list_tags(),
        AppTool::ListFolders => list_folders(),
        AppTool::LinkingNotes => linking_notes(),
        AppTool::ReadNote => read_note(),
        AppTool::ReadMindMap => read_mind_map(),
        AppTool::AddMindMapChild => add_mind_map_child(),
        AppTool::AddMindMapSibling => add_mind_map_sibling(),
        AppTool::AddMindMapRoot => add_mind_map_root(),
        AppTool::EditMindMapNode => edit_mind_map_node(),
        AppTool::ColorMindMapNode => color_mind_map_node(),
        AppTool::MoveMindMapNode => move_mind_map_node(),
        AppTool::DeleteMindMapNode => delete_mind_map_node(),
        AppTool::ReadCanvas => canvas::read_canvas(),
        AppTool::ListTemplates => list_templates(),
        AppTool::ListVersions => list_versions(),
        AppTool::ReadVersion => read_version(),
        AppTool::CreateNote => create_note(),
        AppTool::CreateFolder => create_folder(),
        AppTool::RenameFolder => rename_folder(),
        AppTool::MoveFolder => move_folder(),
        AppTool::TrashFolder => trash_folder(),
        AppTool::CreateNoteFromTemplate => create_note_from_template(),
        AppTool::TrashNote => trash_note(),
        AppTool::RenameNote => rename_note(),
        AppTool::MoveNote => move_note(),
        AppTool::RestoreVersion => restore_version(),
        AppTool::ReplaceInNote => replace_in_note(),
        AppTool::CreateCanvas => canvas::create_canvas(),
        AppTool::AddCanvasCard => canvas::add_canvas_card(),
        AppTool::ChangeCanvasCard => canvas::change_canvas_card(),
        AppTool::MoveCanvasCard => canvas::move_canvas_card(),
        AppTool::ResizeCanvasCard => canvas::resize_canvas_card(),
        AppTool::RemoveCanvasCard => canvas::remove_canvas_card(),
        AppTool::AddCanvasArrow => canvas::add_canvas_arrow(),
        AppTool::ChangeCanvasArrow => canvas::change_canvas_arrow(),
        AppTool::RemoveCanvasArrow => canvas::remove_canvas_arrow(),
        AppTool::AddCanvasGroup => canvas::add_canvas_group(),
        AppTool::ChangeCanvasGroup => canvas::change_canvas_group(),
        AppTool::AddTags => add_tags(),
        AppTool::RemoveTags => remove_tags(),
        AppTool::PinNote => pin_note(),
        AppTool::UnpinNote => unpin_note(),
        AppTool::AddFavorite => favorites::add_favorite(),
        AppTool::RemoveFavorite => favorites::remove_favorite(),
        AppTool::ListFavorites => favorites::list_favorites(),
        AppTool::AddAttachment => add_attachment(),
        AppTool::CreateResearchNotebook => notebook::create_research_notebook(),
        AppTool::AddEntry => notebook::add_entry(),
        AppTool::CreateMindMap => create_mind_map(),
        AppTool::CreateCrm => create_crm(),
        AppTool::FindOrCreateReporting => reporting::find_or_create_reporting(),
        AppTool::AddReportingEntry => reporting::add_reporting_entry(),
        AppTool::ViewedNote => viewed_note(),
        AppTool::ShowNote => show_note(),
        other => crm::described(other),
    }
}

/// Le paramètre facultatif qui choisit l'espace de travail d'un outil (fiche 0074).
fn workspace() -> Value {
    text(
        "The name of a workspace allowed for AIs (see `list_workspaces`); the workspace open on \
         the user's side if absent. An unknown or non-allowed name is refused.",
    )
}

/// L'outil tel que `tools/list` le donne à Claude : tout outil qui vise un espace de travail
/// accepte le paramètre `workspace`.
pub(super) fn tool_description(tool: AppTool) -> Value {
    let (description, mut input_schema) = described(tool);
    if tool.aims_at_a_workspace() {
        input_schema["properties"]["workspace"] = workspace();
    }
    json!({ "name": tool.name(), "description": description, "inputSchema": input_schema })
}

#[cfg(test)]
#[path = "catalog_tests.rs"]
mod tests;
