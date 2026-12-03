//! La version de l'application vue de l'interface (fiche 0165) : son numéro et le commit Git exact dont
//! elle est construite, tels que l'assemblage les a fixés à la compilation.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Ce que l'application dit de sa construction, pour relier une application distribuée à son code source.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AppBuildItem {
    /// Le numéro de version (`Majeur.mineur.correctif`, celui de `Cargo.toml`).
    pub version: String,
    /// Les 12 premiers caractères du commit Git ; rien si la compilation ne l'a pas su (l'interface dit « inconnu »).
    pub commit: Option<String>,
    /// L'arbre de travail avait des changements suivis non commités à la compilation.
    pub modified: bool,
}

impl AppBuildItem {
    /// La construction de `version`, du `commit` donné par la compilation (rien s'il est inconnu).
    #[must_use]
    pub fn new(version: &str, commit: Option<&str>, modified: bool) -> Self {
        Self {
            version: version.to_owned(),
            commit: commit.map(str::to_owned),
            modified,
        }
    }
}
