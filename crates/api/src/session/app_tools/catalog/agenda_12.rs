//! Ce que l'IA lit des outils de l'agenda 12 (fiche 0104) : leurs descriptions (en anglais, fiche 0110), dans
//! les mots de l'application (agenda 12, événement, case, clore, archives), et l'entrée qu'ils attendent.

use domain::app_tools::AppTool;
use serde_json::{Value, json};

use super::{Described, input, text};

fn agenda_path() -> Value {
    text(
        "Path of the agenda 12 from the workspace: `folder/trade-shows.md` (a note \
         `type: agenda-12`).",
    )
}

fn integer(description: &str) -> Value {
    json!({ "type": "integer", "description": description })
}

/// Ce que fait l'un des trois outils de l'agenda 12, et l'entrée qu'il attend ; le dernier à qui le
/// catalogue demande, après ceux du CRM.
pub(super) fn described(tool: AppTool) -> Described {
    match tool {
        AppTool::ReadAgenda12 => read_agenda_12(),
        AppTool::AddAgenda12Event => add_agenda_12_event(),
        AppTool::CloseAgenda12Event => close_agenda_12_event(),
        _ => unreachable!(
            "un outil qui n'est ni du CRM ni de l'agenda 12 est décrit par le catalogue"
        ),
    }
}

fn read_agenda_12() -> Described {
    (
        "Reads an agenda 12 as data: the 12-month grid from January to December, as the screen \
         shows it. Returns `path`, `title`, `columns` (3, 4 or 6), `tags` (the tags of the events \
         in the grid), `cells` (the 12 cells in order, each with `month` from 1 to 12, `name` and \
         `events`, in cell order: ascending year, then day, then title; events without a year come \
         last), `unreadable` (unreadable events, left aside). Each event: `path` (its note, for \
         `read_note`, `replace_in_note`, `add_tags`, `remove_tags`, `close_agenda_12_event`), \
         `title`, `month`, `day`, `year`, `end_day`, `end_month` (the end of a multi-day event), \
         `country` (ISO 3166-1 code), `country_name`, `city`, `tags`, `line` (the screen line: \
         `10–13/02 [2027] – 🇩🇪 (Nuremberg) – Embedded World trade show`) and, for a closed \
         event, `closed_on`; whatever is empty is missing. The text of an event is not included: \
         read it with `read_note`. `tag` keeps only the events that carry that tag; \
         `include_archives` adds `archives`, the closed events, from the most recently closed to \
         the oldest. Limited to 60,000 characters; beyond that, `truncated` is true and `message` \
         says what is missing (never a silent cut). Refused if the note is not an agenda 12.",
        input(
            json!({
                "path": agenda_path(),
                "tag": text("A tag: only the events of the grid that carry it."),
                "include_archives": json!({
                    "type": "boolean",
                    "description": "Add the closed events (`archives`). False by default.",
                }),
            }),
            &["path"],
        ),
    )
}

fn add_agenda_12_event() -> Described {
    (
        "Creates an event in an agenda 12: a note stored in its events folder, named after its \
         title, in the cell of its month. An event has a title and a month (`month`, from 1 for \
         January to 12 for December); the day (`day`), the year (`year`), the end (`end_day`, with \
         `end_month` if it falls in a different month than the start; an end requires a start \
         day), the country (`country`, two-letter ISO 3166-1 code: `FR`, `DE`), the city (`city`) \
         and the tags (`tags`) are optional. Same refusals as on screen: empty title, a day that \
         does not exist in the month (31 February, 29 February of a non-leap year), an end before \
         the start or without a start day, unknown country. The text of the event is then written \
         with `replace_in_note`. Returns `path` (the event's note), `agenda` and `event` (all its \
         fields, as in `read_agenda_12`).",
        input(
            json!({
                "path": agenda_path(),
                "title": text("The title of the event."),
                "month": integer("The start month, from 1 (January) to 12 (December): its cell."),
                "day": integer("The start day."),
                "year": integer("The start year."),
                "end_day": integer("The end day of a multi-day event."),
                "end_month": integer("The end month, from 1 to 12, if it differs from the start month."),
                "country": text("The country code: `FR`, `DE`, `US`."),
                "city": text("The city."),
                "tags": json!({
                    "type": "array",
                    "items": { "type": "string" },
                    "description": "The tags, without `#`.",
                }),
            }),
            &["path", "title", "month"],
        ),
    )
}

fn close_agenda_12_event() -> Described {
    (
        "Closes an event of an agenda 12, like the Close button: it leaves the grid and goes into \
         the archives of its agenda 12 (the `archives/` subfolder of its events folder), keeping \
         the day it was closed; it keeps all its fields and its text. With `prepare_next` set to \
         true (\"Close and prepare the next one\"), a copy takes over its title, its month, its \
         country, its city and its tags, with no day, no year, no end and no text, and appears in \
         the grid: do this when the event comes back every year. Never close anything unless the \
         user asks. Refused if the event is already closed. Returns `closed` (the new path of the \
         note, in the archives) and `successor` (the path of the copy, or null).",
        input(
            json!({
                "path": text(
                    "Path of the event's note: `folder/trade-shows/embedded-world-trade-show.md` \
                     (the `path` of an event from `read_agenda_12`)."
                ),
                "prepare_next": json!({
                    "type": "boolean",
                    "description": "Create the copy that prepares the next one. False by default.",
                }),
            }),
            &["path"],
        ),
    )
}
