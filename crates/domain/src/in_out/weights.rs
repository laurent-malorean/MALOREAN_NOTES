//! Les réglages de l'IN/OUT d'un espace de travail (spécification § 4) : activé ou non, et le poids
//! de chaque taille. Gardés dans les préférences de l'application, jamais dans l'espace de travail.

use super::entry::Size;
use super::error::InOutError;

/// Le poids d'une taille : un nombre entier de points, de 1 à 100.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Weight(u32);

/// Le plus petit poids permis.
const MIN_WEIGHT: u32 = 1;
/// Le plus grand poids permis.
const MAX_WEIGHT: u32 = 100;

impl Weight {
    /// Le poids de `points` points.
    ///
    /// # Errors
    ///
    /// [`InOutError::WeightOutOfRange`] hors de 1 à 100.
    pub fn new(points: u32) -> Result<Self, InOutError> {
        if (MIN_WEIGHT..=MAX_WEIGHT).contains(&points) {
            Ok(Self(points))
        } else {
            Err(InOutError::WeightOutOfRange(points))
        }
    }

    /// Son nombre de points.
    #[must_use]
    pub fn points(self) -> u32 {
        self.0
    }
}

/// Le poids de chaque taille.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Weights {
    /// SMALL.
    pub small: Weight,
    /// MEDIUM.
    pub medium: Weight,
    /// LARGE.
    pub large: Weight,
}

/// Par défaut : SMALL 1 point, MEDIUM 3 points, LARGE 10 points.
impl Default for Weights {
    fn default() -> Self {
        Self {
            small: Weight(1),
            medium: Weight(3),
            large: Weight(10),
        }
    }
}

impl Weights {
    /// Le nombre de points d'un IN ou d'un OUT de cette taille.
    #[must_use]
    pub fn of(self, size: Size) -> u32 {
        match size {
            Size::Small => self.small,
            Size::Medium => self.medium,
            Size::Large => self.large,
        }
        .points()
    }
}

/// Les réglages de l'IN/OUT d'un espace de travail. Par défaut : pas activé, poids par défaut.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct InOutSettings {
    /// L'IN/OUT est activé : tant qu'il ne l'est pas, l'espace de travail n'en a pas.
    pub active: bool,
    /// Le poids de chaque taille.
    pub weights: Weights,
}

impl InOutSettings {
    /// Les mêmes réglages si l'IN/OUT est activé.
    ///
    /// # Errors
    ///
    /// [`InOutError::Inactive`] s'il ne l'est pas.
    pub fn activated(self) -> Result<Self, InOutError> {
        if self.active {
            Ok(self)
        } else {
            Err(InOutError::Inactive)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_weight_is_a_whole_number_from_1_to_100() {
        assert_eq!(Weight::new(0), Err(InOutError::WeightOutOfRange(0)));
        assert_eq!(Weight::new(1).map(Weight::points), Ok(1));
        assert_eq!(Weight::new(100).map(Weight::points), Ok(100));
        assert_eq!(Weight::new(101), Err(InOutError::WeightOutOfRange(101)));
    }

    #[test]
    fn the_default_weights_are_1_3_and_10_points() {
        let weights = Weights::default();
        assert_eq!(weights.of(Size::Small), 1);
        assert_eq!(weights.of(Size::Medium), 3);
        assert_eq!(weights.of(Size::Large), 10);
    }

    #[test]
    fn each_size_takes_its_own_weight() {
        let weights = Weights {
            small: Weight::new(2).unwrap(),
            medium: Weight::new(5).unwrap(),
            large: Weight::new(40).unwrap(),
        };
        assert_eq!(weights.of(Size::Small), 2);
        assert_eq!(weights.of(Size::Medium), 5);
        assert_eq!(weights.of(Size::Large), 40);
    }

    #[test]
    fn the_in_out_starts_inactive_and_refuses_until_activated() {
        let settings = InOutSettings::default();
        assert!(!settings.active);
        assert_eq!(settings.weights, Weights::default());
        assert_eq!(settings.activated(), Err(InOutError::Inactive));
        let on = InOutSettings {
            active: true,
            ..settings
        };
        assert_eq!(on.activated(), Ok(on));
    }
}
