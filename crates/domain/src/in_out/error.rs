//! Ce que l'IN/OUT refuse, avec les mêmes mots pour l'écran et pour les IA.

use std::fmt;

/// Un geste de l'IN/OUT refusé.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum InOutError {
    /// L'IN/OUT n'est pas activé dans cet espace de travail.
    Inactive,
    /// Le mois et l'année sont après le mois courant.
    FutureMonth,
    /// L'année est avant la plus ancienne permise (`YearMonth::OLDEST_YEAR`) et avant celle que
    /// l'IN ou l'OUT porte déjà.
    TooOldMonth,
    /// Le mois ou l'année donnés ne sont pas un mois (1 à 12) d'une année sur quatre chiffres.
    InvalidMonth,
    /// La note n'est pas un IN ni un OUT du dossier `in-out/`.
    NotAnInOrOut,
    /// L'IN ou l'OUT n'existe plus.
    Gone,
    /// Ce qui est donné n'est ni `in` ni `out`.
    UnknownKind(String),
    /// Ce qui est donné n'est ni `small`, ni `medium`, ni `large`.
    UnknownSize(String),
    /// Un poids hors de 1 à 100.
    WeightOutOfRange(u32),
    /// Ce qui est donné pour la période n'est ni une année, ni 3, 6 ou 12 mois.
    UnknownPeriod(String),
}

impl fmt::Display for InOutError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Inactive => f.write_str("L'IN/OUT n'est pas activé dans cet espace de travail."),
            Self::FutureMonth => f.write_str("Un mois futur est refusé."),
            Self::TooOldMonth => write!(
                f,
                "Un mois d'avant {} est refusé.",
                super::YearMonth::OLDEST_YEAR
            ),
            Self::InvalidMonth => {
                f.write_str("Le mois va de 1 à 12 et l'année s'écrit sur quatre chiffres.")
            }
            Self::NotAnInOrOut => f.write_str("Cette note n'est ni un IN ni un OUT."),
            Self::Gone => f.write_str("Cet IN ou cet OUT n'existe plus."),
            Self::UnknownKind(kind) => write!(f, "« {kind} » n'est ni in ni out."),
            Self::UnknownSize(size) => {
                write!(
                    f,
                    "« {size} » n'est pas une taille : small, medium ou large."
                )
            }
            Self::WeightOutOfRange(points) => {
                write!(f, "Un poids de {points} est refusé : de 1 à 100.")
            }
            Self::UnknownPeriod(period) => write!(
                f,
                "« {period} » n'est pas une période : une année, ou 3, 6 ou 12 mois."
            ),
        }
    }
}

impl std::error::Error for InOutError {}

impl crate::HasErrorText for InOutError {
    fn error_text(&self) -> crate::ErrorText {
        use crate::ErrorText;
        match self {
            Self::Inactive => ErrorText::new("erreurs-in-out-pas-active"),
            Self::FutureMonth => ErrorText::new("erreurs-in-out-mois-futur"),
            Self::TooOldMonth => ErrorText::new("erreurs-in-out-mois-trop-ancien")
                .with("annee", super::YearMonth::OLDEST_YEAR),
            Self::InvalidMonth => ErrorText::new("erreurs-in-out-mois-invalide"),
            Self::NotAnInOrOut => ErrorText::new("erreurs-in-out-pas-un-in-ou-out"),
            Self::Gone => ErrorText::new("erreurs-in-out-disparu"),
            Self::UnknownKind(_)
            | Self::UnknownSize(_)
            | Self::WeightOutOfRange(_)
            | Self::UnknownPeriod(_) => ErrorText::detail(self.to_string()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_refusal_is_said_in_french() {
        let said: Vec<String> = [
            InOutError::Inactive,
            InOutError::FutureMonth,
            InOutError::TooOldMonth,
            InOutError::InvalidMonth,
            InOutError::NotAnInOrOut,
            InOutError::Gone,
            InOutError::UnknownKind("x".to_owned()),
            InOutError::UnknownSize("x".to_owned()),
            InOutError::WeightOutOfRange(0),
            InOutError::UnknownPeriod("x".to_owned()),
        ]
        .iter()
        .map(ToString::to_string)
        .collect();
        assert_eq!(
            said,
            [
                "L'IN/OUT n'est pas activé dans cet espace de travail.",
                "Un mois futur est refusé.",
                "Un mois d'avant 1900 est refusé.",
                "Le mois va de 1 à 12 et l'année s'écrit sur quatre chiffres.",
                "Cette note n'est ni un IN ni un OUT.",
                "Cet IN ou cet OUT n'existe plus.",
                "« x » n'est ni in ni out.",
                "« x » n'est pas une taille : small, medium ou large.",
                "Un poids de 0 est refusé : de 1 à 100.",
                "« x » n'est pas une période : une année, ou 3, 6 ou 12 mois.",
            ]
        );
    }
}
