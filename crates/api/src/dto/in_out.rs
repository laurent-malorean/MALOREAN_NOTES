//! L'IN/OUT, tel que l'interface le reçoit et le donne : ses réglages, ses chiffres d'une période,
//! ses IN et ses OUT (spécification `doc/specs/in-out.md`).

use application::use_cases::{InOrOutDraft, InOrOutRead, InOutView};
use domain::in_out::{
    InOrOutKind, InOutError, InOutPeriod, InOutSettings, Rolling, Size, Tally, Weight, Weights,
    YearMonth,
};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::ApiError;

/// IN ou OUT.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum InOrOutKindItem {
    /// Ce qu'on apprend.
    In,
    /// Ce qu'on produit.
    Out,
}

impl From<InOrOutKind> for InOrOutKindItem {
    fn from(kind: InOrOutKind) -> Self {
        match kind {
            InOrOutKind::In => Self::In,
            InOrOutKind::Out => Self::Out,
        }
    }
}

impl From<InOrOutKindItem> for InOrOutKind {
    fn from(kind: InOrOutKindItem) -> Self {
        match kind {
            InOrOutKindItem::In => Self::In,
            InOrOutKindItem::Out => Self::Out,
        }
    }
}

/// La taille d'un IN ou d'un OUT.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum InOutSizeItem {
    /// SMALL.
    Small,
    /// MEDIUM.
    Medium,
    /// LARGE.
    Large,
}

impl From<Size> for InOutSizeItem {
    fn from(size: Size) -> Self {
        match size {
            Size::Small => Self::Small,
            Size::Medium => Self::Medium,
            Size::Large => Self::Large,
        }
    }
}

impl From<InOutSizeItem> for Size {
    fn from(size: InOutSizeItem) -> Self {
        match size {
            InOutSizeItem::Small => Self::Small,
            InOutSizeItem::Medium => Self::Medium,
            InOutSizeItem::Large => Self::Large,
        }
    }
}

/// Le poids de chaque taille, en points.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOutWeightsItem {
    /// SMALL.
    pub small: u32,
    /// MEDIUM.
    pub medium: u32,
    /// LARGE.
    pub large: u32,
}

impl From<Weights> for InOutWeightsItem {
    fn from(weights: Weights) -> Self {
        Self {
            small: weights.small.points(),
            medium: weights.medium.points(),
            large: weights.large.points(),
        }
    }
}

impl TryFrom<InOutWeightsItem> for Weights {
    type Error = ApiError;

    fn try_from(item: InOutWeightsItem) -> Result<Self, ApiError> {
        let weight = |points| Weight::new(points).map_err(application::AppError::from);
        Ok(Self {
            small: weight(item.small)?,
            medium: weight(item.medium)?,
            large: weight(item.large)?,
        })
    }
}

/// Les réglages de l'IN/OUT de l'espace de travail ouvert.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOutSettingsItem {
    /// L'IN/OUT est activé.
    pub active: bool,
    /// Le poids de chaque taille, de 1 à 100.
    pub weights: InOutWeightsItem,
}

impl From<InOutSettings> for InOutSettingsItem {
    fn from(settings: InOutSettings) -> Self {
        Self {
            active: settings.active,
            weights: settings.weights.into(),
        }
    }
}

impl TryFrom<InOutSettingsItem> for InOutSettings {
    type Error = ApiError;

    fn try_from(item: InOutSettingsItem) -> Result<Self, ApiError> {
        Ok(Self {
            active: item.active,
            weights: item.weights.try_into()?,
        })
    }
}

/// La période des chiffres : une année civile, ou 3, 6 ou 12 mois glissants.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum InOutPeriodItem {
    /// L'année civile `year`.
    Year {
        /// L'année, sur quatre chiffres.
        year: i32,
    },
    /// Les `months` mois glissants : 3, 6 ou 12.
    Rolling {
        /// Le nombre de mois.
        months: u32,
    },
}

impl TryFrom<InOutPeriodItem> for InOutPeriod {
    type Error = ApiError;

    fn try_from(item: InOutPeriodItem) -> Result<Self, ApiError> {
        let period = match item {
            InOutPeriodItem::Year { year } => Self::year(year),
            InOutPeriodItem::Rolling { months } => Rolling::new(months).map(Self::Rolling),
        };
        Ok(period.map_err(application::AppError::from)?)
    }
}

/// Ce que l'interface donne pour ajouter ou modifier un IN ou un OUT.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOrOutDraftItem {
    /// Le titre, obligatoire.
    pub title: String,
    /// IN ou OUT.
    pub kind: InOrOutKindItem,
    /// La taille.
    pub size: InOutSizeItem,
    /// Le mois, de 1 à 12.
    pub month: u32,
    /// L'année, sur quatre chiffres.
    pub year: i32,
    /// La note liée, par son titre ; aucune si vide.
    pub link: Option<String>,
    /// Le texte libre.
    pub text: String,
}

