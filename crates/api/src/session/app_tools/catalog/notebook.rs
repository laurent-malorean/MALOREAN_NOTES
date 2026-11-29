//! Ce que l'IA lit des outils du cahier de recherche (fiches 0041 et 0087) : créer un cahier, y
//! ajouter une entrée. Descriptions en anglais (fiche 0110).

use serde_json::json;

use super::{Described, folder, input, text};

pub(super) fn create_research_notebook() -> Described {
    (
        "Creates a research notebook (a note whose header carries `type: cahier-de-recherche`) \
         following the rules of MALOREAN Notes: title `# title` at the top, file name derived \
         from the title (never overwriting another note), in `folder` (the root by default; \
         created with its parents if it does not exist). The title is not empty. The notebook is \
         new, with no entry. Returns its path. Afterwards, write in it with `add_entry`, and \
         never any other way: a notebook is changed neither with `replace_in_note` nor with your \
         file tools.",
        input(
            json!({
                "title": text("The title of the notebook."),
                "folder": folder(),
            }),
            &["title"],
        ),
    )
}

pub(super) fn add_entry() -> Described {
    (
        "Adds an entry at the end of a research notebook (a note whose header carries \
         `type: cahier-de-recherche`, created by `create_research_notebook`), at the current time, \
         under the year, month and day headings that are missing. It is the only way to write in \
         a notebook: it is never modified, neither by this tool nor by your file tools. A mistake \
         is corrected by a new entry. Returns the added entry: anchor, moment, text and entry \
         number (its position in the notebook, starting at 1).",
        input(
            json!({
                "path": text("Path of the notebook from the workspace: `folder/name.md`."),
                "text": text("The text of the entry; several lines allowed."),
            }),
            &["path", "text"],
        ),
    )
}
