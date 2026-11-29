//! Ce que Claude lit des outils de la carte mentale (fiche 0080) : leur nom, ce qu'ils font, et ce
//! qu'ils attendent (schéma JSON de leur entrée), dans les mots de l'application ; en anglais (fiche 0110).

use serde_json::{Value, json};

use super::catalog::{Described, input, text};

/// Le chemin d'une carte mentale, tel que les outils de la carte mentale l'attendent.
fn map_path() -> Value {
    text("Path of the mind map from the workspace: `folder/name.md`.")
}

/// Le chemin d'un nœud, tel que les outils de la carte mentale l'attendent.
fn node_param(what: &str) -> Value {
    text(&format!(
        "The path of the {what} node, as `read_mind_map` gives it: `0` the first root node, \
         `0.1` its second child, `1.0.2`."
    ))
}

/// Le titre d'un nœud neuf.
fn node_title() -> Value {
    text(
        "The title of the node, on a single line, not empty; inline Markdown allowed (bold, `[[title]]` link…).",
    )
}

/// Le détail d'un nœud neuf.
fn node_detail() -> Value {
    text(
        "The detail of the node, optional: several lines separated by line breaks, Markdown allowed.",
    )
}

/// La place d'un nœud racine : l'une de ses deux coordonnées.
fn place_param(axis: &str) -> Value {
    json!({
        "type": "number",
        "description": format!(
            "The {axis} position of the top-left corner of the root node on the map, in points \
             (down is towards increasing `y`); give `place_x` and `place_y` together, or neither \
             for the default place (x = 0, y = rank × 160)."
        ),
    })
}

pub(super) fn add_mind_map_child() -> Described {
    (
        "Adds a node as the last child of a node of a mind map (the Tab key on screen), with the \
         rules of MALOREAN Notes: the map is rewritten according to its format (the `racines` \
         property, kept by the application, and the rest of the header are respected), the \
         previous text is kept in the version history, the search index follows; the screen shows \
         the up-to-date map. Returns `path`, `node` (the path of the added node) and `title`. \
         Refused, changing nothing: empty title or title on several lines, parent node not found, \
         note that is not a mind map.",
        input(
            json!({
                "path": map_path(),
                "node": node_param("parent"),
                "title": node_title(),
                "detail": node_detail(),
            }),
            &["path", "node", "title"],
        ),
    )
}

pub(super) fn add_mind_map_sibling() -> Described {
    (
        "Adds a sibling node just below a node of a mind map, under the same parent (the Enter \
         key on screen); for a root node, it is a root node, placed at the default place of its \
         rank (x = 0, y = rank × 160). The following sibling nodes change path. Same writing \
         rules as `add_mind_map_child`. Returns `path`, `node` (the path of the added node) and \
         `title`. Refused, changing nothing: empty title or title on several lines, node not \
         found, note that is not a mind map.",
        input(
            json!({
                "path": map_path(),
                "node": node_param("one to add next to"),
                "title": node_title(),
                "detail": node_detail(),
            }),
            &["path", "node", "title"],
        ),
    )
}

pub(super) fn add_mind_map_root() -> Described {
    (
        "Adds a root node at the end of a mind map (the double-click on the background of the \
         screen): the only way to start an empty map. `place_x` and `place_y` say where to put \
         it; without them, it takes the default place of its rank (x = 0, y = rank × 160). Same \
         writing rules as `add_mind_map_child`. Returns `path`, `node` (the path of the added \
         node) and `title`. Refused, changing nothing: empty title or title on several lines, \
         only one of the two coordinates, note that is not a mind map.",
        input(
            json!({
                "path": map_path(),
                "title": node_title(),
                "detail": node_detail(),
                "place_x": place_param("horizontal"),
                "place_y": place_param("vertical"),
            }),
            &["path", "title"],
        ),
    )
}

pub(super) fn edit_mind_map_node() -> Described {
    (
        "Changes the title and/or the detail of a node of a mind map (the on-screen editing, \
         F2), with the rules of MALOREAN Notes (see `add_mind_map_child`). What you do not give \
         stays as it is; an empty `detail` clears the detail; its children and its color do not \
         move, and neither does its path. Returns `path`, `node` and `title`. Refused, changing \
         nothing: neither `title` nor `detail` given, empty title or title on several lines, node \
         not found, note that is not a mind map.",
        input(
            json!({
                "path": map_path(),
                "node": node_param("one to change"),
                "title": text("The new title, on a single line, not empty; absent to keep it."),
                "detail": text("The new detail, lines separated by line breaks; empty to clear it; absent to keep it."),
            }),
            &["path", "node"],
        ),
    )
}

