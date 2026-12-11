use domain::agenda_12::TitleError;
use domain::in_out::{Rolling, Weight};

use super::*;
use crate::testing::{FixedClock, InMemoryNoteStore};

/// L'horloge des tests est arrêtée le 16 novembre 2026 : le mois courant est novembre 2026.
fn clock() -> FixedClock {
    FixedClock::default()
}

fn on() -> InOutSettings {
    InOutSettings {
        active: true,
        ..InOutSettings::default()
    }
}

fn month(year: i32, number: u32) -> YearMonth {
    YearMonth::new(year, number).unwrap()
}

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn draft(title: &str, kind: InOrOutKind, size: Size, at: YearMonth) -> InOrOutDraft {
    InOrOutDraft {
        title: title.to_owned(),
        kind,
        size,
        month: at,
        link: None,
        text: String::new(),
    }
}

fn three_months() -> Option<InOutPeriod> {
    Some(InOutPeriod::Rolling(Rolling::Three))
}

fn content(store: &InMemoryNoteStore, at: &str) -> String {
    store.read(&path(at)).unwrap().content
}

#[test]
fn an_in_is_added_in_the_in_out_folder_under_the_name_of_its_title() {
    let store = InMemoryNoteStore::default();
    let mut lire = draft(
        "Lire Clean Architecture",
        InOrOutKind::In,
        Size::Large,
        month(2026, 11),
    );
    lire.link = Some(" Clean Architecture ".to_owned());
    lire.text = " Notes. ".to_owned();
    let added = AddInOrOut::new(&store, &clock())
        .execute(on(), &lire)
        .unwrap();
    assert_eq!(added, path("in-out/lire-clean-architecture.md"));
    assert_eq!(
        content(&store, "in-out/lire-clean-architecture.md"),
        "---\ntype: in\ntaille: large\nmois: 11\nannee: 2026\nlien: '[[Clean Architecture]]'\n---\n# Lire Clean Architecture\n\nNotes.\n"
    );
}

#[test]
fn a_title_already_taken_keeps_its_title_and_its_name_gets_a_suffix() {
    let store = InMemoryNoteStore::default();
    let clock = clock();
    let add = AddInOrOut::new(&store, &clock);
    let lire = draft("Lire", InOrOutKind::In, Size::Small, month(2026, 1));
    add.execute(on(), &lire).unwrap();
    let second = add.execute(on(), &lire).unwrap();
    assert_eq!(second, path("in-out/lire-2.md"));
    assert!(content(&store, "in-out/lire-2.md").contains("# Lire\n"));
}

#[test]
fn nothing_is_added_while_the_in_out_is_inactive() {
    let store = InMemoryNoteStore::default();
    let lire = draft("Lire", InOrOutKind::In, Size::Small, month(2026, 1));
    let refused = AddInOrOut::new(&store, &clock()).execute(InOutSettings::default(), &lire);
    assert!(matches!(
        refused,
        Err(AppError::InOut(InOutError::Inactive))
    ));
    assert!(store.list(&in_out_folder()).is_err());
}

#[test]
fn the_current_month_is_allowed_and_a_future_one_refused() {
    let store = InMemoryNoteStore::default();
    let clock = clock();
    let add = AddInOrOut::new(&store, &clock);
    let current = draft("Maintenant", InOrOutKind::Out, Size::Small, month(2026, 11));
    assert!(add.execute(on(), &current).is_ok());
    let future = draft("Plus tard", InOrOutKind::Out, Size::Small, month(2026, 12));
    assert!(matches!(
        add.execute(on(), &future),
        Err(AppError::InOut(InOutError::FutureMonth))
    ));
    let old = draft(
        "Il y a longtemps",
        InOrOutKind::In,
        Size::Large,
        month(2019, 3),
    );
    assert!(add.execute(on(), &old).is_ok());
}

#[test]
fn a_month_before_1900_is_refused_when_adding() {
    let store = InMemoryNoteStore::default();
    let clock = clock();
    let add = AddInOrOut::new(&store, &clock);
    let oldest = draft(
        "Le plus ancien",
        InOrOutKind::In,
        Size::Large,
        month(1900, 1),
    );
    assert!(add.execute(on(), &oldest).is_ok());
    let older = draft("Trop ancien", InOrOutKind::In, Size::Large, month(1899, 12));
    assert!(matches!(
        add.execute(on(), &older),
        Err(AppError::InOut(InOutError::TooOldMonth))
    ));
}

