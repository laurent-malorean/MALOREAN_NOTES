//! Un argument donné à un outil a le type que le schéma publié annonce : un texte pour un champ
//! texte, vrai ou faux pour un champ booléen, une liste de textes pour une liste d'étiquettes. Un
//! argument présent du mauvais type est refusé, jamais remplacé en silence par la valeur par défaut
//! (un `folder` de type nombre ne vaut pas la racine, un `replace_all` écrit `"oui"` ne vaut pas
//! faux). Absent ou `null`, un argument est absent : l'outil dit lui-même s'il l'exige. Les nombres
//! sont lus par les outils, qui refusent déjà un texte à leur place.

use domain::app_tools::AppTool;
use serde_json::Value;

use super::catalog::tool_description;

/// Refuse, en disant quoi donner, le premier argument de `arguments` dont le type n'est pas celui
/// que le schéma de `tool` annonce.
pub(super) fn check(tool: AppTool, arguments: &Value) -> Result<(), String> {
    let description = tool_description(tool);
    let Some(properties) = description["inputSchema"]["properties"].as_object() else {
        return Ok(());
    };
    for (name, schema) in properties {
        let value = &arguments[name.as_str()];
        if value.is_null() {
            continue;
        }
        match schema["type"].as_str() {
            Some("string") if !value.is_string() => {
                return Err(format!("`{name}` must be a text"));
            }
            Some("boolean") if !value.is_boolean() => {
                return Err(format!("`{name}` is true or false"));
            }
            Some("array") => check_list(name, schema, value)?,
            _ => {}
        }
    }
    Ok(())
}

/// Une liste : un tableau, de textes quand le schéma le dit.
fn check_list(name: &str, schema: &Value, value: &Value) -> Result<(), String> {
    let of_texts = schema["items"]["type"].as_str() == Some("string");
    let right = value
        .as_array()
        .is_some_and(|items| !of_texts || items.iter().all(Value::is_string));
    match (right, of_texts) {
        (true, _) => Ok(()),
        (false, true) => Err(format!("`{name}` is a list of texts")),
        (false, false) => Err(format!("`{name}` is a list")),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn a_text_boolean_or_list_of_another_type_is_refused_with_the_type_expected() {
        let create = |extra: Value| {
            let mut arguments = json!({ "title": "Idée" });
            arguments
                .as_object_mut()
                .unwrap()
                .extend(extra.as_object().unwrap().clone());
            check(AppTool::CreateNote, &arguments)
        };
        assert_eq!(
            create(json!({ "folder": 7 })),
            Err("`folder` must be a text".into())
        );
        assert_eq!(
            create(json!({ "text": [] })),
            Err("`text` must be a text".into())
        );
        let replace = json!({ "path": "a.md", "replace_all": "oui" });
        assert_eq!(
            check(AppTool::ReplaceInNote, &replace),
            Err("`replace_all` is true or false".into())
        );
        let tags =
            |value: Value| check(AppTool::AddTags, &json!({ "path": "a.md", "tags": value }));
        assert_eq!(tags(json!("x")), Err("`tags` is a list of texts".into()));
        assert_eq!(
            tags(json!(["x", 1])),
            Err("`tags` is a list of texts".into())
        );
        assert_eq!(tags(json!(["x", "y"])), Ok(()));
    }

    #[test]
    fn an_absent_null_or_right_argument_passes_and_a_number_is_left_to_its_tool() {
        assert_eq!(
            check(AppTool::CreateNote, &json!({ "title": "Idée" })),
            Ok(())
        );
        assert_eq!(
            check(
                AppTool::CreateNote,
                &json!({ "title": "Idée", "folder": null })
            ),
            Ok(())
        );
        assert_eq!(check(AppTool::CreateNote, &Value::Null), Ok(()));
        let replace =
            json!({ "path": "a.md", "old_text": "a", "new_text": "", "replace_all": true });
        assert_eq!(check(AppTool::ReplaceInNote, &replace), Ok(()));
        assert_eq!(
            check(
                AppTool::AddCanvasCard,
                &json!({ "path": "c.canvas", "x": "dix" })
            ),
            Ok(())
        );
    }

    #[test]
    fn the_workspace_parameter_is_checked_like_any_other_text() {
        assert_eq!(
            check(
                AppTool::CreateNote,
                &json!({ "title": "Idée", "workspace": 3 })
            ),
            Err("`workspace` must be a text".into())
        );
    }
}
