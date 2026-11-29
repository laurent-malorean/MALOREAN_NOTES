//! Ce que les tests d'IPC partagent : l'erreur qui part vers l'interface est une clé de
//! `erreurs.ftl` et ses paramètres (fiche 0118) ; `as_shown` la remplace par `{ "message": … }`,
//! le texte que l'interface en tire (`errorMessage` du pont), pour que chaque test dise la phrase
//! que l'utilisateur lit.

use serde_json::{Value, json};

const CATALOG: &str = include_str!("../../../../locales/fr/erreurs.ftl");

/// Le texte français d'une clé, rempli avec les paramètres ; rien si la clé n'est pas au catalogue.
fn text_of(key: &str, params: &Value) -> Option<String> {
    let line = CATALOG
        .lines()
        .find_map(|line| line.strip_prefix(key)?.strip_prefix(" = "))?;
    let mut text = line.to_owned();
    for (name, value) in params.as_object()? {
        text = text.replace(&format!("{{ ${name} }}"), value.as_str()?);
    }
    Some(text)
}

/// Une erreur reçue de l'IPC, comme l'interface la montre ; telle quelle si elle n'est pas dans le catalogue
/// (le test qui l'attend échoue alors sur ce qu'il a reçu).
pub(crate) fn as_shown(error: Value) -> Value {
    let said = error
        .get("key")
        .and_then(Value::as_str)
        .and_then(|key| text_of(key, &error["params"]));
    said.map_or(error, |message| json!({ "message": message }))
}
