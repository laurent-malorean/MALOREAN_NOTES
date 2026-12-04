//! Les réglages des reportings d'un espace de travail : le dossier, le premier jour de la semaine, les jours actifs.

use crate::Folder;

use super::weekday::Weekday;

/// Le dossier des reportings tant que l'utilisateur n'en a pas choisi un autre.
pub const DEFAULT_FOLDER: &str = "agenda52";

/// Les jours actifs d'un reporting : au moins un, jamais zéro.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ActiveDays([bool; 7]);

impl ActiveDays {
    /// Les jours actifs donnés, rangés du lundi au dimanche ; rien s'il n'y en a aucun.
    #[must_use]
    pub fn from_flags(flags: [bool; 7]) -> Option<Self> {
        flags.contains(&true).then_some(Self(flags))
    }

    /// Les jours de cette liste ; rien s'il n'y en a aucun.
    #[must_use]
    pub fn from_days(days: &[Weekday]) -> Option<Self> {
        Self::from_flags(Weekday::ALL.map(|day| days.contains(&day)))
    }

    /// Ce jour est-il actif ?
    #[must_use]
    pub fn contains(&self, day: Weekday) -> bool {
        self.0[day.index()]
    }

    /// Les sept cases, du lundi au dimanche. (Pour les tests.)
    #[cfg(test)]
    #[must_use]
    pub(crate) fn flags(&self) -> [bool; 7] {
        self.0
    }

    /// Les jours actifs, du lundi au dimanche.
    #[must_use]
    pub fn days(&self) -> Vec<Weekday> {
        Weekday::ALL
            .into_iter()
            .filter(|day| self.contains(*day))
            .collect()
    }

    /// Le nombre de jours actifs, d'au moins un.
    #[must_use]
    pub fn count(&self) -> usize {
        self.0.iter().filter(|active| **active).count()
    }
}

impl Default for ActiveDays {
    /// Du lundi au vendredi.
    fn default() -> Self {
        Self([true, true, true, true, true, false, false])
    }
}

/// Les réglages des reportings d'un espace de travail.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReportingSettings {
    /// Le dossier des reportings, créé au premier besoin.
    pub folder: Folder,
    /// Le jour par lequel commence la semaine.
    pub week_start: Weekday,
    /// Les jours qui ont une section dans un reporting neuf.
    pub active_days: ActiveDays,
}

impl Default for ReportingSettings {
    /// `agenda52`, une semaine qui commence le lundi, du lundi au vendredi.
    fn default() -> Self {
        Self {
            folder: Folder::parse(DEFAULT_FOLDER)
                .unwrap_or_else(|_| unreachable!("agenda52 est un nom de dossier valable")),
            week_start: Weekday::Monday,
            active_days: ActiveDays::default(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn by_default_the_reportings_go_in_agenda52_from_monday_to_friday() {
        let settings = ReportingSettings::default();
        assert_eq!(settings.folder.to_path(), "agenda52");
        assert_eq!(settings.week_start, Weekday::Monday);
        assert_eq!(
            settings.active_days.days(),
            [
                Weekday::Monday,
                Weekday::Tuesday,
                Weekday::Wednesday,
                Weekday::Thursday,
                Weekday::Friday
            ]
        );
        assert_eq!(settings.active_days.count(), 5);
    }

    #[test]
    fn the_active_days_are_seven_boxes_from_monday_to_sunday() {
        let days = ActiveDays::from_flags([false, false, true, false, false, true, true]).unwrap();
        assert!(!days.contains(Weekday::Monday));
        assert!(days.contains(Weekday::Wednesday));
        assert!(days.contains(Weekday::Saturday));
        assert!(days.contains(Weekday::Sunday));
        assert_eq!(days.flags(), [false, false, true, false, false, true, true]);
        assert_eq!(days.count(), 3);
    }

    #[test]
    fn at_least_one_day_stays_active() {
        assert_eq!(ActiveDays::from_flags([false; 7]), None);
        assert_eq!(ActiveDays::from_days(&[]), None);
        let one = ActiveDays::from_days(&[Weekday::Sunday]).unwrap();
        assert_eq!(one.days(), [Weekday::Sunday]);
        assert_eq!(one.count(), 1);
    }

    #[test]
    fn the_days_of_a_list_are_ordered_from_monday_whatever_the_list_order() {
        let days = ActiveDays::from_days(&[Weekday::Friday, Weekday::Monday]).unwrap();
        assert_eq!(days.days(), [Weekday::Monday, Weekday::Friday]);
    }
}
