//! Les outils de l'IN/OUT (spécification `doc/specs/in-out.md`, § 8) : lire les chiffres d'une période, ajouter,
//! modifier et supprimer un IN ou un OUT, par les mêmes méthodes que l'écran, donc les mêmes règles (IN/OUT non
//! activé refusé, mois futur refusé).

use domain::app_tools::AppTool;
use serde_json::{Map, Value, json};

use super::{optional, required, written};
use crate::session::Session;
use crate::{InOrOutDraftItem, InOrOutKindItem, InOutPeriodItem, InOutSizeItem};

impl Session {
    /// Joue l'un des quatre outils de l'IN/OUT.
    pub(super) fn call_in_out_tool(
        &self,
        tool: AppTool,
        arguments: &Value,
    ) -> Result<String, String> {
        match tool {
            AppTool::ReadInOut => {
                let read = self
                    .read_in_out(period(arguments)?)
                    .map_err(|error| error.message)?;
                let value = serde_json::to_value(read).map_err(|error| error.to_string())?;
                written(&snake_keys(value))
            }
            AppTool::AddInOrOut => {
                let added = self
                    .add_in_or_out(draft(arguments)?)
                    .map_err(|error| error.message)?;
                written(&json!({ "path": added.path }))
            }
            AppTool::ChangeInOrOut => {
                let path = required(arguments, "path")?;
                self.change_in_or_out(path, draft(arguments)?)
                    .map_err(|error| error.message)?;
                written(&json!({ "path": path }))
            }
            _ => {
                let trashed = self
                    .delete_in_or_out(required(arguments, "path")?)
                    .map_err(|error| error.message)?;
                written(&json!({ "trash_path": trashed }))
            }
        }
    }
}

/// Un entier facultatif.
fn number(arguments: &Value, field: &str) -> Result<Option<i64>, String> {
    match &arguments[field] {
        Value::Null => Ok(None),
        value => value
            .as_i64()
            .map(Some)
            .ok_or_else(|| format!("`{field}` must be an integer")),
    }
}

/// Un entier exigé, dans les bornes de `T`.
fn integer<T: TryFrom<i64>>(arguments: &Value, field: &str) -> Result<T, String> {
    let value = number(arguments, field)?.ok_or_else(|| format!("`{field}` is missing"))?;
    T::try_from(value).map_err(|_| format!("`{field}` is out of limits"))
}

/// La période : l'année `year`, les `months` mois glissants, ou rien (l'année en cours).
fn period(arguments: &Value) -> Result<Option<InOutPeriodItem>, String> {
    let limits = |field: &str| format!("`{field}` is out of limits");
    match (number(arguments, "year")?, number(arguments, "months")?) {
        (Some(_), Some(_)) => Err("give `year` or `months`, not both".to_owned()),
        (Some(year), None) => Ok(Some(InOutPeriodItem::Year {
            year: i32::try_from(year).map_err(|_| limits("year"))?,
        })),
        (None, Some(months)) => Ok(Some(InOutPeriodItem::Rolling {
            months: u32::try_from(months).map_err(|_| limits("months"))?,
        })),
        (None, None) => Ok(None),
    }
}

/// Ce que porte un IN ou un OUT, lu dans les arguments.
fn draft(arguments: &Value) -> Result<InOrOutDraftItem, String> {
    let kind = match required(arguments, "kind")? {
        "in" => InOrOutKindItem::In,
        "out" => InOrOutKindItem::Out,
        other => return Err(format!("`kind` is `in` or `out`, not `{other}`")),
    };
    let size = match required(arguments, "size")? {
        "small" => InOutSizeItem::Small,
        "medium" => InOutSizeItem::Medium,
        "large" => InOutSizeItem::Large,
        other => {
            return Err(format!(
                "`size` is `small`, `medium` or `large`, not `{other}`"
            ));
        }
    };
    Ok(InOrOutDraftItem {
        title: required(arguments, "title")?.to_owned(),
        kind,
        size,
        month: integer(arguments, "month")?,
        year: integer(arguments, "year")?,
        link: optional(arguments, "link").map(str::to_owned),
        text: optional(arguments, "text").unwrap_or_default().to_owned(),
    })
}

/// La même valeur, ses clés écrites comme celles des autres outils : `pointsIn` devient `points_in`.
fn snake_keys(value: Value) -> Value {
    match value {
        Value::Object(fields) => Value::Object(
            fields
                .into_iter()
                .map(|(key, field)| (snake(&key), snake_keys(field)))
                .collect::<Map<String, Value>>(),
        ),
        Value::Array(items) => Value::Array(items.into_iter().map(snake_keys).collect()),
        other => other,
    }
}

fn snake(key: &str) -> String {
    let mut written = String::with_capacity(key.len() + 2);
    for character in key.chars() {
        if character.is_ascii_uppercase() {
            written.push('_');
            written.push(character.to_ascii_lowercase());
        } else {
            written.push(character);
        }
    }
    written
}

#[cfg(test)]
pub(super) fn snake_keys_for_tests(value: Value) -> Value {
    snake_keys(value)
}
