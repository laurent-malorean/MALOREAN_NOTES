//! Ce que l'IA lit des outils du CRM (fiche 0081) : leurs descriptions (en anglais, fiche 0110), dans les mots
//! de l'application (action, personne, entreprise, projet, étape, statut, colonne), et l'entrée
//! qu'ils attendent.

use domain::app_tools::AppTool;
use domain::mind_map::PALETTE;
use serde_json::{Value, json};

use super::{Described, input, text};

fn crm_path() -> Value {
    text("Path of the CRM from the workspace: `folder/clients.md` (a note `type: crm`).")
}

fn texts(description: &str) -> Value {
    json!({ "type": "array", "items": { "type": "string" }, "description": description })
}

pub(super) fn read_crm() -> Described {
    (
        "Reads a CRM as data, without the files of its records: what the screen shows. Returns \
         `path`, `title`, `today` (the day on the Mac), `stages` (the stages, between `TODO` and \
         `Done`), `tags` (the tags of the actions), `columns` (one per status, in order: `TODO`, \
         the stages, `Done`, `Cancel`), `people`, `companies`, `projects`, `nodata` (NODATA: the \
         people without a company), `unreadable` (unreadable records left aside), `truncated`. \
         Each column: `status` (the name to give to `move_crm_action`), `closed`, `count` and \
         `late` (the cards of the column and the late ones, filtered or not) and `actions` (the \
         visible cards, in column order). Each action: `ref` (its reference, for the other \
         tools), `fiche` (the path of its note, for `add_tags` and `remove_tags`), `title`, \
         `status`, `date`, `late_days` (late by that many days) or `due_today`, `people` (each \
         with `ref` and `company`, the company at the time it was given), `project` (reference), \
         `channel`, `color` (palette name), `tags`, `linked_notes` (note titles), `description`, \
         `checklists` (`index`, `name`, `items` with `index`, `done`, `text`) and `comments` \
         (`index`, `at`, `text`, in written order); whatever is empty is missing. Each person: \
         `ref`, `fiche`, `name`, `role`, `company` (reference; nothing for NODATA), `career` \
         (`company`, `from`, `to`), `email`, `phone`, `linkedin`, `notes`, `tally` (`open`, \
         `late`, `today`). Each company: `ref`, `fiche`, `name`, `site`, `sector`, `address`, \
         `phone`, `notes`, `people`, `tally`. Each project: `ref`, `fiche`, `name`, `color`, \
         `tags`, `tally`. The screen filters are optional and add up: an action is returned only \
         if it matches all of them. Limited: 34,000 characters for the actions, 16,000 for the \
         people, 10,000 for the companies, 6,000 for the projects; beyond that, `truncated` is \
         true and `message` says what is missing and how to go further (never a silent cut). The \
         CRMs of a workspace are listed with `search_notes` (`content_type`: `crm`). Refused if \
         the note is not a CRM.",
        input(
            json!({
                "path": crm_path(),
                "search": text("A word searched in the title, the description and the comments of the actions."),
                "person": text("The reference of a person: only their actions."),
                "company": text(
                    "The reference of a company, or `NODATA` for the people without a company: only the actions of one of its people (at the time they were given)."
                ),
                "projects": texts("The references of projects: only their actions (an action without a project is then hidden)."),
                "tags": texts("Tags: the actions that carry at least one of them."),
            }),
            &["path"],
        ),
    )
}

fn reference(what: &str) -> Value {
    text(&format!(
        "The reference {what}, the `ref` that `read_crm` gives (the name of its file without extension)."
    ))
}

fn operation(operations: &str) -> Value {
    text(&format!(
        "The interface gesture to perform, only one per call: {operations}."
    ))
}

fn integer(description: &str) -> Value {
    json!({ "type": "integer", "description": description })
}

fn color() -> Value {
    text(&format!(
        "A color of the application palette: {}. No other color (no hexadecimal).",
        PALETTE.join(", ")
    ))
}

pub(super) fn create_crm_action() -> Described {
    (
        "Creates an action in a CRM, like the action window of MALOREAN Notes: `title` alone is \
         enough (one line, not empty); the date is today and the status `TODO` without `status`. \
         Same refusals as the interface: empty title or title on several lines, `status` that is \
         not a column of the CRM (`read_crm` gives the columns), a person or project that does \
         not exist, color outside the palette, unknown \
         channel, invalid day. Each person given joins with their company at that time. Returns \
         `path`, `ref` (the reference of the action) and `fiche` (the path of its note, for \
         `add_tags`). Tags can also be added later with `add_tags` and `remove_tags` on `fiche`.",
        input(
            json!({
                "path": crm_path(),
                "title": text("The title of the action, on one line."),
                "status": text("The name of a column of the CRM (`TODO`, a stage, `Done`, `Cancel`); `TODO` if absent."),
                "date": text("The day the action is due, or was done: `2026-11-24`; today if absent."),
                "people": texts("The references of the people of the action."),
                "channel": text("The channel, one of `appel` (call), `e-mail`, `rendez-vous` (meeting), `courrier` (mail), `salon` (trade show), `réseau social` (social network) or `autre` (other)."),
                "project": reference("of the project of the action"),
                "color": color(),
                "tags": texts("The tags of the action, without `#`."),
                "linked_notes": texts("The titles of the notes linked to the action."),
                "description": text("The description, in Markdown."),
            }),
            &["path", "title"],
        ),
    )
}

