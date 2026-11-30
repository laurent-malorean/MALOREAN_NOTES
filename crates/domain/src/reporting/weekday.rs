//! Les jours de la semaine, du lundi au dimanche : le premier jour de la semaine d'un reporting et ses jours actifs.

use crate::crm::Day;

/// Un jour de la semaine.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Weekday {
    /// Lundi.
    Monday,
    /// Mardi.
    Tuesday,
    /// Mercredi.
    Wednesday,
    /// Jeudi.
    Thursday,
    /// Vendredi.
    Friday,
    /// Samedi.
    Saturday,
    /// Dimanche.
    Sunday,
}

impl Weekday {
    /// Les sept jours, du lundi au dimanche.
    pub const ALL: [Self; 7] = [
        Self::Monday,
        Self::Tuesday,
        Self::Wednesday,
        Self::Thursday,
        Self::Friday,
        Self::Saturday,
        Self::Sunday,
    ];

    /// Son rang depuis le lundi : 0 pour le lundi, 6 pour le dimanche.
    #[must_use]
    pub fn index(self) -> usize {
        Self::ALL
            .iter()
            .position(|day| *day == self)
            .unwrap_or_else(|| unreachable!("un jour est dans la liste des sept jours"))
    }

    /// Le jour de ce rang depuis le lundi ; rien au-delà de 6.
    #[must_use]
    pub fn from_index(index: usize) -> Option<Self> {
        Self::ALL.get(index).copied()
    }

    /// Le jour de la semaine de ce jour du calendrier.
    #[must_use]
    pub fn of(day: Day) -> Self {
        let index = usize::try_from(day.days_since_monday())
            .unwrap_or_else(|_| unreachable!("le rang depuis le lundi est entre 0 et 6"));
        Self::from_index(index).unwrap_or_else(|| unreachable!("le rang est entre 0 et 6"))
    }

    /// Son nom de réglage, qui ne change jamais : `monday`… `sunday`.
    #[must_use]
    pub fn key(self) -> &'static str {
        match self {
            Self::Monday => "monday",
            Self::Tuesday => "tuesday",
            Self::Wednesday => "wednesday",
            Self::Thursday => "thursday",
            Self::Friday => "friday",
            Self::Saturday => "saturday",
            Self::Sunday => "sunday",
        }
    }

    /// Le jour qui porte ce nom de réglage, s'il y en a un.
    #[must_use]
    pub fn from_key(key: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|day| day.key() == key)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_week_runs_from_monday_to_sunday() {
        for (index, day) in Weekday::ALL.into_iter().enumerate() {
            assert_eq!(day.index(), index);
            assert_eq!(Weekday::from_index(index), Some(day));
        }
        assert_eq!(Weekday::from_index(7), None);
    }

    #[test]
    fn a_day_of_the_calendar_has_its_weekday() {
        let of = |text: &str| Weekday::of(Day::parse(text).unwrap());
        assert_eq!(of("2026-11-30"), Weekday::Monday);
        assert_eq!(of("2026-12-03"), Weekday::Thursday);
        assert_eq!(of("2026-12-06"), Weekday::Sunday);
        assert_eq!(of("1970-01-01"), Weekday::Thursday);
        assert_eq!(of("2024-02-29"), Weekday::Thursday);
    }

    #[test]
    fn a_weekday_has_a_setting_name_and_is_found_by_it() {
        let keys: Vec<_> = Weekday::ALL.map(Weekday::key).into();
        assert_eq!(
            keys,
            [
                "monday",
                "tuesday",
                "wednesday",
                "thursday",
                "friday",
                "saturday",
                "sunday"
            ]
        );
        for day in Weekday::ALL {
            assert_eq!(Weekday::from_key(day.key()), Some(day));
        }
        assert_eq!(Weekday::from_key("Monday"), None);
        assert_eq!(Weekday::from_key(""), None);
    }
}
