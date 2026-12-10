//! La semaine d'un reporting : son année, son numéro, ses jours.
//!
//! L'année d'une semaine est celle de son quatrième jour ; la semaine 1 est celle dont le quatrième jour tombe du 1er
//! au 7 janvier (avec le lundi : la règle ISO 8601). Les numéros avancent d'une semaine à la suivante, jusqu'à 52 ou 53.

use crate::crm::Day;

use super::weekday::Weekday;

/// Le rang du quatrième jour d'une semaine, à partir de son premier jour.
const FOURTH_DAY: i64 = 3;
/// Le dernier jour d'une semaine, à partir de son premier jour.
const LAST_DAY: i64 = 6;
const DAYS_PER_WEEK: i64 = 7;

/// Une semaine d'un reporting.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ReportingWeek {
    year: i32,
    number: u32,
    first: Day,
}

impl ReportingWeek {
    /// La semaine qui contient `day`, quand la semaine commence un `start`.
    #[must_use]
    pub fn containing(day: Day, start: Weekday) -> Self {
        let since_start = (day.days_since_monday() - i64::try_from(start.index()).unwrap_or(0))
            .rem_euclid(DAYS_PER_WEEK);
        let first = day.plus_days(-since_start);
        let fourth = first.plus_days(FOURTH_DAY);
        let year = fourth.year();
        Self {
            year,
            number: week_number(fourth),
            first,
        }
    }

    /// L'année de la semaine : celle de son quatrième jour (le dossier où elle est rangée).
    #[must_use]
    pub fn year(&self) -> i32 {
        self.year
    }

    /// Son numéro dans son année, à partir de 1.
    #[must_use]
    pub fn number(&self) -> u32 {
        self.number
    }

    /// Son premier jour.
    #[must_use]
    pub fn first(&self) -> Day {
        self.first
    }

    /// Son dernier jour : le premier plus six, une semaine dure toujours sept jours.
    #[must_use]
    pub fn last(&self) -> Day {
        self.first.plus_days(LAST_DAY)
    }

    /// Ses sept jours, du premier au dernier.
    #[must_use]
    pub fn days(&self) -> [Day; 7] {
        std::array::from_fn(|offset| {
            self.first
                .plus_days(i64::try_from(offset).unwrap_or_else(|_| unreachable!("0 à 6")))
        })
    }
}