pub(super) fn change_crm_action() -> Described {
    (
        "Changes an action of a CRM by a gesture of the action window, with the rules and \
         messages of the interface; only one gesture per call, named by `operation`. Fields: \
         `title` (`title`), `date` (`date`, `2026-11-24`), `channel` (`channel`; empty to remove \
         it), `project` (`project`, a reference; empty for \"No project\"), `color` (`color`; \
         empty to remove it), `linked_notes` (`linked_notes`, the whole list of note titles), \
         `add_person` and `remove_person` (`person`, a reference). Text: `description` (`text` \
         replaces the description), `add_checklist` (`name`), `rename_checklist` (`list`, \
         `name`), `remove_checklist` (`list`), `add_item` (`list`, `text`), `edit_item` (`list`, \
         `item`, `text`), `check_item` (`list`, `item`, `done`), `remove_item` (`list`, `item`), \
         `add_comment` (`text`, dated now: for a report on an action, add a comment rather than \
         rewriting the description), `edit_comment` (`comment`, `text`), `remove_comment` \
         (`comment`). A list, an item and a comment are designated by their `index` (starting at \
         0) as `read_crm` gives it. The status is changed with `move_crm_action`, the tags with \
         `add_tags` and `remove_tags`. Refused, changing nothing: action not found, empty title, invalid day, unknown color or \
         channel, person or project not found, list, item or comment that does not exist. Returns `path` and \
         `action` (the action as `read_crm` then gives it). The previous text is kept in the \
         version history of the record.",
        input(
            json!({
                "path": crm_path(),
                "action": reference("of the action"),
                "operation": operation(
                    "`title`, `date`, `channel`, `project`, `color`, `linked_notes`, `add_person`, \
                     `remove_person`, `description`, `add_checklist`, `rename_checklist`, \
                     `remove_checklist`, `add_item`, `edit_item`, `check_item`, `remove_item`, \
                     `add_comment`, `edit_comment`, `remove_comment`"
                ),
                "title": text("The new title (`title`)."),
                "date": text("The new day, `2026-11-24` (`date`)."),
                "channel": text("The channel (`channel`); empty to remove it."),
                "project": text("The reference of the project (`project`); empty for \"No project\"."),
                "color": text("The name of a palette color (`color`); empty to remove it."),
                "linked_notes": texts("The whole list of linked note titles (`linked_notes`)."),
                "person": reference("of the person (`add_person`, `remove_person`)"),
                "text": text("The text: description, item or comment."),
                "name": text("The name of the checklist."),
                "list": integer("The `index` of the checklist (starting at 0)."),
                "item": integer("The `index` of the item in its list (starting at 0)."),
                "done": json!({ "type": "boolean", "description": "`true` to check the item, `false` to uncheck it (`check_item`)." }),
                "comment": integer("The `index` of the comment (starting at 0, in written order)."),
            }),
            &["path", "action", "operation"],
        ),
    )
}

pub(super) fn move_crm_action() -> Described {
    (
        "Puts an action in a column of the Kanban of a CRM, like dragging its card: its status \
         becomes `status` (the name of a column: `TODO`, a stage, `Done`, `Cancel`) and its rank \
         is cleared. Without `before` or `at_end`, the card takes its place by its date; with \
         `before` (the reference of a card of the column), it is placed just before it; with \
         `at_end`, at the very bottom. A finished column (`Done`, `Cancel`) is not ordered by \
         hand: the requested place is ignored there. Refused: action not found, `status` that is not a column of this CRM, `before` with \
         `at_end`. Returns `path` and `action` (the action as `read_crm` then gives it).",
        input(
            json!({
                "path": crm_path(),
                "action": reference("of the action"),
                "status": text("The name of the destination column (capitals and accents ignored)."),
                "before": reference("of the card in front of which to place the action"),
                "at_end": json!({ "type": "boolean", "description": "`true` to place the action at the very bottom of the column." }),
            }),
            &["path", "action", "status"],
        ),
    )
}

