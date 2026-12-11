//! Le mois d'un IN ou d'un OUT : un mois d'une année, le jour n'est pas noté.

use crate::agenda_12::Month;
use crate::crm::Day;

/// Un mois d'une année : rangés dans l'ordre du temps.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct YearMonth {
    year: i32,
    month: Month,
}

/// La première année qui s'écrit sur quatre chiffres.
const FIRST_YEAR: i32 = 1000;
/// La dernière année qui s'écrit sur quatre chiffres.
const LAST_YEAR: i32 = 9999;

impl YearMonth {
    /// La plus ancienne année que l'on donne à un IN ou à un OUT (spécification § 6.3) : un mois
    /// d'avant est refusé, sauf pour un IN ou un OUT qui porte déjà une année plus ancienne.
    pub const OLDEST_YEAR: i32 = 1900;

    /// Le mois `month` (de 1 à 12) de l'année `year` (sur quatre chiffres) ; rien sinon.
    #[must_use]
    pub fn new(year: i32, month: u32) -> Option<Self> {
        if !(FIRST_YEAR..=LAST_YEAR).contains(&year) {
            return None;
        }
        Some(Self {
            year,
            month: Month::new(month)?,
        })
    }

    /// L'année est-elle écrite sur quatre chiffres ?
    #[must_use]
    pub fn is_year(year: i32) -> bool {
        (FIRST_YEAR..=LAST_YEAR).contains(&year)
    }

    /// Ce mois peut-il être donné à un IN ou à un OUT qui porte le mois `kept` (aucun pour un
    /// nouveau) ? Son année n'est pas avant [`Self::OLDEST_YEAR`], ni avant celle de `kept` quand
    /// elle est plus ancienne.
    #[must_use]
    pub fn may_be_given(self, kept: Option<Self>) -> bool {
        let oldest = kept.map_or(Self::OLDEST_YEAR, |kept| kept.year.min(Self::OLDEST_YEAR));
        self.year >= oldest
    }

    /// Le mois du jour `day`.
    #[must_use]
    pub fn of_day(day: Day) -> Self {
        Self::new(day.year(), day.month()).unwrap_or(Self {
            year: day.year().clamp(FIRST_YEAR, LAST_YEAR),
            month: Month::new(day.month()).unwrap_or(Month::ALL[0]),
        })
    }

    /// L'année.
    #[must_use]
    pub fn year(self) -> i32 {
        self.year
    }

    /// Le numéro du mois, de 1 (janvier) à 12 (décembre).
    #[must_use]
    pub fn month(self) -> u32 {
        self.month.number()
    }

    /// Le mois d'avant : décembre de l'année d'avant pour janvier.
    #[must_use]
    pub fn previous(self) -> Self {
        if self.month() == 1 {
            Self::new(self.year - 1, 12).unwrap_or(self)
        } else {
            Self::new(self.year, self.month() - 1).unwrap_or(self)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_month_has_a_year_on_four_digits_and_a_month_from_one_to_twelve() {
        assert!(YearMonth::new(2026, 12).is_some());
        assert!(YearMonth::new(1000, 1).is_some());
        assert!(YearMonth::new(9999, 1).is_some());
        assert_eq!(YearMonth::new(999, 1), None);
        assert_eq!(YearMonth::new(10000, 1), None);
        assert_eq!(YearMonth::new(2026, 0), None);
        assert_eq!(YearMonth::new(2026, 13), None);
    }

    #[test]
    fn a_year_has_four_digits() {
        assert!(YearMonth::is_year(1000));
        assert!(YearMonth::is_year(9999));
        assert!(!YearMonth::is_year(999));
        assert!(!YearMonth::is_year(10000));
    }

    #[test]
    fn a_month_given_to_an_in_or_an_out_is_not_before_1900_unless_it_already_carries_an_older_year()
    {
        let month = |year| YearMonth::new(year, 6).unwrap();
        assert_eq!(YearMonth::OLDEST_YEAR, 1900);
        assert!(month(1900).may_be_given(None));
        assert!(!month(1899).may_be_given(None));
        assert!(month(2026).may_be_given(None));
        assert!(month(1850).may_be_given(Some(month(1850))));
        assert!(month(1899).may_be_given(Some(month(1850))));
        assert!(!month(1849).may_be_given(Some(month(1850))));
        assert!(!month(1899).may_be_given(Some(month(1950))));
        assert!(month(1900).may_be_given(Some(month(1950))));
    }

    #[test]
    fn months_are_ordered_in_time() {
        let earlier = YearMonth::new(2025, 12).unwrap();
        let later = YearMonth::new(2026, 1).unwrap();
        assert!(earlier < later);
        assert!(YearMonth::new(2026, 2).unwrap() > later);
    }

    #[test]
    fn the_month_before_january_is_december_of_the_year_before() {
        let january = YearMonth::new(2026, 1).unwrap();
        assert_eq!(january.previous(), YearMonth::new(2025, 12).unwrap());
        assert_eq!(
            YearMonth::new(2026, 5).unwrap().previous(),
            YearMonth::new(2026, 4).unwrap()
        );
        assert_eq!(january.year(), 2026);
        assert_eq!(january.month(), 1);
    }

    #[test]
    fn the_month_of_a_day_is_its_year_and_month() {
        let day = Day::new(2026, 12, 10).unwrap();
        assert_eq!(YearMonth::of_day(day), YearMonth::new(2026, 12).unwrap());
    }
}
