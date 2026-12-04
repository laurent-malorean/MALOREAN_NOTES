//! Un champ présent du mauvais type est refusé par chaque outil, jamais remplacé en silence par sa
//! valeur par défaut : pour chaque outil et chaque champ texte, booléen ou liste de son schéma, un
//! appel honnête où ce champ seul porte un nombre, un texte ou un tableau qui ne convient pas.
//! L'outil doit répondre par un refus qui nomme le champ et dit le type attendu, et le disque d'avant et d'après doit
//! être le même (`doc/mcp/README.md`, « Un champ du mauvais type est refusé »).

use serde_json::{Value, json};

use crate::arguments::honest;
use crate::atelier::Workshop;
use crate::champs::{Field, fields_of};

/// Une valeur qui n'est pas du type du champ.
fn wrong_value(field: &Field) -> Value {
    if field.text && !field.list {
        json!(7)
    } else if field.boolean {
        json!("oui")
    } else {
        json!("x")
    }
}

/// Les défauts trouvés en envoyant à chaque champ de `tool` une valeur d'un autre type.
fn attack_tool(tool: &Value) -> Vec<String> {
    let name = tool["name"].as_str().unwrap_or_default();
    let fields = fields_of(tool);
    let workshop = Workshop::new();
    let honest = honest(name, &fields, &workshop.seeds);
    let mut found = Vec::new();
    for field in fields
        .iter()
        .filter(|field| field.text || field.boolean || field.list)
        .filter(|field| field.name != "workspace")
    {
        let mut arguments = honest.clone();
        arguments.insert(field.name.clone(), wrong_value(field));
        let before = workshop.survey();
        let reply = workshop.call(name, &Value::Object(arguments));
        if !reply.failed || !reply.text.starts_with(&format!("`{}` ", field.name)) {
            found.push(format!("{name}.{} : {}", field.name, reply.text));
        }
        if workshop.survey() != before {
            found.push(format!("{name}.{} : l'espace a changé", field.name));
        }
    }
    found
}

#[test]
fn a_field_of_the_wrong_type_is_refused_by_every_tool_and_changes_nothing() {
    let mut found: Vec<String> = Workshop::new()
        .tools()
        .iter()
        .flat_map(attack_tool)
        .collect();
    found.sort();
    assert!(
        found.is_empty(),
        "{} défauts :\n{}",
        found.len(),
        found.join("\n")
    );
}
