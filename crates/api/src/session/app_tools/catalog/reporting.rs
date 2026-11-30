//! Ce que l'IA lit de l'outil du reporting de la semaine : sa description (en anglais, fiche 0110), dans les mots
//! de l'application (reporting, semaine, jours actifs), et l'entrée qu'il attend. Deux outils : retrouver ou créer le
//! reporting d'une semaine, y ajouter une ligne.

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

pub(super) fn add_reporting_entry() -> Described {
    (
        "Adds one line to a weekly reporting, at the end of the section of a day: the text becomes \
         a list item `- text` right after the last content of the `## <day and date>` section of \
         that day, in the language of the interface (`## Monday, November 30` or `## Lundi 30 \
         novembre`), before the next section. Without `date`, the day is today; with `date`, it \
         is that day. The reporting is the one of the week that contains the day, found or \
         created exactly as `find_or_create_reporting` does (a new one holds a title and one `##` \
         section per active day; a week that already has a file is never given a second one). If \
         the section of the day does not exist (an inactive day, or a section the user deleted or \
         renamed), a section `## <day and date>` is added at the end of the file, with the line. \
         Nothing else of the text is ever rewritten: what the user typed stays identical. \
         `text` is the content of the line, without the bullet; a text on several lines is one \
         item, each following line indented by two spaces under the bullet. An empty or blank \
         text is refused and nothing is created. The text before the change is kept as a \
         version. Returns `path`, `week` (the number of the week in its year), `year`, `date` \
         (`YYYY-MM-DD`, the day of the line), `created` (true if the file has just been created) \
         and `section_created` (true if the section of the day has been added to the file).",
        input(
            json!({
                "text": text(
                    "The text of the line, without the bullet; several lines allowed (each next \
                     line is indented under the bullet). Not empty."
                ),
                "date": text(
                    "The day of the line, written `YYYY-MM-DD` (`2026-12-02`). Today if absent."
                ),
            }),
            &["text"],
        ),
    )
}
