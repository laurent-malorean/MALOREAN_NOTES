use super::*;

fn now() -> YearMonth {
    YearMonth::new(2026, 12).unwrap()
}

fn read(content: &str) -> Option<Result<InOrOut, InOrOutUnreadable>> {
    InOrOut::read(content, now())
}

const LARGE_IN: &str = "---\ntype: in\ntaille: large\nmois: 11\nannee: 2026\nlien: \"[[Clean Architecture]]\"\n---\n# Lire Clean Architecture\n\nNotes libres.\n";

#[test]
fn an_in_is_read_with_all_it_carries() {
    let entry = read(LARGE_IN).unwrap().unwrap();
    assert_eq!(entry.title, "Lire Clean Architecture");
    assert_eq!(entry.kind, InOrOutKind::In);
    assert_eq!(entry.size, Size::Large);
    assert_eq!(entry.month, YearMonth::new(2026, 11).unwrap());
    assert_eq!(entry.link.as_deref(), Some("Clean Architecture"));
    assert_eq!(entry.text, "Notes libres.");
}

#[test]
fn an_out_is_read_without_link_nor_text() {
    let entry = read("---\ntype: out\ntaille: small\nmois: 3\nannee: 2019\n---\n# Écrire\n")
        .unwrap()
        .unwrap();
    assert_eq!(entry.kind, InOrOutKind::Out);
    assert_eq!(entry.size, Size::Small);
    assert_eq!(entry.link, None);
    assert_eq!(entry.text, "");
}

#[test]
fn a_note_of_another_type_is_neither_an_in_nor_an_out() {
    assert_eq!(read("# Une note\n"), None);
    assert_eq!(read("---\ntype: IN\n---\n# Lire\n"), None);
    assert_eq!(read("---\ntype: crm\n---\n# Lire\n"), None);
}

#[test]
fn a_missing_title_size_or_month_makes_it_unreadable_with_its_reason() {
    let cases = [
        (
            "taille: large\nmois: 1\nannee: 2026",
            "",
            InOrOutUnreadable::NoTitle,
        ),
        ("mois: 1\nannee: 2026", "# T", InOrOutUnreadable::Size),
        (
            "taille: LARGE\nmois: 1\nannee: 2026",
            "# T",
            InOrOutUnreadable::Size,
        ),
        (
            "taille: huge\nmois: 1\nannee: 2026",
            "# T",
            InOrOutUnreadable::Size,
        ),
        (
            "taille: small\nannee: 2026",
            "# T",
            InOrOutUnreadable::Month,
        ),
        (
            "taille: small\nmois: 0\nannee: 2026",
            "# T",
            InOrOutUnreadable::Month,
        ),
        (
            "taille: small\nmois: 13\nannee: 2026",
            "# T",
            InOrOutUnreadable::Month,
        ),
        (
            "taille: small\nmois: -1\nannee: 2026",
            "# T",
            InOrOutUnreadable::Month,
        ),
        (
            "taille: small\nmois: +3\nannee: 2026",
            "# T",
            InOrOutUnreadable::Month,
        ),
        (
            "taille: small\nmois: \nannee: 2026",
            "# T",
            InOrOutUnreadable::Month,
        ),
    ];
    assert_each_unreadable(&cases);
}

#[test]
fn a_missing_invalid_or_future_year_makes_it_unreadable() {
    let cases = [
        ("taille: small\nmois: 1", "# T", InOrOutUnreadable::Year),
        (
            "taille: small\nmois: 1\nannee: 26",
            "# T",
            InOrOutUnreadable::Year,
        ),
        (
            "taille: small\nmois: 1\nannee: 20266",
            "# T",
            InOrOutUnreadable::Year,
        ),
        (
            "taille: small\nmois: 1\nannee: deux",
            "# T",
            InOrOutUnreadable::Year,
        ),
        (
            "taille: small\nmois: 1\nannee: 2027",
            "# T",
            InOrOutUnreadable::Future,
        ),
    ];
    assert_each_unreadable(&cases);
}

/// Chaque cas (clés de l'en-tête, titre, raison) donne un IN illisible pour sa raison.
fn assert_each_unreadable(cases: &[(&str, &str, InOrOutUnreadable)]) {
    for (keys, title, reason) in cases {
        let content = format!("---\ntype: in\n{keys}\n---\n{title}\n");
        assert_eq!(read(&content), Some(Err(*reason)), "{content}");
    }
}

#[test]
fn the_current_month_is_allowed_and_the_next_one_is_future() {
    let current = "---\ntype: out\ntaille: small\nmois: 12\nannee: 2026\n---\n# T\n";
    assert!(read(current).unwrap().is_ok());
    let next = YearMonth::new(2026, 11).unwrap();
    assert_eq!(
        InOrOut::read(current, next),
        Some(Err(InOrOutUnreadable::Future))
    );
}

#[test]
fn leading_zeros_are_allowed_in_the_month() {
    let entry = read("---\ntype: in\ntaille: medium\nmois: 03\nannee: 2026\n---\n# T\n")
        .unwrap()
        .unwrap();
    assert_eq!(entry.month.month(), 3);
}

#[test]
fn a_link_without_brackets_is_taken_as_is_and_an_empty_one_is_none() {
    let with = |link: &str| {
        let content =
            format!("---\ntype: in\ntaille: small\nmois: 1\nannee: 2026\nlien: {link}\n---\n# T\n");
        read(&content).unwrap().unwrap().link
    };
    assert_eq!(with("Article").as_deref(), Some("Article"));
    assert_eq!(with("'[[ ]]'"), None);
}

#[test]
fn kinds_and_sizes_have_their_written_names() {
    assert_eq!(InOrOutKind::In.name(), "in");
    assert_eq!(InOrOutKind::Out.name(), "out");
    assert_eq!(InOrOutKind::from_name("out"), Some(InOrOutKind::Out));
    assert_eq!(InOrOutKind::from_name("Out"), None);
    let names: Vec<&str> = Size::ALL.iter().map(|size| size.name()).collect();
    assert_eq!(names, ["small", "medium", "large"]);
    let indexes: Vec<usize> = Size::ALL.iter().map(|size| size.index()).collect();
    assert_eq!(indexes, [0, 1, 2]);
    assert_eq!(Size::from_name("medium"), Some(Size::Medium));
    assert_eq!(Size::from_name("Medium"), None);
}

#[test]
fn each_reason_has_its_key_and_its_french_text() {
    let said: Vec<(&str, String)> = [
        InOrOutUnreadable::NoTitle,
        InOrOutUnreadable::Size,
        InOrOutUnreadable::Month,
        InOrOutUnreadable::Year,
        InOrOutUnreadable::Future,
    ]
    .iter()
    .map(|reason| (reason.key(), reason.to_string()))
    .collect();
    assert_eq!(
        said,
        [
            ("title", "Ce fichier n'a pas de titre.".to_owned()),
            ("size", "La taille est absente ou invalide.".to_owned()),
            ("month", "Le mois est absent ou invalide.".to_owned()),
            ("year", "L'année est absente ou invalide.".to_owned()),
            ("future", "Le mois est dans le futur.".to_owned()),
        ]
    );
}
