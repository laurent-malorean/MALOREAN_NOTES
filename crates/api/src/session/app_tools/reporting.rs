//! L'outil du reporting de la semaine (spécification `doc/specs/reporting-hebdomadaire.md`, § 8) : retrouver ou créer le
//! reporting d'une semaine, par le même cas d'usage que la commande de l'interface. L'IA lit et écrit ensuite le
//! fichier avec les outils des notes ; l'outil ne remplit rien. Le second outil y ajoute une ligne, au jour voulu.

use serde_json::{Value, json};

use super::{given, optional, written};
use crate::session::Session;

impl Session {
    /// Le reporting de la semaine de `date` (aujourd'hui sans `date`) : son chemin, son numéro, son année, ses
    /// jours extrêmes, et s'il vient d'être créé.
    pub(super) fn tool_find_or_create_reporting(
        &self,
        arguments: &Value,
    ) -> Result<String, String> {
        let reporting = self
            .open_weekly_reporting(optional(arguments, "date"))
            .map_err(|error| error.message)?;
        written(&json!({
            "path": reporting.path,
            "week": reporting.number,
            "year": reporting.year,
            "first_day": reporting.first_day,
            "last_day": reporting.last_day,
            "created": reporting.created,
        }))
    }

    /// Ajoute une ligne à la fin de la section du jour `date` (aujourd'hui sans `date`) du reporting de sa semaine,
    /// retrouvé ou créé ; rend le chemin, la semaine, l'année, le jour, et si le fichier ou la section est créé.
    pub(super) fn tool_add_reporting_entry(&self, arguments: &Value) -> Result<String, String> {
        let added = self
            .add_reporting_line(optional(arguments, "date"), given(arguments, "text")?)
            .map_err(|error| error.message)?;
        written(&json!({
            "path": added.reporting.path,
            "week": added.reporting.number,
            "year": added.reporting.year,
            "date": added.date,
            "created": added.reporting.created,
            "section_created": added.section_created,
        }))
    }
}
