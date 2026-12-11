//! Ce que l'IA lit des outils du canvas (fiche 0079) : leurs descriptions (en anglais, fiche 0110), dans les
//! mots de l'application (carte, flèche, groupe), et l'entrée qu'ils attendent.

use domain::mind_map::PALETTE;
use serde_json::{Value, json};

use super::{Described, folder, input, text};

fn canvas_path() -> Value {
    text("Path of the canvas from the workspace: `folder/name.canvas`.")
}

fn card_id() -> Value {
    text("The id of the card, as `read_canvas` gives it.")
}

fn arrow_id() -> Value {
    text("The id of the arrow, as `read_canvas` gives it.")
}

fn integer(description: &str) -> Value {
    json!({ "type": "integer", "description": description })
}

fn color() -> Value {
    text(&format!(
        "A color of the application palette: {}; `aucune` removes the color (capitals and spaces \
         ignored). No other color (no hexadecimal).",
        PALETTE.join(", ")
    ))
}

fn side(which: &str) -> Value {
    json!({
        "type": "string",
        "enum": ["top", "right", "bottom", "left"],
        "description": format!("The {which} side where the arrow attaches (in the middle of the side); deduced from the card positions if absent."),
    })
}

fn sense() -> Value {
    json!({
        "type": "string",
        "enum": ["none", "single", "both"],
        "description": "The direction: `none` (a line), `single` (an arrowhead towards the second card, the default), `both` (an arrowhead at each end).",
    })
}

pub(super) fn read_canvas() -> Described {
    (
        "Reads a canvas (`.canvas` file) as data, without the JSON of the file. Returns `path`, \
         `title` (the file name), `tags`, `card_count` and `arrow_count` (the totals), `cards`, \
         `arrows`, `truncated`. Each card: `id`, `type` (`text`, `file`, `link` or `group`), `x`, \
         `y` (the top-left corner, y axis pointing down), `width`, `height`, `color` (name in the \
         application palette) or `other_color` (written value of a color outside the palette, \
         coming from elsewhere), then `text` (text card, in Markdown), `file` and `subpath` (file \
         card: note, canvas or media of the workspace), `url` (web page card), or, for a group, \
         `label` (its name) and `members` (the ids of the cards entirely inside its frame). Each \
         arrow: `id`, `from` and `to` (card ids), `from_side` and `to_side` (`top`, `right`, \
         `bottom`, `left`), `from_end` and `to_end` (`none` or `arrow`), `sense` (`none`, \
         `single`, `both`; empty for an arrowhead at the start only), `label`, `color`. Cards are \
         ordered from the background to the foreground. Limited: 150 cards, 150 arrows and 20,000 \
         characters of card text at most; beyond that, `truncated` is true and `message` says \
         what is missing (never a silent cut). Refused if the file is not a valid canvas.",
        input(json!({ "path": canvas_path() }), &["path"]),
    )
}

pub(super) fn create_canvas() -> Described {
    (
        "Creates an empty canvas (a `.canvas` file) as \"New canvas\" does in MALOREAN Notes: file \
         name derived from the title (never overwriting another canvas), in `folder` (the root by \
         default; created with its parents if it does not exist). The title is not empty. Returns \
         its path. Afterwards, fill the canvas with `add_canvas_card`, `add_canvas_arrow` and \
         `add_canvas_group` (never by writing the file by hand), read it with `read_canvas` and \
         change it with the other canvas tools.",
        input(
            json!({
                "title": text("The title of the canvas, from which the file name is derived."),
                "folder": folder(),
            }),
            &["title"],
        ),
    )
}

