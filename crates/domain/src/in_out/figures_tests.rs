use super::*;
use crate::in_out::Weight;

fn month(year: i32, number: u32) -> YearMonth {
    YearMonth::new(year, number).unwrap()
}

fn now() -> YearMonth {
    month(2026, 12)
}

fn entry(kind: InOrOutKind, size: Size, at: YearMonth) -> InOrOut {
    InOrOut {
        title: "T".to_owned(),
        kind,
        size,
        month: at,
        link: None,
        text: String::new(),
    }
}

/// L'exemple de la spécification (§ 7.4).
fn example() -> Vec<InOrOut> {
    let mut entries = vec![entry(InOrOutKind::In, Size::Small, month(2026, 10)); 4];
    entries.push(entry(InOrOutKind::Out, Size::Medium, month(2026, 10)));
    entries.push(entry(InOrOutKind::In, Size::Large, month(2026, 11)));
    entries
}

fn rolling(count: u32) -> InOutPeriod {
    InOutPeriod::Rolling(Rolling::new(count).unwrap())
}

#[test]
fn rolling_months_end_with_the_current_month() {
    let months: Vec<YearMonth> = rolling(3).months(now()).into_iter().map(|m| m.0).collect();
    assert_eq!(months, [month(2026, 10), month(2026, 11), month(2026, 12)]);
    let six = rolling(6).months(month(2026, 2));
    assert_eq!(six.len(), 6);
    assert_eq!(six[0].0, month(2025, 9));
    assert!(six.iter().all(|(_, future)| !future));
    assert_eq!(rolling(12).months(now()).len(), 12);
    assert_eq!(rolling(12).months(now())[0].0, month(2026, 1));
}

#[test]
fn only_3_6_and_12_rolling_months_exist() {
    assert_eq!(Rolling::new(3), Ok(Rolling::Three));
    assert_eq!(Rolling::new(6), Ok(Rolling::Six));
    assert_eq!(Rolling::new(12), Ok(Rolling::Twelve));
    assert_eq!(
        Rolling::new(4),
        Err(InOutError::UnknownPeriod("4".to_owned()))
    );
}

#[test]
fn a_calendar_year_runs_from_january_to_december_and_greys_the_months_to_come() {
    let months = InOutPeriod::year(2026).unwrap().months(month(2026, 10));
    assert_eq!(months.len(), 12);
    assert_eq!(months[0], (month(2026, 1), false));
    assert_eq!(months[9], (month(2026, 10), false));
    assert_eq!(months[10], (month(2026, 11), true));
    let past = InOutPeriod::year(2025).unwrap().months(now());
    assert!(past.iter().all(|(_, future)| !future));
    assert_eq!(
        InOutPeriod::year(99),
        Err(InOutError::UnknownPeriod("99".to_owned()))
    );
}

#[test]
fn the_example_of_the_specification_gives_the_figures_of_the_period() {
    let figures = InOutFigures::of(&example(), Weights::default(), rolling(3), now());
    assert_eq!(figures.total.points_in, 14);
    assert_eq!(figures.total.points_out, 3);
    assert_eq!(
        figures.total.shares(),
        Some(Shares {
            in_percent: 82,
            out_percent: 18
        })
    );
    assert_eq!(figures.total.count_in, [4, 0, 1]);
    assert_eq!(figures.total.count_out, [0, 1, 0]);
}

#[test]
fn the_example_of_the_specification_gives_the_figures_of_each_month() {
    let figures = InOutFigures::of(&example(), Weights::default(), rolling(3), now());
    let october = figures.months[0].tally.unwrap();
    assert_eq!((october.points_in, october.points_out), (4, 3));
    assert_eq!(
        october.shares(),
        Some(Shares {
            in_percent: 57,
            out_percent: 43
        })
    );
    let november = figures.months[1].tally.unwrap();
    assert_eq!((november.points_in, november.points_out), (10, 0));
    assert_eq!(
        november.shares(),
        Some(Shares {
            in_percent: 100,
            out_percent: 0
        })
    );
    assert_eq!(figures.months[2].tally, None);
    assert!(figures.contains(month(2026, 11)));
    assert!(!figures.contains(month(2026, 9)));
}

#[test]
fn a_period_without_any_in_nor_out_has_no_share() {
    let figures = InOutFigures::of(&[], Weights::default(), rolling(3), now());
    assert_eq!(figures.total, Tally::default());
    assert_eq!(figures.total.shares(), None);
    assert!(figures.months.iter().all(|m| m.tally.is_none()));
}

#[test]
fn entries_outside_the_period_do_not_count() {
    let figures = InOutFigures::of(
        &example(),
        Weights::default(),
        InOutPeriod::year(2025).unwrap(),
        now(),
    );
    assert_eq!(figures.total.count(), 0);
}

#[test]
fn changing_a_weight_recomputes_the_past() {
    let weights = Weights {
        small: Weight::new(2).unwrap(),
        ..Weights::default()
    };
    let figures = InOutFigures::of(&example(), weights, rolling(3), now());
    assert_eq!(figures.total.points_in, 18);
}

#[test]
fn a_half_percent_rounds_up_and_the_two_shares_make_100() {
    let tally = |points_in, points_out| Tally {
        points_in,
        points_out,
        count_in: [1, 0, 0],
        ..Tally::default()
    };
    let share = |a, b| tally(a, b).shares().unwrap();
    assert_eq!(share(1, 1).in_percent, 50);
    assert_eq!(share(1, 7).in_percent, 13);
    assert_eq!(share(1, 7).out_percent, 87);
    assert_eq!(share(2, 1).in_percent, 67);
    assert_eq!(share(1, 2).in_percent, 33);
    assert_eq!(share(0, 5).in_percent, 0);
    assert_eq!(share(0, 5).out_percent, 100);
    assert_eq!(
        Tally {
            count_in: [1, 0, 0],
            ..Tally::default()
        }
        .shares(),
        None
    );
}

#[test]
fn the_years_are_the_current_one_and_those_with_an_entry_most_recent_first() {
    assert_eq!(years(&[], now()), [2026]);
    let entries = [
        entry(InOrOutKind::In, Size::Small, month(2019, 3)),
        entry(InOrOutKind::Out, Size::Small, month(2025, 1)),
        entry(InOrOutKind::Out, Size::Small, month(2025, 2)),
        entry(InOrOutKind::Out, Size::Small, month(2026, 2)),
    ];
    assert_eq!(years(&entries, now()), [2026, 2025, 2019]);
}