#[test]
fn a_change_keeps_an_older_year_already_carried_but_refuses_one_before_it() {
    let store = InMemoryNoteStore::with_notes(&[
        (
            "in-out/vieux.md",
            "---\ntype: in\ntaille: large\nmois: 5\nannee: 1850\n---\n# Vieux livre\n",
        ),
        (
            "in-out/recent.md",
            "---\ntype: in\ntaille: large\nmois: 5\nannee: 2020\n---\n# Récent\n",
        ),
    ]);
    let clock = clock();
    let change = ChangeInOrOut::new(&store, &clock);
    let old = path("in-out/vieux.md");
    for year in [1850, 1899] {
        let kept = draft("Vieux livre", InOrOutKind::In, Size::Large, month(year, 5));
        assert!(change.execute(on(), &old, &kept).is_ok(), "{year}");
    }
    let before = draft("Vieux livre", InOrOutKind::In, Size::Large, month(1849, 5));
    assert!(matches!(
        change.execute(on(), &old, &before),
        Err(AppError::InOut(InOutError::TooOldMonth))
    ));
    let recent = path("in-out/recent.md");
    let too_old = draft("Récent", InOrOutKind::In, Size::Large, month(1899, 12));
    assert!(matches!(
        change.execute(on(), &recent, &too_old),
        Err(AppError::InOut(InOutError::TooOldMonth))
    ));
    let oldest = draft("Récent", InOrOutKind::In, Size::Large, month(1900, 1));
    assert!(change.execute(on(), &recent, &oldest).is_ok());
}

#[test]
fn an_empty_title_is_refused() {
    let store = InMemoryNoteStore::default();
    let empty = draft("  ", InOrOutKind::In, Size::Small, month(2026, 1));
    assert!(matches!(
        AddInOrOut::new(&store, &clock()).execute(on(), &empty),
        Err(AppError::EventTitle(TitleError::Empty))
    ));
}

fn example_store() -> InMemoryNoteStore {
    InMemoryNoteStore::with_notes(&[
        (
            "in-out/a.md",
            "---\ntype: in\ntaille: small\nmois: 9\nannee: 2026\n---\n# A\n",
        ),
        (
            "in-out/b.md",
            "---\ntype: out\ntaille: medium\nmois: 9\nannee: 2026\n---\n# B\n",
        ),
        (
            "in-out/c.md",
            "---\ntype: in\ntaille: large\nmois: 10\nannee: 2026\n---\n# C\n",
        ),
        (
            "in-out/vieux.md",
            "---\ntype: out\ntaille: large\nmois: 4\nannee: 2019\n---\n# Vieux\n",
        ),
        (
            "in-out/sans-taille.md",
            "---\ntype: in\nmois: 9\nannee: 2026\n---\n# S\n",
        ),
        (
            "in-out/futur.md",
            "---\ntype: in\ntaille: small\nmois: 3\nannee: 2027\n---\n# F\n",
        ),
        ("in-out/note.md", "# Une note ordinaire\n"),
        (
            "in-out/plus/profond.md",
            "---\ntype: in\ntaille: small\nmois: 9\nannee: 2026\n---\n# P\n",
        ),
        (
            "ailleurs.md",
            "---\ntype: in\ntaille: small\nmois: 9\nannee: 2026\n---\n# Ailleurs\n",
        ),
    ])
}

#[test]
fn the_in_out_of_a_period_gives_its_figures_entries_unreadable_files_and_years() {
    let store = example_store();
    let view = ReadInOut::new(&store, &clock())
        .execute(on(), three_months())
        .unwrap();
    assert_eq!(view.now, month(2026, 11));
    assert_eq!(view.figures.total.points_in, 11);
    assert_eq!(view.figures.total.points_out, 3);
    let paths: Vec<String> = view
        .entries
        .iter()
        .map(|read| read.path.to_path())
        .collect();
    assert_eq!(paths, ["in-out/c.md", "in-out/a.md", "in-out/b.md"]);
    assert_eq!(
        view.unreadable,
        [
            (path("in-out/futur.md"), InOrOutUnreadable::Future),
            (path("in-out/sans-taille.md"), InOrOutUnreadable::Size),
        ]
    );
    assert_eq!(view.years, [2026, 2019]);
    assert_eq!(view.weights, Weights::default());
}