pub(super) fn add_canvas_card() -> Described {
    (
        "Adds a card to a canvas, in the foreground, as the interface does. `type`: `text` (text \
         card, `text` in Markdown, empty allowed), `file` (file card: `file`, the path from the \
         workspace root of an existing note, canvas, image or PDF) or `link` (web page card: \
         `url` in `http://`, `https://` or `mailto:`). `x` and `y`: the top-left corner; `width` \
         and `height` optional (new card of the interface without them: 250 × 60 for a text, \
         400 × 300 for a file or a web page). A group is added with `add_canvas_group`. Returns \
         `path` and `card` (the card as `read_canvas` gives it, with its new `id`). The previous \
         text is kept in the version history: `list_versions` and `restore_version` undo the \
         change. Refused, changing nothing, with an error that says what to do: missing file, \
         invalid address, position or size out of limits (integers from -1,000,000,000 to \
         1,000,000,000, size at least 1), color outside the palette.",
        input(
            json!({
                "path": canvas_path(),
                "type": json!({ "type": "string", "enum": ["text", "file", "link"], "description": "The card type." }),
                "x": integer("The horizontal position of the top-left corner."),
                "y": integer("The vertical position of the top-left corner."),
                "text": text("The text (Markdown) of a text card; empty if absent."),
                "file": text("The file of a file card, from the workspace root: `Folder/note.md`."),
                "url": text("The address of a web page card: `https://example.com`."),
                "width": integer("The width; that of a new card of its type if absent."),
                "height": integer("The height; that of a new card of its type if absent."),
                "color": color(),
            }),
            &["path", "type", "x", "y"],
        ),
    )
}

pub(super) fn change_canvas_card() -> Described {
    (
        "Changes a card of a canvas: its `text` (text card), its `url` (web page card), its \
         `file` (file card: the anchor is removed) or its `color`, at least one. A field that does \
         not fit the card type is refused and the error names the type; a group is changed with \
         `change_canvas_group`. Returns `path` and `card`. The previous text is kept in the \
         version history. Refused, changing nothing: card not found (the list of ids is given), \
         missing file, invalid address, color outside the palette.",
        input(
            json!({
                "path": canvas_path(),
                "id": card_id(),
                "text": text("The new text of a text card; empty to clear it."),
                "url": text("The new address of a web page card."),
                "file": text("The new file of a file card, from the workspace root."),
                "color": color(),
            }),
            &["path", "id"],
        ),
    )
}

pub(super) fn move_canvas_card() -> Described {
    (
        "Moves a card of a canvas: `x` and `y` are the new position of its top-left corner. For \
         a group, the cards that belong to it (entirely inside its frame) follow. Returns `path` \
         and `moved` (the ids of the moved cards, the requested card first). The previous text is \
         kept in the version history. Refused, changing nothing: card not found, position out of \
         limits.",
        input(
            json!({
                "path": canvas_path(),
                "id": card_id(),
                "x": integer("The new horizontal position of the top-left corner."),
                "y": integer("The new vertical position of the top-left corner."),
            }),
            &["path", "id", "x", "y"],
        ),
    )
}

pub(super) fn resize_canvas_card() -> Described {
    (
        "Resizes a card of a canvas: its new `width` and its new `height`; its top-left corner \
         does not move and no other card moves (a card belongs to a group when it is entirely \
         inside its frame: a smaller group lets some go out). Returns `path` and `card`. The \
         previous text is kept in the version history. Refused, changing nothing: card not found, \
         size below 1 or out of limits.",
        input(
            json!({
                "path": canvas_path(),
                "id": card_id(),
                "width": integer("The new width, at least 1."),
                "height": integer("The new height, at least 1."),
            }),
            &["path", "id", "width", "height"],
        ),
    )
}

pub(super) fn remove_canvas_card() -> Described {
    (
        "Removes a card from a canvas, with the arrows that touch it (like the interface). For a \
         group, only the frame disappears: the cards that belonged to it stay. Returns `path`, \
         `removed` (the id of the card) and `removed_arrows` (those of the removed arrows). The \
         previous text is kept in the version history: `restore_version` undoes it. Refused: card \
         not found.",
        input(
            json!({ "path": canvas_path(), "id": card_id() }),
            &["path", "id"],
        ),
    )
}

