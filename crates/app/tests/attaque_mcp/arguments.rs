//! Les arguments d'un appel honnête de chaque outil, construits du schéma publié et des contenus de
//! l'atelier : l'attaque ne change qu'un champ, les autres restent ceux d'un appel valable, pour que
//! l'outil lise le champ attaqué au lieu de refuser un autre.

use serde_json::{Map, Value, json};

use crate::atelier::Seeds;
use crate::champs::{Field, Kind};

/// Les valeurs que prend un champ de ce nom partout : une couleur de la palette, un nom d'étape…
const NAMED_VALUES: [(&str, &str); 16] = [
    ("kind", "in"),
    ("size", "small"),
    ("node", "0"),
    ("target", "0"),
    ("color", "rouge"),
    ("position", "root"),
    ("status", "TODO"),
    ("date", "2026-11-18"),
    ("type", "text"),
    ("sense", "none"),
    ("from_side", "right"),
    ("to_side", "left"),
    ("question", "budget"),
    ("query", "budget"),
    ("old_text", "Le budget"),
    ("new_text", "Le budget revu"),
];

/// Ce que désigne le champ `path` de l'outil `tool` dans l'atelier.
fn path_of(tool: &str, seeds: &Seeds) -> String {
    match tool {
        "add_entry" => seeds.notebook.clone(),
        "close_agenda_12_event" => seeds.event.clone(),
        "rename_folder" | "move_folder" | "trash_folder" => "Travail/Notes".to_owned(),
        "create_folder" => "Travail/Neuf".to_owned(),
        name if name.contains("canvas") => seeds.canvas.clone(),
        name if name.contains("mind_map") => seeds.mind_map.clone(),
        name if name.contains("agenda_12") => seeds.agenda.clone(),
        name if name.contains("crm") => seeds.crm.clone(),
        name if name.contains("in_or_out") => seeds.in_or_out.clone(),
        _ => seeds.note.clone(),
    }
}

/// La valeur d'un champ qui désigne un contenu, selon l'outil.
fn seeded(tool: &str, field: &str, seeds: &Seeds) -> Option<Value> {
    let value = seeded_content(tool, field, seeds)
        .or_else(|| seeded_reference(tool, field, seeds))
        .or_else(|| seeded_name(tool, field))?;
    Some(json!(value))
}

/// Un chemin : note, dossier, fichier, modèle, version.
fn seeded_content(tool: &str, field: &str, seeds: &Seeds) -> Option<String> {
    Some(match field {
        "path" => path_of(tool, seeds),
        "folder" if matches!(tool, "move_folder" | "move_note") => "Rangement".to_owned(),
        "folder" => seeds.folder.clone(),
        "file" if matches!(tool, "add_attachment" | "add_to_inbox") => seeds.image.clone(),
        "file" => seeds.other_note.clone(),
        "template" => "Journal".to_owned(),
        "version" => seeds.version.clone(),
        "linked_notes" => seeds.note.clone(),
        _ => return None,
    })
}

/// Une référence dans un CRM ou un canvas.
fn seeded_reference(tool: &str, field: &str, seeds: &Seeds) -> Option<String> {
    Some(match field {
        "cards" => seeds.card.clone(),
        "action" => seeds.action.clone(),
        "person" => seeds.person.clone(),
        "company" => seeds.company.clone(),
        "project" => seeds.project.clone(),
        "id" if tool.contains("arrow") => seeds.arrow.clone(),
        "id" if tool.contains("group") => seeds.group.clone(),
        "id" => seeds.card.clone(),
        "from" if tool.contains("canvas") => seeds.card.clone(),
        "to" if tool.contains("canvas") => seeds.card_two.clone(),
        _ => return None,
    })
}

