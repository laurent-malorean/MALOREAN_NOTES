//! Une ligne du journal technique : un objet JSON par événement, fait seulement des champs permis.

use std::fmt::Debug;

use jiff::Timestamp;
use serde::Serialize;
use serde::ser::{SerializeMap, Serializer};
use tracing::field::{Field, Visit};
use tracing::{Event, Level};

/// Les champs d'un événement que le journal garde, et eux seuls (c'est la seule liste : la couche
/// la lit pour filtrer, la ligne la lit pour s'écrire) : tout autre champ est ignoré,
/// quoi qu'il porte (contenu d'une note, secret, terme cherché). L'opération (`operation`) et son
/// résultat (`result`) sont de courts mots fixes, le code (`code`) est la clé du catalogue des
/// erreurs, la cause (`cause`) est la phrase technique du système, la version (`version`) est celle
/// de l'application, écrite au démarrage.
pub const ALLOWED_FIELDS: [&str; 6] = [
    "operation",
    "result",
    "code",
    "cause",
    "version",
    NUMBER_FIELD,
];

/// Les champs d'un span que le journal garde, et eux seuls : le numéro de corrélation (`correlation`), que
/// l'application pose une fois à l'entrée de chaque commande et de chaque appel d'outil (fiche
/// 0167). Un nombre, jamais un texte : rien de ce que l'utilisateur écrit ne peut y passer.
pub const ALLOWED_SPAN_FIELDS: [&str; 1] = ["correlation"];

/// La longueur au-delà de laquelle une valeur est coupée, en caractères.
const VALUE_LIMIT: usize = 300;

/// Ce qui remplace un mot qui ressemble à un chemin : un chemin peut nommer une note ou un dossier
/// de l'utilisateur.
const PATH_MARK: &str = "<chemin>";

/// Le champ qui est un nombre (une durée en millisecondes) ; tous les autres champs permis sont
/// des textes.
const NUMBER_FIELD: &str = "duration_ms";

/// Le champ de l'événement qui porte son message fixe : écrit toujours, il n'est pas un champ
/// permis (le message ne porte aucune valeur).
const MESSAGE_FIELD: &str = "message";

/// La valeur gardée d'un champ permis : un texte, sauf la durée, qui est un nombre.
#[derive(Debug, Serialize)]
#[serde(untagged)]
enum Kept {
    Text(String),
    Number(u64),
}

/// Une ligne, dans l'ordre où elle s'écrit : la date, le niveau, le module, le numéro de
/// corrélation, puis les champs de [`ALLOWED_FIELDS`] qu'elle porte, dans l'ordre de la liste, enfin
/// le message.
#[derive(Debug)]
pub(super) struct Line {
    ts: String,
    level: &'static str,
    component: String,
    correlation: Option<u64>,
    kept: [Option<Kept>; ALLOWED_FIELDS.len()],
    message: String,
}

impl Serialize for Line {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut line = serializer.serialize_map(None)?;
        line.serialize_entry("ts", &self.ts)?;
        line.serialize_entry("level", self.level)?;
        line.serialize_entry("component", &self.component)?;
        if let Some(correlation) = self.correlation {
            line.serialize_entry("correlation", &correlation)?;
        }
        for (name, value) in ALLOWED_FIELDS.iter().zip(&self.kept) {
            if let Some(value) = value {
                line.serialize_entry(name, value)?;
            }
        }
        line.serialize_entry(MESSAGE_FIELD, &self.message)?;
        line.end()
    }
}

/// Les champs permis d'un événement, au fil de sa lecture : la valeur de chaque champ de
/// [`ALLOWED_FIELDS`], à la place du champ dans la liste. Un champ qui n'y est pas est ignoré.
#[derive(Debug, Default)]
struct Fields {
    message: String,
    kept: [Option<Kept>; ALLOWED_FIELDS.len()],
}

impl Fields {
    /// La place du champ `name` dans la liste des champs permis ; aucune s'il n'est pas permis.
    fn slot(name: &str) -> Option<usize> {
        ALLOWED_FIELDS.iter().position(|allowed| *allowed == name)
    }

    fn keep(&mut self, field: &Field, value: String) {
        let value = scrubbed(&value);
        let name = field.name();
        if name == MESSAGE_FIELD {
            self.message = value;
        } else if name != NUMBER_FIELD
            && let Some(slot) = Self::slot(name)
        {
            self.kept[slot] = Some(Kept::Text(value));
        }
    }
}

impl Visit for Fields {
    fn record_str(&mut self, field: &Field, value: &str) {
        self.keep(field, value.to_owned());
    }

    /// Un nombre : seule la durée d'une opération lente en est un.
    fn record_u64(&mut self, field: &Field, value: u64) {
        let name = field.name();
        if name == NUMBER_FIELD
            && let Some(slot) = Self::slot(name)
        {
            self.kept[slot] = Some(Kept::Number(value));
        }
    }

    fn record_i64(&mut self, field: &Field, value: i64) {
        if let Ok(value) = u64::try_from(value) {
            self.record_u64(field, value);
        }
    }

    fn record_debug(&mut self, field: &Field, value: &dyn Debug) {
        self.keep(field, format!("{value:?}"));
    }
}

/// Le numéro de corrélation d'un span, lu à sa création : un nombre positif dans le champ `correlation`,
/// rien d'autre (un texte donné à ce champ est ignoré).
#[derive(Debug, Default)]
pub(super) struct CorrelationNumber(pub(super) Option<u64>);

impl Visit for CorrelationNumber {
    fn record_u64(&mut self, field: &Field, value: u64) {
        if field.name() == ALLOWED_SPAN_FIELDS[0] {
            self.0 = Some(value);
        }
    }

    fn record_i64(&mut self, field: &Field, value: i64) {
        if let Ok(value) = u64::try_from(value) {
            self.record_u64(field, value);
        }
    }

    fn record_debug(&mut self, _: &Field, _: &dyn Debug) {}
}

/// Le texte sur une seule ligne, sans mot qui ressemble à un chemin, coupé à [`VALUE_LIMIT`].
fn scrubbed(text: &str) -> String {
    let words: Vec<&str> = text
        .split_whitespace()
        .map(|word| {
            if word.contains(['/', '\\']) {
                PATH_MARK
            } else {
                word
            }
        })
        .collect();
    let joined = words.join(" ");
    if joined.chars().count() <= VALUE_LIMIT {
        return joined;
    }
    let cut: String = joined.chars().take(VALUE_LIMIT).collect();
    format!("{cut}…")
}

/// Le nom du niveau, tel qu'il s'écrit dans le journal.
fn level_name(level: Level) -> &'static str {
    match level {
        Level::ERROR => "ERROR",
        Level::WARN => "WARN",
        Level::INFO => "INFO",
        Level::DEBUG => "DEBUG",
        Level::TRACE => "TRACE",
    }
}

impl Line {
    /// La ligne de `event`, écrite à l'instant `now`, avec le numéro de corrélation `correlation` s'il est dans une action.
    pub(super) fn of(event: &Event<'_>, now: Timestamp, correlation: Option<u64>) -> Self {
        let mut fields = Fields::default();
        event.record(&mut fields);
        let metadata = event.metadata();
        Self {
            ts: now.strftime("%Y-%m-%dT%H:%M:%S%.3fZ").to_string(),
            level: level_name(*metadata.level()),
            component: metadata.target().to_owned(),
            correlation,
            kept: fields.kept,
            message: fields.message,
        }
    }

    /// La ligne en JSON, sans fin de ligne.
    pub(super) fn json(&self) -> String {
        serde_json::to_string(self).unwrap_or_default()
    }
}