/// Le numéro de la semaine dont `fourth` est le quatrième jour : 1 si ce jour tombe du 1er au 7 janvier.
fn week_number(fourth: Day) -> u32 {
    let new_year = Day::new(fourth.year(), 1, 1).unwrap_or(fourth);
    // Le quatrième jour de la semaine 1 : le premier jour, à partir du 1er janvier, qui a le même jour de la semaine.
    let first_fourth_day =
        (fourth.days_since_monday() - new_year.days_since_monday()).rem_euclid(DAYS_PER_WEEK);
    let since_first = new_year.days_until(fourth) - first_fourth_day;
    u32::try_from(since_first / DAYS_PER_WEEK + 1).unwrap_or(1)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(text: &str) -> Day {
        Day::parse(text).unwrap()
    }

    fn week(text: &str, start: Weekday) -> (i32, u32, String, String) {
        let week = ReportingWeek::containing(day(text), start);
        (
            week.year(),
            week.number(),
            week.first().to_string(),
            week.last().to_string(),
        )
    }

    fn of(text: &str) -> (i32, u32, String, String) {
        week(text, Weekday::Monday)
    }

    fn answer(year: i32, number: u32, first: &str, last: &str) -> (i32, u32, String, String) {
        (year, number, first.to_owned(), last.to_owned())
    }

    #[test]
    fn today_the_monday_30_november_2026_opens_week_49() {
        assert_eq!(
            of("2026-11-30"),
            answer(2026, 49, "2026-11-30", "2026-12-06")
        );
        assert_eq!(
            of("2026-12-06"),
            answer(2026, 49, "2026-11-30", "2026-12-06")
        );
        assert_eq!(
            of("2026-12-02"),
            answer(2026, 49, "2026-11-30", "2026-12-06")
        );
        assert_eq!(
            of("2026-12-07"),
            answer(2026, 50, "2026-12-07", "2026-12-13")
        );
    }

    #[test]
    fn a_week_across_two_years_belongs_to_the_year_of_its_fourth_day() {
        assert_eq!(
            of("2025-12-29"),
            answer(2026, 1, "2025-12-29", "2026-01-04")
        );
        assert_eq!(
            of("2026-01-01"),
            answer(2026, 1, "2025-12-29", "2026-01-04")
        );
        assert_eq!(
            of("2026-01-04"),
            answer(2026, 1, "2025-12-29", "2026-01-04")
        );
        assert_eq!(
            of("2026-01-05"),
            answer(2026, 2, "2026-01-05", "2026-01-11")
        );
        assert_eq!(
            of("2025-12-28"),
            answer(2025, 52, "2025-12-22", "2025-12-28")
        );
    }

    #[test]
    fn the_first_days_of_january_can_belong_to_the_last_week_of_the_year_before() {
        // Le 1er janvier 2027 est un vendredi : la semaine 53 de 2026.
        assert_eq!(
            of("2027-01-01"),
            answer(2026, 53, "2026-12-28", "2027-01-03")
        );
        assert_eq!(
            of("2026-12-28"),
            answer(2026, 53, "2026-12-28", "2027-01-03")
        );
        assert_eq!(
            of("2027-01-04"),
            answer(2027, 1, "2027-01-04", "2027-01-10")
        );
    }

    #[test]
    fn a_year_has_fifty_two_or_fifty_three_weeks() {
        // 2020 et 2026 ont 53 semaines (ISO), 2021 à 2025 en ont 52.
        assert_eq!(of("2020-12-31").1, 53);
        assert_eq!(of("2021-12-31").1, 52);
        assert_eq!(of("2022-12-31").1, 52);
        assert_eq!(of("2023-12-31").1, 52);
        assert_eq!(of("2024-12-31").1, 1);
        assert_eq!(of("2024-12-28").1, 52);
        assert_eq!(of("2026-12-31").1, 53);
        assert_eq!(of("2015-12-31").1, 53);
    }

    #[test]
    fn the_leap_day_has_its_week() {
        assert_eq!(
            of("2024-02-29"),
            answer(2024, 9, "2024-02-26", "2024-03-03")
        );
        assert_eq!(
            of("2028-02-29"),
            answer(2028, 9, "2028-02-28", "2028-03-05")
        );
    }

    #[test]
    fn the_numbers_follow_the_iso_rule_on_every_day_of_several_years() {
        // Mesuré contre la règle ISO écrite autrement : le jeudi de la semaine donne l'année, et son rang dans l'année
        // (de 1 à 366) donne le numéro.
        // Un nombre de tours fixé (les 4 748 jours de 2019 à 2031) : un calcul de jour faux ne
        // fait jamais tourner la boucle sans fin (fiche 0184, complément du 10/12).
        let mut current = day("2019-01-01");
        for _ in 0..4748 {
            let thursday = current.plus_days(3 - current.days_since_monday());
            let ordinal = day(&format!("{:04}-01-01", thursday.year())).days_until(thursday);
            let expected = u32::try_from(ordinal / 7 + 1).unwrap();
            let week = ReportingWeek::containing(current, Weekday::Monday);
            assert_eq!(week.year(), thursday.year(), "{current}");
            assert_eq!(week.number(), expected, "{current}");
            current = current.plus_days(1);
        }
        assert_eq!(current, day("2032-01-01"));
    }

    #[test]
    fn a_week_starting_on_sunday_ends_on_saturday() {
        // Le dimanche 29 novembre 2026 commence la semaine du dimanche au samedi 5 décembre, dont le quatrième jour est un mercredi.
        assert_eq!(
            week("2026-11-29", Weekday::Sunday),
            answer(2026, 48, "2026-11-29", "2026-12-05")
        );
        assert_eq!(
            week("2026-12-05", Weekday::Sunday),
            answer(2026, 48, "2026-11-29", "2026-12-05")
        );
        assert_eq!(
            week("2026-12-06", Weekday::Sunday),
            answer(2026, 49, "2026-12-06", "2026-12-12")
        );
        // Du dimanche 28 décembre 2025 au samedi 3 janvier 2026 : le mercredi 31 décembre donne l'année 2025.
        assert_eq!(
            week("2026-01-01", Weekday::Sunday),
            answer(2025, 53, "2025-12-28", "2026-01-03")
        );
        assert_eq!(
            week("2027-01-01", Weekday::Sunday),
            answer(2026, 52, "2026-12-27", "2027-01-02")
        );
    }

    #[test]
    fn a_week_starting_on_thursday_has_its_fourth_day_on_sunday() {
        // Du jeudi 26 novembre au mercredi 2 décembre : le quatrième jour est le dimanche 29 novembre.
        assert_eq!(
            week("2026-11-30", Weekday::Thursday),
            answer(2026, 48, "2026-11-26", "2026-12-02")
        );
        assert_eq!(
            week("2026-01-01", Weekday::Thursday),
            answer(2026, 1, "2026-01-01", "2026-01-07")
        );
        assert_eq!(
            week("2025-12-31", Weekday::Thursday),
            answer(2025, 52, "2025-12-25", "2025-12-31")
        );
    }

    #[test]
    fn a_week_lasts_seven_days_whatever_the_first_day() {
        for start in Weekday::ALL {
            let week = ReportingWeek::containing(day("2026-11-30"), start);
            assert_eq!(week.first().days_until(week.last()), 6);
            assert_eq!(Weekday::of(week.first()), start);
        }
    }

    #[test]
    fn the_days_of_a_week_go_from_the_first_to_the_last() {
        let week = ReportingWeek::containing(day("2026-11-30"), Weekday::Monday);
        let days: Vec<String> = week.days().iter().map(ToString::to_string).collect();
        assert_eq!(
            days,
            [
                "2026-11-30",
                "2026-12-01",
                "2026-12-02",
                "2026-12-03",
                "2026-12-04",
                "2026-12-05",
                "2026-12-06"
            ]
        );
    }

    #[test]
    fn the_edges_of_the_calendar_do_not_panic() {
        let first = ReportingWeek::containing(day("0001-01-01"), Weekday::Sunday);
        assert!(first.number() >= 1);
        let last = ReportingWeek::containing(day("9999-12-31"), Weekday::Monday);
        assert!(last.number() >= 1);
    }
}
