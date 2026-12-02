//! Les avertissements de l'application vus de l'interface (fiche 0153) : ce qui ne va pas sans
//! empêcher de travailler, et que l'utilisateur doit savoir.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Ce que l'application doit dire à l'utilisateur, au moment où l'interface le demande.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AppWarningsItem {
    /// L'index de l'espace de travail ouvert n'a pas pu suivre un changement de fichier : les
    /// notes sont enregistrées, la recherche peut être en retard jusqu'à sa reconstruction.
    pub index_to_rebuild: bool,
    /// Le fichier des préférences était illisible : il est gardé à côté, et les réglages sont
    /// repartis de leurs valeurs par défaut.
    pub preferences_set_aside: bool,
}
