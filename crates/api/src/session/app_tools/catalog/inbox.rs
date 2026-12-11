//! Ce que l'IA lit de l'outil de l'Inbox (spécification `doc/specs/inbox.md`, § 10) : sa description
//! (en anglais, fiche 0110), dans les mots de l'application (Inbox, élément), et l'entrée qu'il
//! attend.

use domain::app_tools::AppTool;
use serde_json::json;

use super::{Described, input, text};

pub(super) fn described(tool: AppTool) -> Described {
    match tool {
        AppTool::AddToInbox => add_to_inbox(),
        _ => unreachable!(
            "un outil qui n'est ni du CRM, ni de l'agenda 12, ni de l'IN/OUT, ni de l'Inbox est décrit par le catalogue"
        ),
    }
}

fn add_to_inbox() -> Described {
    (
        "Adds an item to the Inbox of the workspace, where the user drops things quickly before \
         putting each one into the right note themself. Give `text` or `file`, not both. A `text` \
         that is nothing but an `http` or `https` address becomes a web address item; any other \
         text becomes a text item (Markdown). A `file` is an image (PNG, JPEG, GIF, WebP, HEIC, \
         TIFF, SVG) or a PDF already stored in the workspace: it is copied into the Inbox, the \
         original stays where it is; any other file is refused (for a text file, give its content \
         as `text`). Returns `path`, the note of the new item (`inbox/2026-12-10-1830.md`). \
         Refused while the Inbox is not activated in the Settings of the workspace. AIs only add: \
         they do not read, cut nor delete the items of the Inbox.",
        input(
            json!({
                "text": text("The text to drop: Markdown, or a lone web address (`https://example.org/article`)."),
                "file": text("An image or a PDF of the workspace to drop: `Documents/plan.pdf`."),
            }),
            &[],
        ),
    )
}
