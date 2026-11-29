//! La carte mentale telle que l'interface la reçoit et la renvoie (fiche 0050).

use domain::mind_map::{MindMap, MindNode, Place};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Un nœud de la carte.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct MindNodeItem {
    /// Son titre, sur une ligne.
    pub title: String,
    /// Sa couleur, un nom de la palette.
    pub color: Option<String>,
    /// Les lignes de son détail.
    pub detail: Vec<String>,
    /// Ses enfants.
    pub children: Vec<MindNodeItem>,
}

/// La place d'un nœud racine, en points.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PlaceItem {
    /// Position horizontale du coin haut gauche.
    pub x: f64,
    /// Position verticale du coin haut gauche.
    pub y: f64,
}

/// Où un nœud déplacé est déposé : les dépôts du glisser-déposer (fiche 0124).
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum MindMapDropItem {
    /// Dernier enfant de la cible.
    Child {
        /// Le chemin de la cible (`1.0`).
        target: String,
    },
    /// Frère de la cible, juste au-dessus.
    Before {
        /// Le chemin de la cible.
        target: String,
    },
    /// Frère de la cible, juste en dessous.
    After {
        /// Le chemin de la cible.
        target: String,
    },
    /// Nœud racine, posé à cette place.
    Root {
        /// La place du nœud racine.
        place: PlaceItem,
    },
}

/// Un geste de l'écran sur une carte mentale (fiche 0124) : un nœud se désigne par son chemin
/// (`1.0.2`), un texte saisi est donné d'un bloc (le détail : lignes séparées par des retours à la
/// ligne).
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum MindMapGestureItem {
    /// Un dernier enfant au nœud.
    AddChild {
        /// Le chemin du parent.
        node: String,
        /// Le titre, sur une ligne.
        title: String,
        /// Le détail, vide pour aucun.
        detail: String,
    },
    /// Un frère juste en dessous du nœud.
    AddSibling {
        /// Le chemin du nœud.
        node: String,
        /// Le titre, sur une ligne.
        title: String,
        /// Le détail, vide pour aucun.
        detail: String,
    },
    /// Un nœud racine à la fin.
    AddRoot {
        /// Le titre, sur une ligne.
        title: String,
        /// Le détail, vide pour aucun.
        detail: String,
        /// Sa place ; la place par défaut de son rang si elle manque.
        #[serde(default)]
        #[ts(optional)]
        place: Option<PlaceItem>,
    },
    /// Le titre et le détail du nœud remplacés par la saisie.
    Edit {
        /// Le chemin du nœud.
        node: String,
        /// Le titre, sur une ligne.
        title: String,
        /// Le détail, vide pour aucun.
        detail: String,
    },
    /// La couleur du nœud, un nom de la palette ; aucune pour la retirer.
    Color {
        /// Le chemin du nœud.
        node: String,
        /// Le nom de la couleur.
        color: Option<String>,
    },
    /// La branche du nœud déplacée.
    Move {
        /// Le chemin du nœud.
        node: String,
        /// Où elle est déposée.
        drop: MindMapDropItem,
    },
    /// La branche du nœud supprimée.
    Delete {
        /// Le chemin du nœud.
        node: String,
    },
}

/// La carte après un geste de l'écran, et le chemin du nœud touché (celui d'avant pour une
/// suppression).
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct MindMapEditItem {
    /// La carte telle que le fichier la dit maintenant.
    pub map: MindMapItem,
    /// Le chemin du nœud touché (`1.0.2`).
    pub node: String,
}

/// Une carte mentale : ses nœuds racines et leur place.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct MindMapItem {
    /// Les nœuds racines.
    pub roots: Vec<MindNodeItem>,
    /// La place de chaque nœud racine, dans le même ordre.
    pub places: Vec<PlaceItem>,
}

impl From<MindNode> for MindNodeItem {
    fn from(node: MindNode) -> Self {
        Self {
            title: node.title,
            color: node.color,
            detail: node.detail,
            children: node.children.into_iter().map(Self::from).collect(),
        }
    }
}

impl From<MindNodeItem> for MindNode {
    fn from(item: MindNodeItem) -> Self {
        Self {
            title: item.title,
            color: item.color,
            detail: item.detail,
            children: item.children.into_iter().map(Self::from).collect(),
        }
    }
}

impl From<MindMap> for MindMapItem {
    fn from(map: MindMap) -> Self {
        Self {
            roots: map.roots.into_iter().map(MindNodeItem::from).collect(),
            places: map
                .places
                .into_iter()
                .map(|place| PlaceItem {
                    x: place.x,
                    y: place.y,
                })
                .collect(),
        }
    }
}

impl From<MindMapItem> for MindMap {
    fn from(item: MindMapItem) -> Self {
        let roots: Vec<MindNode> = item.roots.into_iter().map(MindNode::from).collect();
        let places = (0..roots.len())
            .map(|rank| {
                item.places
                    .get(rank)
                    .map_or(Place::default_of(rank), |place| Place {
                        x: place.x,
                        y: place.y,
                    })
            })
            .collect();
        Self { roots, places }
    }
}
