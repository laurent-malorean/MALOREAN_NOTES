//! L'historique d'une note : ses versions, et la comparaison de deux textes.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Une version d'une note, dans l'historique.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct VersionItem {
    /// Son identifiant, à renvoyer pour la comparer ou la restaurer : `2026-11-18 14h30`. C'est
    /// aussi sa date : l'interface l'écrit dans la langue de l'interface (fiche 0120).
    pub id: String,
}

/// D'où vient un morceau de la comparaison de deux textes : une ligne entre la note actuelle et
/// une version, ou des mots entre une sélection et sa proposition.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum DifferenceKind {
    /// Le morceau est dans les deux textes.
    Same,
    /// Le morceau n'est que dans le premier (la note actuelle, la sélection) : restaurer la
    /// version ou accepter la proposition le retire.
    Removed,
    /// Le morceau n'est que dans le second (la version, la proposition) : restaurer la version ou
    /// accepter la proposition le met.
    Added,
}

/// Un morceau de la comparaison de deux textes : une ligne, ou des mots.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DifferenceItem {
    /// D'où vient le morceau.
    pub kind: DifferenceKind,
    /// Son texte.
    pub text: String,
}