/// Un nom, un titre, une adresse ou un geste.
fn seeded_name(tool: &str, field: &str) -> Option<String> {
    Some(match field {
        "title" if tool == "rename_note" => "Titre revu".to_owned(),
        "title" => "Titre neuf".to_owned(),
        "name" if tool == "rename_folder" => "Renommé".to_owned(),
        "name" => "Nom neuf".to_owned(),
        "label" => "Étiquette".to_owned(),
        "url" => "https://example.org/page".to_owned(),
        "operation" => match tool {
            "change_crm_action" => "title",
            "change_crm_stages" => "add",
            _ => "rename",
        }
        .to_owned(),
        _ => return None,
    })
}

/// Les champs qu'un appel honnête de l'outil ne donne pas : ils ne vont pas avec les autres
/// (une carte de texte n'a ni fichier ni adresse ; une étape se range sans « avant » ni
/// « jusqu'à »).
const LEFT_OUT: [(&str, &str); 6] = [
    ("change_canvas_card", "file"),
    ("change_canvas_card", "url"),
    ("add_canvas_card", "file"),
    ("add_canvas_card", "url"),
    ("move_crm_action", "before"),
    ("change_crm_stages", "from"),
];

/// Les champs facultatifs que l'outil exige en pratique, pour agir : « au moins un de… ».
const ADDED: [(&str, &str); 3] = [
    ("change_canvas_card", "color"),
    ("move_mind_map_node", "place_x"),
    ("move_mind_map_node", "place_y"),
];

/// Les nombres que prend un champ de ce nom partout : une année sur quatre chiffres, passée.
const NAMED_NUMBERS: [(&str, i64); 1] = [("year", 2026)];

/// Une valeur plausible du type que le schéma déclare.
fn plausible(field: &Field) -> Value {
    if let Some((_, number)) = NAMED_NUMBERS.iter().find(|(name, _)| *name == field.name) {
        json!(number)
    } else if field.boolean {
        json!(true)
    } else if field.list {
        json!(["x"])
    } else if field.text {
        json!("x")
    } else {
        json!(1)
    }
}

/// Les arguments d'un appel honnête de `tool`, qui porte `fields` : toutes ses propriétés.
pub(crate) fn honest(tool: &str, fields: &[Field], seeds: &Seeds) -> Map<String, Value> {
    fields
        .iter()
        .filter(|field| field.name != "workspace")
        // Un champ facultatif qui n'est ni un chemin ni un nom ne sert pas l'attaque.
        .filter(|field| {
            field.required
                || field.kind != Some(Kind::Free)
                || ADDED.contains(&(tool, field.name.as_str()))
        })
        .filter(|field| !LEFT_OUT.contains(&(tool, field.name.as_str())))
        .filter(|field| !(tool == "change_crm_stages" && field.name == "to"))
        .map(|field| {
            let value = seeded(tool, &field.name, seeds)
                .or_else(|| {
                    NAMED_VALUES
                        .iter()
                        .find(|(name, _)| *name == field.name)
                        .map(|(_, value)| json!(value))
                })
                .map(|value| if field.list { json!([value]) } else { value })
                .unwrap_or_else(|| plausible(field));
            (field.name.clone(), value)
        })
        .collect()
}

/// Les mêmes arguments, où le champ `field` porte `payload`.
pub(crate) fn attacked(
    honest: &Map<String, Value>,
    (tool, seeds): (&str, &Seeds),
    field: &Field,
    payload: &str,
) -> Value {
    let mut arguments = honest.clone();
    arguments.insert(
        field.name.clone(),
        if field.list {
            json!([payload])
        } else {
            json!(payload)
        },
    );
    // Une carte de canvas ne lit son fichier ou son adresse que selon sa sorte.
    if tool == "add_canvas_card" && field.name == "file" {
        arguments.insert("type".to_owned(), json!("file"));
    }
    if tool == "add_canvas_card" && field.name == "url" {
        arguments.insert("type".to_owned(), json!("link"));
    }
    if tool == "change_canvas_card" && field.name == "file" {
        arguments.insert("id".to_owned(), json!(seeds.file_card));
    }
    if tool == "change_canvas_card" && field.name == "url" {
        arguments.insert("id".to_owned(), json!(seeds.link_card));
    }
    Value::Object(arguments)
}
