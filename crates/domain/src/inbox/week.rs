//! Le rangement de l'Inbox (format § 4) : par semaine du lundi au dimanche (règle ISO 8601 : son
//! année est celle de son jeudi), la plus récente d'abord ; dans une semaine, le plus récent en
//! haut ; une semaine sans élément n'existe pas. Et le nom de fichier d'un élément, tiré de son
//! moment d'ajout.

use crate::crm::{Day, InvalidDay};
use crate::reporting::{ReportingWeek, Weekday};
use crate::{FileName, Moment};

/// La longueur du nom tiré d'un moment, `2026-12-10-1830`, avant un éventuel `-2`.
const MOMENT_STEM_CHARS: usize = 15;
/// Le nombre de jours d'une semaine.
const DAYS_PER_WEEK: i64 = 7;

/// Le numéro d'un nom sans suffixe : le premier.
const FIRST_NUMBER: u32 = 1;

/// Une semaine du lundi au dimanche, rangée dans le temps : son année (celle de son jeudi) puis
/// son numéro.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct IsoWeek {
    /// L'année de la semaine : celle de son jeudi.
    pub year: i32,
    /// Son numéro dans l'année, de 1 à 53.
    pub number: u32,
}

impl IsoWeek {
    /// La semaine du moment `moment`.
    ///
    /// # Errors
    ///
    /// [`InvalidDay`] si le jour du moment n'existe pas (31 février).
    pub fn of(moment: Moment) -> Result<Self, InvalidDay> {
        let week = ReportingWeek::containing(Day::from_moment(moment)?, Weekday::Monday);
        Ok(Self {
            year: week.year(),
            number: week.number(),
        })
    }

    /// Son lundi : celui de la semaine du 4 janvier de son année (toujours la semaine 1), plus une
    /// semaine par numéro.
    #[must_use]
    pub fn monday(self) -> Day {
        let fourth = Day::new(self.year, 1, 4)
            .unwrap_or_else(|_| unreachable!("le 4 janvier existe chaque année"));
        fourth
            .monday()
            .plus_days(DAYS_PER_WEEK * (i64::from(self.number) - 1))
    }

    /// Son dimanche : le lundi plus six jours.
    #[must_use]
    pub fn sunday(self) -> Day {
        self.monday().plus_days(DAYS_PER_WEEK - 1)
    }
}

/// Une semaine de l'Inbox et ses éléments, le plus récent en haut.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InboxWeek<T> {
    /// La semaine.
    pub week: IsoWeek,
    /// Ses éléments.
    pub items: Vec<T>,
}

/// Le nom de fichier d'un élément ajouté à `moment` : `2026-12-10-1830.md`.
#[must_use]
pub fn item_name(moment: Moment) -> FileName {
    let (year, month, day, hour, minute) = moment.parts();
    FileName::parse(&format!(
        "{year:04}-{month:02}-{day:02}-{hour:02}{minute:02}.md"
    ))
    .unwrap_or_else(|_| unreachable!("un moment donne un nom de fichier"))
}

/// Le rang d'arrivée d'un élément dans sa minute, lu dans son nom : 2 pour `…-1830-2`, 1 sans
/// suffixe (ou pour un nom qui n'est pas tiré d'un moment).
#[must_use]
pub fn arrival_number(name: &FileName) -> u32 {
    name.stem()
        .get(MOMENT_STEM_CHARS..)
        .and_then(|rest| rest.strip_prefix('-'))
        .filter(|digits| !digits.is_empty() && digits.bytes().all(|b| b.is_ascii_digit()))
        .and_then(|digits| digits.parse().ok())
        .unwrap_or(FIRST_NUMBER)
}

/// Ce qui range un élément : sa semaine, son moment d'ajout, son nom de fichier.
pub type Placing<'a> = (IsoWeek, Moment, &'a FileName);

/// Les éléments `items` rangés par semaine, la plus récente d'abord ; dans une semaine, le plus
/// récent en haut, puis, dans la même minute, le rang d'arrivée le plus grand, puis le nom.
#[must_use]
pub fn by_week<T>(mut items: Vec<T>, placing: impl Fn(&T) -> Placing<'_>) -> Vec<InboxWeek<T>> {
    items.sort_by(|a, b| {
        let (a_week, a_added, a_name) = placing(a);
        let (b_week, b_added, b_name) = placing(b);
        (b_week, b_added, arrival_number(b_name), b_name.as_str()).cmp(&(
            a_week,
            a_added,
            arrival_number(a_name),
            a_name.as_str(),
        ))
    });
    let mut weeks: Vec<InboxWeek<T>> = Vec::new();
    for item in items {
        let week = placing(&item).0;
        match weeks.last_mut() {
            Some(last) if last.week == week => last.items.push(item),
            _ => weeks.push(InboxWeek {
                week,
                items: vec![item],
            }),
        }
    }
    weeks
}

#[cfg(test)]
mod tests {
    use super::*;

    fn moment(year: i32, month: u32, day: u32, hour: u32, minute: u32) -> Moment {
        Moment::new(year, month, day, hour, minute).unwrap()
    }

