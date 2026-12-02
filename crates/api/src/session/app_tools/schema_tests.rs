//! Le schéma que le catalogue publie de chaque outil et les arguments que son code lit concordent
//! (fiche 0148) : un outil appelé avec ce que son schéma annonce n'échoue jamais par un argument
//! manquant, et n'exige rien que son schéma ne dise. Les arguments sont construits du schéma seul
//! (une valeur plausible du type de chaque propriété), sur un espace de travail qui a un contenu de
//! chaque sorte pour que l'outil lise ses arguments avant de refuser le contenu.

use domain::app_tools::AppTool;
use serde_json::{Map, Value, json};

use super::catalog::tool_description;
use super::tests::{notes_workspace, opened};
use crate::session::Session;

/// Un agenda 12 et un de ses événements, que rien ne crée par un outil.
const AGENDA: [(&str, &str); 2] = [
    ("agenda.md", "---\ntype: agenda-12\n---\n# Agenda\n"),
    (
        "agenda/rdv.md",
        "---\ntype: agenda-12-evenement\nmois: 2\n---\n# Rendez-vous\n",
    ),
];

/// Les valeurs qu'un champ de ce nom prend pour être lu jusqu'au bout : une couleur de la palette, un
/// chemin de nœud, une date… ; un « x » serait refusé avant que les autres arguments soient lus.
const NAMED_VALUES: [(&str, &str); 14] = [
    ("node", "0"),
    ("target", "0"),
    ("color", "rouge"),
    // `root` ne demande pas de cible : `child`, `before` et `after` l'exigent, ce que dit le schéma.
    ("position", "root"),
    ("status", "TODO"),
    ("date", "2026-11-18"),
    ("version", "2026-11-18 14h30"),
    ("type", "text"),
    ("sense", "none"),
    ("from_side", "right"),
    ("to_side", "left"),
    ("question", "budget"),
    ("query", "budget"),
    ("old_text", "A"),
];

/// Le contenu de chaque sorte, créé par les outils eux-mêmes : les chemins que les outils d'une sorte
/// reçoivent.
struct Paths {
    canvas: String,
    mind_map: String,
    crm: String,
    notebook: String,
}

impl Paths {
    fn create(session: &Session, key: &str) -> Self {
        let created = |tool: &str, arguments: Value| {
            let text = answer(session, key, tool, &arguments).0;
            let made: Value =
                serde_json::from_str(&text).unwrap_or_else(|_| panic!("{tool} : {text}"));
            made["path"].as_str().unwrap().to_owned()
        };
        Self {
            canvas: created("create_canvas", json!({ "title": "Toile" })),
            mind_map: created(
                "create_mind_map",
                json!({ "title": "Plan", "content": "- Un\n  - Deux" }),
            ),
            crm: created("create_crm", json!({ "title": "Clients" })),
            notebook: created("create_research_notebook", json!({ "title": "Cahier" })),
        }
    }

    /// La valeur du champ `field` de l'outil `tool`, s'il lui faut mieux qu'une valeur du type.
    fn value(&self, tool: AppTool, field: &str) -> Option<Value> {
        let name = tool.name();
        match field {
            "path" if name == "add_entry" => Some(json!(self.notebook)),
            "path" if name.contains("canvas") => Some(json!(self.canvas)),
            "path" if name.contains("mind_map") => Some(json!(self.mind_map)),
            "path" if name == "close_agenda_12_event" => Some(json!("agenda/rdv.md")),
            "path" if name.contains("agenda_12") => Some(json!("agenda.md")),
            "path" if name.contains("crm") => Some(json!(self.crm)),
            "path" => Some(json!("a.md")),
            "operation" => Some(json!(match name {
                "change_crm_action" => "title",
                "change_crm_stages" => "add",
                _ => "rename",
            })),
            _ => NAMED_VALUES
                .iter()
                .find(|(named, _)| *named == field)
                .map(|(_, value)| json!(value)),
        }
    }
}

/// Une valeur plausible du type que le schéma `schema` déclare ; `all` : un objet reçoit toutes ses
/// propriétés, sinon seulement celles qu'il exige.
fn plausible(schema: &Value, all: bool) -> Value {
    if let Some(first) = schema["enum"].as_array().and_then(|values| values.first()) {
        return first.clone();
    }
    match schema["type"].as_str() {
        Some("integer" | "number") => json!(1),
        Some("boolean") => json!(true),
        Some("array") if schema["items"].is_object() => json!([plausible(&schema["items"], all)]),
        Some("array") => json!([]),
        Some("object") => Value::Object(arguments_of(schema, all, &|_| None)),
        _ => json!("x"),
    }
}

