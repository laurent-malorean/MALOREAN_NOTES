//! Ce que l'IA lit de l'outil du reporting de la semaine : sa description (en anglais, fiche 0110), dans les mots
//! de l'application (reporting, semaine, jours actifs), et l'entrée qu'il attend.

use serde_json::json;

use super::{Described, input, text};

pub(super) fn find_or_create_reporting() -> Described {
    (
        "Finds the weekly reporting of a week, or creates it if the week has none yet, with the \
         rules of MALOREAN Notes (the settings of the workspace: the reportings folder, the first \
         day of the week and the active days, all chosen by the user in the Settings). Without \
         `date`, the week that contains today; with `date`, the week that contains that day \
         (any day of the week will do). The week belongs to the year of its fourth day, and week \
         1 is the one whose fourth day falls from 1 to 7 January: the last days of December can \
         belong to week 1 of the next year, the first days of January to the last week of the \
         year before. The reporting is a note (`type: reporting`) named `NN-DDMon-DDMon.md` in \
         the folder of its year (`agenda52/2026/49-30Nov-06Dec.md`): a new one holds a title and \
         one `##` section per active day. A week that already has a file (a name that starts with \
         its number and a dash) is never given a second one, and an existing file is neither \
         read nor rewritten. It fills nothing: afterwards, read it with `read_note` and write in \
         it with `replace_in_note`, like any note. Returns `path`, `week` (the number of the \
         week in its year), `year`, `first_day` and `last_day` (`YYYY-MM-DD`), and `created` \
         (true if the file has just been created, false if it already existed).",
        input(
            json!({
                "date": text(
                    "A day of the wanted week, written `YYYY-MM-DD` (`2026-12-02`). The week that \
                     contains today if absent."
                ),
            }),
            &[],
        ),
    )
}