pub(super) fn delete_crm_action() -> Described {
    (
        "Puts an action of a CRM in the trash of MALOREAN Notes, with its attachments (never \
         erased: the user can restore it like a note). Never delete anything unless the user \
         asks. Refused: action not found. Returns `path` and `deleted` (the reference).",
        input(
            json!({ "path": crm_path(), "action": reference("of the action") }),
            &["path", "action"],
        ),
    )
}

pub(super) fn create_crm_person() -> Described {
    (
        "Creates a person in a CRM, like \"New person\" in the interface: `name` is their full \
         name (first and last name), refused if it is empty, on several lines or already that of \
         another person of the CRM (capitals, accents and punctuation ignored). With `company`, \
         the person joins that company the same day and their career says so; without it, they \
         are in NODATA. The other fields are given afterwards with `change_crm_person`. Returns \
         `path`, `ref` (the reference of the person) and `fiche` (the path of their note, for \
         `add_tags`).",
        input(
            json!({
                "path": crm_path(),
                "name": text("The full name of the person."),
                "company": reference("of the company of the person; NODATA if absent"),
            }),
            &["path", "name"],
        ),
    )
}

pub(super) fn change_crm_person() -> Described {
    (
        "Changes a person of a CRM by an interface gesture, with its rules and messages; only one \
         gesture per call, named by `operation`: `rename` (`name`, the full name; refused if \
         empty or already taken), `field` (`field`: `role`, `email`, `phone` or `linkedin`, and \
         `value`; empty, the field is removed), `notes` (`notes` replaces the free notes), \
         `company` (\"Change company\": `company`, the reference of the new company, empty for \
         NODATA; `day` the day of the change, `2026-11-24`, today if absent; the previous period \
         of the career is closed on that day). An email that is already that of another person is \
         not refused: the reply carries `warning`. The tags are changed with `add_tags` and \
         `remove_tags`. Refused, changing nothing: person or company not found, name refused, unknown field, \
         invalid day. Returns `path` and `person` (the person as `read_crm` then gives it).",
        input(
            json!({
                "path": crm_path(),
                "person": reference("of the person"),
                "operation": operation("`rename`, `field`, `notes`, `company`"),
                "name": text("The new full name (`rename`)."),
                "field": text("The field: `role`, `email`, `phone` or `linkedin` (`field`)."),
                "value": text("The value of the field (`field`); empty to remove it."),
                "notes": text("The free notes, in Markdown (`notes`)."),
                "company": text("The reference of the new company (`company`); empty for NODATA."),
                "day": text("The day of the company change, `2026-11-24`; today if absent."),
            }),
            &["path", "person", "operation"],
        ),
    )
}

pub(super) fn delete_crm_person() -> Described {
    (
        "Puts a person of a CRM in the trash of MALOREAN Notes (never erased: the user can \
         restore it), and removes them from the list of people of each of their actions; the \
         actions stay. Never delete anything unless the user asks. Refused: person not found. \
         Returns `path` and `deleted` (the reference).",
        input(
            json!({ "path": crm_path(), "person": reference("of the person") }),
            &["path", "person"],
        ),
    )
}

pub(super) fn create_crm_company() -> Described {
    (
        "Creates a company in a CRM, like \"New company\" in the interface: `name` is its name, \
         refused if it is empty, on several lines or already that of another company of the CRM \
         (capitals, accents and punctuation ignored). The other fields are given afterwards with \
         `change_crm_company`. Returns `path`, `ref` (the reference of the company) and `fiche` \
         (the path of its note, for `add_tags`).",
        input(
            json!({ "path": crm_path(), "name": text("The name of the company.") }),
            &["path", "name"],
        ),
    )
}

pub(super) fn change_crm_company() -> Described {
    (
        "Changes a company of a CRM by an interface gesture, with its rules and messages; only \
         one gesture per call, named by `operation`: `rename` (`name`; refused if empty or \
         already taken), `field` (`field`: `site`, `sector`, `address` or `phone`, and `value`; \
         empty, the field is removed), `notes` (`notes` replaces the free notes). The tags are \
         changed with `add_tags` and `remove_tags`. Refused, changing nothing: company not found, name refused, unknown field. Returns `path` and \
         `company` (the company as `read_crm` then gives it).",
        input(
            json!({
                "path": crm_path(),
                "company": reference("of the company"),
                "operation": operation("`rename`, `field`, `notes`"),
                "name": text("The new name (`rename`)."),
                "field": text("The field: `site`, `sector`, `address` or `phone` (`field`)."),
                "value": text("The value of the field (`field`); empty to remove it."),
                "notes": text("The free notes, in Markdown (`notes`)."),
            }),
            &["path", "company", "operation"],
        ),
    )
}