/// Les arguments que `schema` (le schéma d'un objet) annonce : ses propriétés exigées, ou toutes si
/// `all` ; `named` donne la valeur d'un champ quand le type ne suffit pas.
fn arguments_of(
    schema: &Value,
    all: bool,
    named: &dyn Fn(&str) -> Option<Value>,
) -> Map<String, Value> {
    let required: Vec<&str> = schema["required"]
        .as_array()
        .map(|names| names.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    let empty = Map::new();
    schema["properties"]
        .as_object()
        .unwrap_or(&empty)
        .iter()
        // `workspace`, que le catalogue ajoute à chaque outil, est lu avant l'outil : aucun espace n'est
        // ouvert aux IA ici, il se joue ailleurs (tests des espaces de travail).
        .filter(|(name, _)| *name != "workspace" && (all || required.contains(&name.as_str())))
        .map(|(name, property)| {
            let value = named(name).unwrap_or_else(|| plausible(property, all));
            (name.clone(), value)
        })
        .collect()
}

/// La réponse de l'outil `tool` appelé avec `arguments` : son texte, et s'il a échoué.
fn answer(session: &Session, key: &str, tool: &str, arguments: &Value) -> (String, bool) {
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
        "params": { "name": tool, "arguments": arguments } });
    let reply = session.answer_app_tools(key, &request.to_string()).unwrap();
    let reply: Value = serde_json::from_str(&reply).unwrap();
    let result = &reply["result"];
    (
        result["content"][0]["text"].as_str().unwrap().to_owned(),
        result["isError"].as_bool().unwrap(),
    )
}

/// Ce que dit l'outil `tool` appelé avec les arguments construits de son schéma (`all` : toutes ses
/// propriétés, sinon les seules exigées), s'il échoue : sur un espace de travail neuf, à contenu.
fn failure(tool: AppTool, all: bool) -> Option<(String, Value)> {
    let mut notes = vec![("a.md", "# A\n\nA")];
    notes.extend(AGENDA);
    let session = opened(&notes);
    let tools = session.open_tools(notes_workspace()).unwrap();
    let key = tools.key().as_str();
    let paths = Paths::create(&session, key);
    let schema = &tool_description(tool)["inputSchema"];
    let arguments = Value::Object(arguments_of(schema, all, &|field| paths.value(tool, field)));
    let (text, failed) = answer(&session, key, tool.name(), &arguments);
    failed.then_some((text, arguments))
}

/// Les champs que le texte d'un échec dit manquants (« `champ` is missing »).
fn missing_fields(text: &str) -> Vec<&str> {
    text.split('`')
        .collect::<Vec<_>>()
        .windows(2)
        .filter(|pair| pair[1].starts_with(" is missing"))
        .map(|pair| pair[0])
        .collect()
}

#[test]
fn the_catalog_lists_every_tool_once_with_an_object_schema_that_describes_what_it_requires() {
    let mut names = Vec::new();
    for tool in AppTool::ALL {
        let published = tool_description(tool);
        names.push(published["name"].as_str().unwrap().to_owned());
        let schema = &published["inputSchema"];
        assert_eq!(schema["type"], "object", "{tool:?}");
        for name in schema["required"].as_array().unwrap() {
            assert!(
                schema["properties"][name.as_str().unwrap()].is_object(),
                "{tool:?} exige `{name}`, que son schéma ne décrit pas"
            );
        }
        assert!(
            !published["description"].as_str().unwrap().is_empty(),
            "{tool:?}"
        );
    }
    names.sort();
    names.dedup();
    assert_eq!(names.len(), AppTool::ALL.len());
}

#[test]
fn every_tool_accepts_every_argument_its_schema_publishes() {
    for tool in AppTool::ALL {
        if let Some((text, arguments)) = failure(tool, true) {
            assert!(
                missing_fields(&text).is_empty(),
                "{tool:?} appelé avec toutes ses propriétés {arguments} : {text}"
            );
        }
    }
}

#[test]
fn no_tool_requires_an_argument_its_schema_does_not_describe() {
    for tool in AppTool::ALL {
        let schema = &tool_description(tool)["inputSchema"];
        if let Some((text, arguments)) = failure(tool, false) {
            // Un champ que le schéma décrit sans l'exiger peut l'être selon la valeur d'un autre
            // (`target` pour `position: child`, ce que la description dit) ; jamais un champ absent.
            for field in missing_fields(&text) {
                assert!(
                    schema["properties"][field].is_object(),
                    "{tool:?} exige `{field}`, que son schéma ne décrit pas (appelé avec {arguments}) : {text}"
                );
            }
        }
    }
}

#[test]
fn the_arguments_are_built_from_the_types_of_the_schema() {
    let schema = json!({ "properties": {
        "text": { "type": "string" }, "count": { "type": "integer" }, "flag": { "type": "boolean" },
        "list": { "type": "array", "items": { "type": "string" } }, "free": { "type": "array" },
        "pick": { "type": "string", "enum": ["b", "a"] },
        "inner": { "type": "object", "properties": { "a": { "type": "string" }, "b": { "type": "integer" } }, "required": ["a"] },
        "opt": { "type": "string" },
    }, "required": ["text", "count", "flag", "list", "free", "pick", "inner"] });
    let none = |_: &str| None;
    assert_eq!(
        Value::Object(arguments_of(&schema, false, &none)),
        json!({ "text": "x", "count": 1, "flag": true, "list": ["x"], "free": [],
                "pick": "b", "inner": { "a": "x" } })
    );
    let all = arguments_of(&schema, true, &|field| (field == "opt").then(|| json!("o")));
    assert_eq!(all["opt"], "o");
    assert_eq!(all["inner"], json!({ "a": "x", "b": 1 }));
}

#[test]
fn a_missing_argument_is_read_in_the_text_of_the_failure() {
    assert_eq!(missing_fields("`path` is missing"), vec!["path"]);
    assert_eq!(
        missing_fields("`done` is missing (true to check) and `x` is missing"),
        vec!["done", "x"]
    );
    assert!(missing_fields("nom de note invalide : « x »").is_empty());
    assert!(missing_fields("`path` must be an integer").is_empty());
}