    fn week(year: i32, number: u32) -> IsoWeek {
        IsoWeek { year, number }
    }

    #[test]
    fn a_week_goes_from_monday_to_sunday_and_belongs_to_the_year_of_its_thursday() {
        assert_eq!(IsoWeek::of(moment(2026, 12, 7, 0, 0)), Ok(week(2026, 50)));
        assert_eq!(
            IsoWeek::of(moment(2026, 12, 13, 23, 59)),
            Ok(week(2026, 50))
        );
        assert_eq!(IsoWeek::of(moment(2026, 12, 14, 0, 0)), Ok(week(2026, 51)));
        assert_eq!(IsoWeek::of(moment(2025, 12, 29, 9, 0)), Ok(week(2026, 1)));
        assert_eq!(IsoWeek::of(moment(2027, 1, 1, 9, 0)), Ok(week(2026, 53)));
        assert!(IsoWeek::of(moment(2026, 2, 31, 9, 0)).is_err());
        assert!(week(2026, 1) > week(2025, 52));
        assert!(week(2026, 2) > week(2026, 1));
    }

    #[test]
    fn a_week_gives_its_monday_and_its_sunday() {
        let days = |week: IsoWeek| (week.monday().to_string(), week.sunday().to_string());
        let pair = |monday: &str, sunday: &str| (monday.to_owned(), sunday.to_owned());
        assert_eq!(days(week(2026, 50)), pair("2026-12-07", "2026-12-13"));
        assert_eq!(days(week(2026, 49)), pair("2026-11-30", "2026-12-06"));
        assert_eq!(days(week(2026, 1)), pair("2025-12-29", "2026-01-04"));
        assert_eq!(days(week(2021, 1)), pair("2021-01-04", "2021-01-10"));
        assert_eq!(days(week(2026, 53)), pair("2026-12-28", "2027-01-03"));
    }

    #[test]
    fn a_moment_is_given_to_the_screen_in_iso_8601() {
        assert_eq!(moment(2026, 1, 2, 3, 4).iso(), "2026-01-02T03:04");
        assert_eq!(moment(2026, 12, 10, 18, 30).iso(), "2026-12-10T18:30");
    }

    #[test]
    fn the_name_of_an_item_is_its_moment_to_the_minute() {
        assert_eq!(
            item_name(moment(2026, 1, 2, 3, 4)).as_str(),
            "2026-01-02-0304.md"
        );
        assert_eq!(
            item_name(moment(2026, 12, 10, 18, 30)).as_str(),
            "2026-12-10-1830.md"
        );
    }

    #[test]
    fn the_arrival_number_is_read_after_the_moment() {
        let number = |name: &str| arrival_number(&FileName::parse(name).unwrap());
        assert_eq!(number("2026-12-10-1830.md"), 1);
        assert_eq!(number("2026-12-10-1830-2.md"), 2);
        assert_eq!(number("2026-12-10-1830-12.md"), 12);
        assert_eq!(number("2026-12-10-1830-.md"), 1);
        assert_eq!(number("2026-12-10-1830-x2.md"), 1);
        assert_eq!(number("2026-12-10-1830-+2.md"), 1);
        assert_eq!(number("2026-12-10-1830x2.md"), 1);
        assert_eq!(number("courses.md"), 1);
    }

    #[test]
    fn items_are_grouped_by_week_the_most_recent_first_and_empty_weeks_are_absent() {
        let names: Vec<FileName> = [
            "2026-11-30-0900.md",
            "2026-12-10-1830.md",
            "2026-12-10-1830-2.md",
            "2026-12-10-1830-10.md",
            "2026-12-08-0800.md",
            "2026-12-08-0800-b.md",
        ]
        .iter()
        .map(|name| FileName::parse(name).unwrap())
        .collect();
        let added = [
            moment(2026, 11, 30, 9, 0),
            moment(2026, 12, 10, 18, 30),
            moment(2026, 12, 10, 18, 30),
            moment(2026, 12, 10, 18, 30),
            moment(2026, 12, 8, 8, 0),
            moment(2026, 12, 8, 8, 0),
        ];
        let items: Vec<(IsoWeek, Moment, &FileName)> = added
            .iter()
            .zip(&names)
            .map(|(at, name)| (IsoWeek::of(*at).unwrap(), *at, name))
            .collect();
        let weeks = by_week(items, |item| *item);
        let shown: Vec<(IsoWeek, Vec<&str>)> = weeks
            .iter()
            .map(|w| (w.week, w.items.iter().map(|i| i.2.as_str()).collect()))
            .collect();
        assert_eq!(
            shown,
            [
                (
                    week(2026, 50),
                    vec![
                        "2026-12-10-1830-10.md",
                        "2026-12-10-1830-2.md",
                        "2026-12-10-1830.md",
                        "2026-12-08-0800.md",
                        "2026-12-08-0800-b.md",
                    ]
                ),
                (week(2026, 49), vec!["2026-11-30-0900.md"]),
            ]
        );
        assert!(by_week(Vec::<(IsoWeek, Moment, &FileName)>::new(), |i| *i).is_empty());
    }
}