pub(super) fn add_canvas_arrow() -> Described {
    (
        "Adds an arrow between two different cards of a canvas: `from` (start) and `to` (end) are \
         card ids, a group included. Without `sense`, an arrowhead at the end; without a side, \
         they are deduced from the positions. `label` is written in the middle of the line. \
         Returns `path` and `arrow` (the arrow as `read_canvas` gives it, with its new `id`). The \
         previous text is kept in the version history. Refused, changing nothing: card not found, \
         same card at both ends, color outside the palette.",
        input(
            json!({
                "path": canvas_path(),
                "from": text("The id of the start card."),
                "to": text("The id of the end card."),
                "from_side": side("start"),
                "to_side": side("end"),
                "sense": sense(),
                "label": text("The label of the arrow; empty: none."),
                "color": color(),
            }),
            &["path", "from", "to"],
        ),
    )
}

pub(super) fn change_canvas_arrow() -> Described {
    (
        "Changes an arrow of a canvas, at least one field: `sense`, `label` (empty: removes it), \
         `color`, or a reconnected end (`from` or `to`, another card; the side of the moved end \
         is deduced from the positions unless `from_side` or `to_side` gives it). Returns `path` \
         and `arrow`. The previous text is kept in the version history. Refused, changing \
         nothing: arrow or card not found, same card at both ends, color outside the palette.",
        input(
            json!({
                "path": canvas_path(),
                "id": arrow_id(),
                "sense": sense(),
                "label": text("The new label; empty to remove it."),
                "color": color(),
                "from": text("The new start card."),
                "from_side": side("start"),
                "to": text("The new end card."),
                "to_side": side("end"),
            }),
            &["path", "id"],
        ),
    )
}

pub(super) fn remove_canvas_arrow() -> Described {
    (
        "Removes an arrow from a canvas; the cards stay. Returns `path` and `removed` (its id). \
         The previous text is kept in the version history. Refused: arrow not found.",
        input(
            json!({ "path": canvas_path(), "id": arrow_id() }),
            &["path", "id"],
        ),
    )
}

pub(super) fn add_canvas_group() -> Described {
    (
        "Adds a group (a frame) to a canvas, under the other cards. Either `cards`, a list of \
         card ids: the group surrounds them with a margin of 20; or `x` and `y` (the top-left \
         corner): an empty group, 400 × 300 without `width` and `height`. Not both. `label` is \
         its name, `color` its color. Returns `path` and `card` (the group, with its `members`). \
         The previous text is kept in the version history. Refused, changing nothing: card to \
         surround not found, empty list, position or size out of limits, color outside the \
         palette.",
        input(
            json!({
                "path": canvas_path(),
                "cards": json!({ "type": "array", "items": { "type": "string" }, "description": "The ids of the cards to surround." }),
                "x": integer("The horizontal position of the top-left corner of an empty group."),
                "y": integer("The vertical position of the top-left corner of an empty group."),
                "width": integer("The width of an empty group; 400 if absent."),
                "height": integer("The height of an empty group; 300 if absent."),
                "label": text("The name of the group."),
                "color": color(),
            }),
            &["path"],
        ),
    )
}

pub(super) fn change_canvas_group() -> Described {
    (
        "Changes a group of a canvas: its name `label` (empty: removes it) and/or its `color`, at \
         least one. To change its position or size, use `move_canvas_card` and \
         `resize_canvas_card`. Returns `path` and `card`. The previous text is kept in the \
         version history. Refused, changing nothing: the card is not a group, not found, color \
         outside the palette.",
        input(
            json!({
                "path": canvas_path(),
                "id": text("The id of the group, as `read_canvas` gives it."),
                "label": text("The new name; empty to remove it."),
                "color": color(),
            }),
            &["path", "id"],
        ),
    )
}