pub(super) fn delete_crm_company() -> Described {
    (
        "Puts a company of a CRM in the trash of MALOREAN Notes (never erased: the user can \
         restore it). Each of its people moves to NODATA (their career keeps the company, closed \
         on that day); the actions keep the company of the time. Never delete anything unless the \
         user asks. Refused: company not found. Returns \
         `path` and `deleted` (the reference).",
        input(
            json!({ "path": crm_path(), "company": reference("of the company") }),
            &["path", "company"],
        ),
    )
}

pub(super) fn create_crm_project() -> Described {
    (
        "Creates a project in a CRM, like \"New project\" in the interface: `name` is its name, \
         refused if it is empty, on several lines or already that of another project of the CRM \
         (capitals, accents and punctuation ignored). Its color is the least used in the CRM, as \
         in the interface; `change_crm_project` changes it. Returns `path`, `ref` (the reference \
         of the project) and `fiche` (the path of its note, for `add_tags`).",
        input(
            json!({ "path": crm_path(), "name": text("The name of the project.") }),
            &["path", "name"],
        ),
    )
}

pub(super) fn change_crm_project() -> Described {
    (
        "Changes a project of a CRM by an interface gesture, with its rules and messages; only \
         one gesture per call, named by `operation`: `rename` (`name`; refused if empty or \
         already taken; its actions follow without any change) or `color` (`color`, a palette \
         color). The tags are changed with `add_tags` and `remove_tags`. Refused, changing \
         nothing: project not found, name refused, color \
         outside the palette. Returns `path` and `project` (the project as `read_crm` then gives \
         it).",
        input(
            json!({
                "path": crm_path(),
                "project": reference("of the project"),
                "operation": operation("`rename`, `color`"),
                "name": text("The new name (`rename`)."),
                "color": color(),
            }),
            &["path", "project", "operation"],
        ),
    )
}

pub(super) fn delete_crm_project() -> Described {
    (
        "Puts a project of a CRM in the trash of MALOREAN Notes (never erased: the user can \
         restore it); its actions move to \"No project\", never deleted. Never delete anything \
         unless the user asks. Refused: project not found. \
         Returns `path` and `deleted` (the reference).",
        input(
            json!({ "path": crm_path(), "project": reference("of the project") }),
            &["path", "project"],
        ),
    )
}

pub(super) fn change_crm_stages() -> Described {
    (
        "Changes the stages of a CRM, the Kanban columns between `TODO` and `Done`; only one \
         gesture per call, named by `operation`: `add` (`name`: a new stage, before `Done`), \
         `rename` (`from` the current name, `to` the new one; the actions of the stage follow it \
         and keep their rank), `remove` (`name`; its actions go back to `TODO`, their rank is \
         cleared), `move` (`name` and `index`, the place among the stages starting at 0). The \
         change touches several files: all together, or none. A stage name fits on one line, is \
         at most 40 characters long, is neither `TODO`, `Done` nor `Cancel` nor that of another \
         stage (capitals and accents ignored). Refused, changing nothing, with the message of the \
         interface: name refused, unknown stage. Returns `path` and `stages` (the stages).",
        input(
            json!({
                "path": crm_path(),
                "operation": operation("`add`, `rename`, `remove`, `move`"),
                "name": text("The name of the stage (`add`, `remove`, `move`)."),
                "from": text("The current name of the stage (`rename`)."),
                "to": text("The new name of the stage (`rename`)."),
                "index": integer("The place of the stage among the stages, starting at 0 (`move`)."),
            }),
            &["path", "operation"],
        ),
    )
}

/// Ce que fait l'un des quinze outils du CRM, et l'entrée qu'il attend ; à part de la liste des
/// autres outils pour que chaque fonction reste courte.
pub(super) fn described(tool: AppTool) -> Described {
    match tool {
        AppTool::ReadCrm => read_crm(),
        AppTool::CreateCrmAction => create_crm_action(),
        AppTool::ChangeCrmAction => change_crm_action(),
        AppTool::MoveCrmAction => move_crm_action(),
        AppTool::DeleteCrmAction => delete_crm_action(),
        AppTool::CreateCrmPerson => create_crm_person(),
        AppTool::ChangeCrmPerson => change_crm_person(),
        AppTool::DeleteCrmPerson => delete_crm_person(),
        AppTool::CreateCrmCompany => create_crm_company(),
        AppTool::ChangeCrmCompany => change_crm_company(),
        AppTool::DeleteCrmCompany => delete_crm_company(),
        AppTool::CreateCrmProject => create_crm_project(),
        AppTool::ChangeCrmProject => change_crm_project(),
        AppTool::DeleteCrmProject => delete_crm_project(),
        AppTool::ChangeCrmStages => change_crm_stages(),
        _ => super::agenda_12::described(tool),
    }
}
