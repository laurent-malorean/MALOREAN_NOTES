//! Ce que le canvas garde sans le montrer (`doc/format/canvas.md`, § 8) : les cartes d'une sorte que
//! l'application ne connaît pas (ajoutées par un module d'Obsidian, ou par une version plus récente du
//! format) et les flèches qui touchent l'une d'elles. Elles ne sont ni montrées, ni comptées, ni
//! changées : elles sont réécrites telles qu'elles étaient, à leur place.

use crate::canvas::{Canvas, CanvasArrow, CanvasCard, CanvasError};
use crate::json::Json;

/// Les sortes de carte que l'application connaît.
const KNOWN_KINDS: [&str; 4] = ["text", "file", "link", "group"];

/// Une carte d'une sorte inconnue, gardée telle quelle.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct KeptCard {
    /// Son identifiant, ou son écriture compacte si elle n'en a pas de texte : la clé de la fusion.
    pub(crate) key: String,
    /// Le nombre de cartes montrées qui la précèdent : sa place dans l'ordre des cartes.
    pub(crate) slot: usize,
    /// Son objet JSON entier.
    pub(crate) json: Json,
}

/// Une flèche qui touche une carte gardée sans être montrée, gardée telle quelle.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct KeptArrow {
    /// Le nombre de flèches montrées qui la précèdent.
    pub(crate) slot: usize,
    /// La flèche.
    pub(crate) arrow: CanvasArrow,
}

/// Les cartes et les flèches que le canvas garde sans les montrer.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub(crate) struct Kept {
    pub(crate) cards: Vec<KeptCard>,
    pub(crate) arrows: Vec<KeptArrow>,
}

impl KeptCard {
    fn of(json: &Json, slot: usize) -> Self {
        let key = match json.get("id") {
            Some(Json::String(id)) => id.clone(),
            _ => json.to_compact(),
        };
        Self {
            key,
            slot,
            json: json.clone(),
        }
    }

    /// Son identifiant, s'il en a un (texte).
    fn id(&self) -> Option<&str> {
        self.json.get("id").and_then(Json::as_str)
    }
}

/// Vrai si `item` est une carte d'une sorte inconnue : un objet dont `type` est un texte qui n'est
/// pas l'une des quatre sortes.
fn is_unknown_kind(item: &Json) -> bool {
    item.get("type")
        .and_then(Json::as_str)
        .is_some_and(|kind| !KNOWN_KINDS.contains(&kind))
}

/// Sépare les `nodes` du fichier en cartes connues (lues) et cartes gardées.
pub(crate) fn split_nodes(
    items: &[Json],
    known: impl Fn(&Json) -> Result<CanvasCard, CanvasError>,
) -> Result<(Vec<CanvasCard>, Vec<KeptCard>), CanvasError> {
    let mut cards = Vec::new();
    let mut kept = Vec::new();
    for item in items {
        if is_unknown_kind(item) {
            kept.push(KeptCard::of(item, cards.len()));
        } else {
            cards.push(known(item)?);
        }
    }
    Ok((cards, kept))
}

impl Kept {
    /// Les identifiants des cartes gardées.
    pub(crate) fn card_ids(&self) -> impl Iterator<Item = &str> {
        self.cards.iter().filter_map(KeptCard::id)
    }

    /// Retire de `arrows` celles qui touchent une carte gardée et les garde ici.
    pub(crate) fn hide_arrows(&mut self, arrows: &mut Vec<CanvasArrow>) {
        let ids: Vec<String> = self.card_ids().map(str::to_owned).collect();
        let touches =
            |arrow: &CanvasArrow| ids.iter().any(|id| *id == arrow.from || *id == arrow.to);
        let mut shown = 0;
        for arrow in std::mem::take(arrows) {
            if touches(&arrow) {
                self.arrows.push(KeptArrow { slot: shown, arrow });
            } else {
                arrows.push(arrow);
                shown += 1;
            }
        }
    }

    /// Retire les flèches gardées dont l'un des bouts n'est ni l'une des cartes gardées ni l'une de
    /// `cards` : une flèche sans carte rendrait le fichier invalide.
    pub(crate) fn prune(&mut self, cards: &[CanvasCard]) {
        let ids: Vec<String> = self.card_ids().map(str::to_owned).collect();
        let exists =
            |end: &str| ids.iter().any(|id| id == end) || cards.iter().any(|c| c.id == end);
        self.arrows
            .retain(|kept| exists(&kept.arrow.from) && exists(&kept.arrow.to));
    }

    /// La carte montrée de rang `at` vient d'être retirée : les cartes gardées qui la suivaient la
    /// comptent en moins, pour rester entre les mêmes cartes.
    pub(crate) fn card_removed_at(&mut self, at: usize) {
        for kept in self.cards.iter_mut().filter(|kept| kept.slot > at) {
            kept.slot -= 1;
        }
    }

    /// Une carte montrée vient d'être insérée au rang `at` : celles qui la suivent la comptent en plus.
    pub(crate) fn card_inserted_at(&mut self, at: usize) {
        for kept in self.cards.iter_mut().filter(|kept| kept.slot > at) {
            kept.slot += 1;
        }
    }

    /// Retire les flèches gardées qui touchent la carte `id`.
    pub(crate) fn forget_arrows_of(&mut self, id: &str) {
        self.arrows
            .retain(|kept| kept.arrow.from != id && kept.arrow.to != id);
    }
}

impl Canvas {
    /// Ce canvas avec ce que `read` garde sans le montrer : l'écran ne reçoit pas ces cartes et ne
    /// peut donc pas les rendre ; à l'enregistrement, Rust les reprend de ce que l'écran avait lu.
    /// Un canvas qui garde déjà des cartes (un canvas lu du fichier puis changé par un outil) les
    /// garde : ce qu'il a changé n'est pas défait. Une flèche gardée dont la carte montrée a disparu
    /// disparaît aussi.
    #[must_use]
    pub fn with_kept_of(mut self, read: &Self) -> Self {
        if self.kept.cards.is_empty() {
            self.kept = read.kept.clone();
        }
        self.kept.prune(&self.cards);
        self
    }
}

#[cfg(test)]
#[path = "canvas_kept_tests.rs"]
mod tests;