pub(super) fn color_mind_map_node() -> Described {
    (
        "Changes the color of a node of a mind map (the color menu on screen): one of the 10 \
         colors of the application palette, by their French names (rouge, orange, jaune, vert, \
         turquoise, bleu, violet, rose, marron, ardoise; capitals and spaces ignored), or \
         `aucune` to remove the color. No free color. Writing rules of `add_mind_map_child`. \
         Returns `path`, `node`, `title` and `color` (`aucune` if removed). Refused, changing \
         nothing: unknown color (the error gives the palette), node not found, note that is not a \
         mind map.",
        input(
            json!({
                "path": map_path(),
                "node": node_param("one to color"),
                "color": text("A palette name: `bleu`, or `aucune` to remove the color."),
            }),
            &["path", "node", "color"],
        ),
    )
}

pub(super) fn move_mind_map_node() -> Described {
    (
        "Moves a node of a mind map with its whole branch (the drag and drop on screen). \
         `position` says where: `child` (it becomes the last child of `target`), `before` or \
         `after` (it becomes a sibling of `target`, just above or below) or `root` (it becomes a \
         root node, placed at `place_x`, `place_y`; without them, at the default place). A root \
         node dropped with `root` is only moved on the map: `place_x` and `place_y` are then \
         required. A root node dropped on another node (or near it) keeps its place if it stays \
         a root node; it loses it if it becomes a child. The paths of the nodes change: read the \
         map again before targeting another node. Same writing rules as `add_mind_map_child`. \
         Returns `path`, `node` (the new path of the moved node) and `title`. Refused, changing \
         nothing: node or target not found, drop on itself or in its own branch, unknown \
         `position`, missing `target`, note that is not a mind map.",
        input(
            json!({
                "path": map_path(),
                "node": node_param("one to move"),
                "position": text("Where to drop it: `child`, `before`, `after` or `root`."),
                "target": node_param("target (for `child`, `before` and `after`)"),
                "place_x": place_param("horizontal"),
                "place_y": place_param("vertical"),
            }),
            &["path", "node", "position"],
        ),
    )
}

pub(super) fn delete_mind_map_node() -> Described {
    (
        "Deletes a node of a mind map with its whole branch (the Delete key on screen, which asks \
         for confirmation if it has descendants: here nothing asks, be sure). The previous text is \
         kept in the version history: the user or `restore_version` can put it back. The \
         following sibling nodes change path: read the map again before targeting another node. \
         Returns `path`, `node` (the path the node had), `title` and `deleted` (the number of \
         nodes deleted, itself included). Refused, changing nothing: node not found, note that is \
         not a mind map.",
        input(
            json!({
                "path": map_path(),
                "node": node_param("one to delete, with its branch"),
            }),
            &["path", "node"],
        ),
    )
}

pub(super) fn read_mind_map() -> Described {
    (
        "Reads a mind map (a note whose header carries `type: carte-mentale`) as a tree, not as \
         file text. Returns `path`, `title`, `roots` (the root nodes) and, for each node: `node` \
         (its path in the map: `0` the first root node, `0.1` its second child, `1.0.2`: this is \
         the path the editing tools expect), `title`, `color` (the name of its palette color: \
         rouge, orange, jaune, vert, turquoise, bleu, violet, rose, marron or ardoise; absent \
         without a color), `detail` (its detail, lines separated by line breaks; absent without a \
         detail), `children` (its children, in order; absent for a leaf) and, for a root node, \
         `place` (`x`, `y`: its position on the map). `nodes` and `total_nodes` count the nodes \
         given and those of the map. At most 50,000 characters of tree: beyond that, the map is \
         cut in file order, `truncated` is true and `message` says so. The paths are renumbered \
         when a node is added, moved or deleted: read the map again before targeting another node \
         after such a change. Branches folded on screen are not there (they are not in the \
         file). To change it: `add_mind_map_child`, `add_mind_map_sibling`, `add_mind_map_root`, \
         `edit_mind_map_node`, `color_mind_map_node`, `move_mind_map_node`, \
         `delete_mind_map_node`. Refused if the note is not a mind map.",
        input(json!({ "path": map_path() }), &["path"]),
    )
}