impl TryFrom<InOrOutDraftItem> for InOrOutDraft {
    type Error = ApiError;

    fn try_from(item: InOrOutDraftItem) -> Result<Self, ApiError> {
        let month = YearMonth::new(item.year, item.month)
            .ok_or(application::AppError::from(InOutError::InvalidMonth))?;
        Ok(Self {
            title: item.title,
            kind: item.kind.into(),
            size: item.size.into(),
            month,
            link: item.link,
            text: item.text,
        })
    }
}

/// Un IN ou un OUT, tel que la liste et la fenêtre de modification le montrent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOrOutItem {
    /// Le chemin de sa note.
    pub path: String,
    /// Son titre.
    pub title: String,
    /// IN ou OUT.
    pub kind: InOrOutKindItem,
    /// Sa taille.
    pub size: InOutSizeItem,
    /// Son mois, de 1 à 12.
    pub month: u32,
    /// Son année.
    pub year: i32,
    /// La note liée, par son titre.
    pub link: Option<String>,
    /// Son texte libre.
    pub text: String,
    /// Ses points : le poids de sa taille.
    pub points: u32,
}

/// Les points et les nombres d'une période ou d'un mois.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOutTallyItem {
    /// Les points IN.
    pub points_in: u32,
    /// Les points OUT.
    pub points_out: u32,
    /// Le nombre d'IN par taille : SMALL, MEDIUM, LARGE.
    pub count_in: Vec<u32>,
    /// Le nombre d'OUT par taille, dans le même ordre.
    pub count_out: Vec<u32>,
    /// % IN, entier ; aucun sans IN ni OUT.
    pub percent_in: Option<u32>,
    /// % OUT, entier, 100 moins % IN ; aucun sans IN ni OUT.
    pub percent_out: Option<u32>,
}

impl From<Tally> for InOutTallyItem {
    fn from(tally: Tally) -> Self {
        let shares = tally.shares();
        Self {
            points_in: tally.points_in,
            points_out: tally.points_out,
            count_in: tally.count_in.to_vec(),
            count_out: tally.count_out.to_vec(),
            percent_in: shares.map(|shares| shares.in_percent),
            percent_out: shares.map(|shares| shares.out_percent),
        }
    }
}

/// Un mois de la période.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOutMonthItem {
    /// L'année.
    pub year: i32,
    /// Le mois, de 1 à 12.
    pub month: u32,
    /// Le mois n'est pas encore arrivé : grisé.
    pub future: bool,
    /// Ses chiffres ; aucun pour un mois sans IN ni OUT.
    pub tally: Option<InOutTallyItem>,
}

/// Un fichier illisible, laissé de côté.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOutUnreadableItem {
    /// Le chemin du fichier.
    pub path: String,
    /// La raison : `title`, `size`, `month`, `year` ou `future`.
    pub reason: String,
}

/// L'IN/OUT d'une période.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InOutItem {
    /// L'année du mois courant.
    pub current_year: i32,
    /// Le mois courant, de 1 à 12.
    pub current_month: u32,
    /// Les poids en vigueur.
    pub weights: InOutWeightsItem,
    /// Les chiffres de toute la période.
    pub total: InOutTallyItem,
    /// Les mois de la période, du plus ancien au plus récent.
    pub months: Vec<InOutMonthItem>,
    /// Les IN et les OUT de la période, du mois le plus récent au plus ancien.
    pub entries: Vec<InOrOutItem>,
    /// Les fichiers illisibles.
    pub unreadable: Vec<InOutUnreadableItem>,
    /// Les années à choisir, de la plus récente à la plus ancienne.
    pub years: Vec<i32>,
}

/// Un IN ou un OUT lu, avec ses points d'après ces poids.
fn in_or_out_item(read: &InOrOutRead, weights: Weights) -> InOrOutItem {
    let entry = &read.entry;
    InOrOutItem {
        path: read.path.to_path(),
        title: entry.title.clone(),
        kind: entry.kind.into(),
        size: entry.size.into(),
        month: entry.month.month(),
        year: entry.month.year(),
        link: entry.link.clone(),
        text: entry.text.clone(),
        points: weights.of(entry.size),
    }
}

impl From<InOutView> for InOutItem {
    fn from(view: InOutView) -> Self {
        Self {
            current_year: view.now.year(),
            current_month: view.now.month(),
            weights: view.weights.into(),
            total: view.figures.total.into(),
            months: view
                .figures
                .months
                .iter()
                .map(|month| InOutMonthItem {
                    year: month.month.year(),
                    month: month.month.month(),
                    future: month.future,
                    tally: month.tally.map(Into::into),
                })
                .collect(),
            entries: view
                .entries
                .iter()
                .map(|read| in_or_out_item(read, view.weights))
                .collect(),
            unreadable: view
                .unreadable
                .iter()
                .map(|(path, reason)| InOutUnreadableItem {
                    path: path.to_path(),
                    reason: reason.key().to_owned(),
                })
                .collect(),
            years: view.years,
        }
    }
}
