//! Ce que l'IA lit des outils de l'IN/OUT (spécification `doc/specs/in-out.md`, § 8) : leurs descriptions (en
//! anglais, fiche 0110), dans les mots de l'application (IN, OUT, taille, poids, période), et l'entrée qu'ils
//! attendent.

use domain::app_tools::AppTool;
use serde_json::{Value, json};

use super::{Described, input, text};

fn integer(description: &str) -> Value {
    json!({ "type": "integer", "description": description })
}

fn in_or_out_path() -> Value {
    text("Path of the IN or OUT from the workspace, as `read_in_out` gives it: `in-out/name.md`.")
}

/// Ce que porte un IN ou un OUT, tel que l'ajout et la modification l'attendent.
fn draft() -> Value {
    json!({
        "title": text("The title: what was learnt or produced (`Read Clean Architecture`). Not empty."),
        "kind": text("`in` (what is learnt: reading an article, a book) or `out` (what is produced: writing \
                      an article, delivering a feature, releasing an application)."),
        "size": text("`small` (IN: an article; OUT: an article), `medium` (IN: a part of a book; OUT: a \
                      feature, not a tiny fix) or `large` (IN: a book; OUT: an application)."),
        "month": integer("The month, from 1 (January) to 12 (December)."),
        "year": integer("The year, four digits (`2026`). The month and the year cannot be after the current \
                         month of the Mac; the past has no limit."),
        "link": text("The title of a linked note (the article read, the note of the feature), without \
                      brackets; none if absent or empty."),
        "text": text("The free text of the IN or OUT (the body of its note); none if absent."),
    })
}

const DRAFT_REQUIRED: [&str; 5] = ["title", "kind", "size", "month", "year"];

fn read_in_out() -> Described {
    (
        "Reads the IN/OUT of the workspace for a period: the balance between what the user learns (IN) \
         and what they produce (OUT). Each IN or OUT has a size whose weight, in points, is set in the \
         Settings (by default SMALL 1, MEDIUM 3, LARGE 10). The period is the calendar year `year` \
         (January to December), or the `months` rolling months (3, 6 or 12: the current month, even \
         unfinished, and those before it); the current calendar year if neither is given, and giving \
         both is refused. Returns `current_year` and `current_month`, `weights`, `total` (`points_in`, \
         `points_out`, `count_in` and `count_out` by size SMALL, MEDIUM, LARGE, `percent_in` and \
         `percent_out`: shares of the points, whole numbers adding up to 100, absent when the period \
         has nothing), `months` (each month of the period, oldest first, with `future` for a month not \
         yet come and its `tally`, absent for a month without IN nor OUT), `entries` (each IN and OUT \
         of the period, most recent month first: `path`, `title`, `kind`, `size`, `month`, `year`, \
         `link`, `text`, `points`), `unreadable` (the files of `in-out/` left aside because their \
         header cannot be read, with `reason`: `title`, `size`, `month`, `year` or `future`) and \
         `years` (the years that have an IN or an OUT, and the current one). Refused while the IN/OUT \
         is not activated in the Settings of the workspace.",
        input(
            json!({
                "year": integer("A calendar year, four digits (`2026`)."),
                "months": integer("A number of rolling months: 3, 6 or 12."),
            }),
            &[],
        ),
    )
}

fn add_in_or_out() -> Described {
    (
        "Adds an IN (what the user learns) or an OUT (what they produce) to the IN/OUT of the \
         workspace, with the rules of the screen: a title, IN or OUT, a size, a month and a year that \
         cannot be after the current month nor before 1900. It is a note of the folder `in-out/` (created if needed), \
         named after its title without taking an existing name. Refused while the IN/OUT is not \
         activated in the Settings of the workspace. Returns `path`.",
        input(draft(), &DRAFT_REQUIRED),
    )
}

fn change_in_or_out() -> Described {
    (
        "Changes an IN or an OUT of the IN/OUT: it is given everything it carries (title, IN or OUT, \
         size, month and year, link, text), with the same rules as when adding (a month after the \
         current month is refused, and so is a year before 1900 unless the IN or OUT already carries an \
         older one). Only what differs is rewritten in its note; the rest of the file is \
         kept. Refused while the IN/OUT is not activated, or if the note is not an IN or an OUT of \
         `in-out/`. Returns `path`.",
        input(
            {
                let mut properties = draft();
                properties["path"] = in_or_out_path();
                properties
            },
            &["path", "title", "kind", "size", "month", "year"],
        ),
    )
}

fn delete_in_or_out() -> Described {
    (
        "Deletes an IN or an OUT of the IN/OUT: its note goes to the trash, from where it can be \
         restored like any note. Refused while the IN/OUT is not activated, or if the note is not an \
         IN or an OUT of `in-out/`. Returns `trash_path`, its path in the trash.",
        input(json!({ "path": in_or_out_path() }), &["path"]),
    )
}

/// Ce que fait l'un des quatre outils de l'IN/OUT, et l'entrée qu'il attend ; le dernier à qui le
/// catalogue demande.
pub(super) fn described(tool: AppTool) -> Described {
    match tool {
        AppTool::ReadInOut => read_in_out(),
        AppTool::AddInOrOut => add_in_or_out(),
        AppTool::ChangeInOrOut => change_in_or_out(),
        AppTool::DeleteInOrOut => delete_in_or_out(),
        _ => super::inbox::described(tool),
    }
}
