//! Ce que l'IA lit des outils des favoris (fiche 0102) : mettre un contenu en favori, l'en
//! retirer, lister les favoris. Descriptions en anglais (fiche 0110).

use serde_json::json;

use super::{Described, input, text};

/// Le chemin d'un contenu qu'on met en favori ou qu'on retire des favoris.
fn content_path() -> serde_json::Value {
    text(
        "Path of the content from the workspace: `folder/name.md`, `folder/name.canvas`. A note, \
         a research notebook, a mind map, a canvas or a CRM; never a CRM record.",
    )
}

pub(super) fn add_favorite() -> Described {
    (
        "Marks a content as a favorite, like the star in MALOREAN Notes: a `- [[link]]` line is \
         added at the end of the favorites note, with the link from the links menu (`[[title]]`, \
         `[[Folder/title]]` if another content has the same title, `[[name.canvas]]` for a \
         canvas). The previous text is kept in the version history. A content that is already a \
         favorite is not added twice. The favorites note is the one the user chose in the \
         Settings, \"Favorites\" tab; without it, the tool fails with an error saying no favorites \
         note is chosen: tell the user, do not create a note in their place. Also refused: a CRM \
         record (only the whole CRM has a star) and the favorites note itself. Returns `path` and `favorite` \
         (true).",
        input(json!({ "path": content_path() }), &["path"]),
    )
}

pub(super) fn remove_favorite() -> Described {
    (
        "Removes a content from the favorites, like the star: every line of the favorites note \
         made only of a link to it (with or without a list marker, duplicates included) is \
         removed; a link in the middle of a sentence stays. The previous text is kept in the \
         version history. A content that was not a favorite changes nothing (`removed_lines` is \
         0). Fails when no favorites note is chosen. Returns `path`, `favorite` (false) and \
         `removed_lines`.",
        input(json!({ "path": content_path() }), &["path"]),
    )
}

pub(super) fn list_favorites() -> Described {
    (
        "The favorites of the workspace: `note`, the favorites note (`path`, `title`), and \
         `favorites`, the contents it designates with a line made of a single link, in the order \
         of the note, each once (`path`, `title`, `type`). A link without a target, or an \
         ambiguous one, is not listed. Fails when no favorites note is chosen.",
        input(json!({}), &[]),
    )
}