#[test]
fn without_a_period_the_current_calendar_year_is_read() {
    let store = example_store();
    let view = ReadInOut::new(&store, &clock())
        .execute(on(), None)
        .unwrap();
    assert_eq!(view.figures.period, InOutPeriod::Year(2026));
    assert_eq!(view.figures.months.len(), 12);
}

#[test]
fn the_weights_apply_when_reading() {
    let store = example_store();
    let settings = InOutSettings {
        active: true,
        weights: Weights {
            large: Weight::new(50).unwrap(),
            ..Weights::default()
        },
    };
    let view = ReadInOut::new(&store, &clock())
        .execute(settings, Some(InOutPeriod::Year(2019)))
        .unwrap();
    assert_eq!(view.figures.total.points_out, 50);
    assert_eq!(view.entries.len(), 1);
}

#[test]
fn an_in_out_without_folder_is_empty_and_an_inactive_one_is_refused() {
    let store = InMemoryNoteStore::default();
    let clock = clock();
    let read = ReadInOut::new(&store, &clock);
    let view = read.execute(on(), three_months()).unwrap();
    assert!(view.entries.is_empty() && view.unreadable.is_empty());
    assert_eq!(view.years, [2026]);
    assert!(matches!(
        read.execute(InOutSettings::default(), three_months()),
        Err(AppError::InOut(InOutError::Inactive))
    ));
}

#[test]
fn a_change_rewrites_only_what_differs() {
    let store = example_store();
    let mut changed = draft("C encore", InOrOutKind::Out, Size::Medium, month(2026, 10));
    changed.text = "Texte.".to_owned();
    ChangeInOrOut::new(&store, &clock())
        .execute(on(), &path("in-out/c.md"), &changed)
        .unwrap();
    assert_eq!(
        content(&store, "in-out/c.md"),
        "---\ntype: out\ntaille: medium\nmois: 10\nannee: 2026\n---\n# C encore\n\nTexte.\n"
    );
}

#[test]
fn a_change_refuses_a_future_month_an_inactive_in_out_and_what_is_not_an_in_or_out() {
    let store = example_store();
    let clock = clock();
    let change = ChangeInOrOut::new(&store, &clock);
    let future = draft("C", InOrOutKind::In, Size::Large, month(2027, 1));
    assert!(matches!(
        change.execute(on(), &path("in-out/c.md"), &future),
        Err(AppError::InOut(InOutError::FutureMonth))
    ));
    let fine = draft("C", InOrOutKind::In, Size::Large, month(2026, 10));
    assert!(matches!(
        change.execute(InOutSettings::default(), &path("in-out/c.md"), &fine),
        Err(AppError::InOut(InOutError::Inactive))
    ));
    for elsewhere in ["in-out/note.md", "ailleurs.md", "in-out/plus/profond.md"] {
        assert!(
            matches!(
                change.execute(on(), &path(elsewhere), &fine),
                Err(AppError::InOut(InOutError::NotAnInOrOut))
            ),
            "{elsewhere}"
        );
    }
    assert!(matches!(
        change.execute(on(), &path("in-out/absent.md"), &fine),
        Err(AppError::InOut(InOutError::Gone))
    ));
}

#[test]
fn an_unchanged_entry_is_not_rewritten() {
    let store = example_store();
    let same = draft("C", InOrOutKind::In, Size::Large, month(2026, 10));
    let before = content(&store, "in-out/c.md");
    ChangeInOrOut::new(&store, &clock())
        .execute(on(), &path("in-out/c.md"), &same)
        .unwrap();
    assert_eq!(content(&store, "in-out/c.md"), before);
}

#[test]
fn a_deleted_in_goes_to_the_trash_and_can_be_restored() {
    let store = example_store();
    let trashed = DeleteInOrOut::new(&store)
        .execute(on(), &path("in-out/c.md"))
        .unwrap();
    assert!(store.read(&path("in-out/c.md")).is_err());
    let restored = Trash::new(&store).restore_note(&trashed).unwrap();
    assert_eq!(restored, path("in-out/c.md"));
    assert!(matches!(
        DeleteInOrOut::new(&store).execute(on(), &path("in-out/note.md")),
        Err(AppError::InOut(InOutError::NotAnInOrOut))
    ));
    assert!(matches!(
        DeleteInOrOut::new(&store).execute(InOutSettings::default(), &path("in-out/c.md")),
        Err(AppError::InOut(InOutError::Inactive))
    ));
}
