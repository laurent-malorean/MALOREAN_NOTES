use super::*;

fn moment() -> Moment {
    Moment::new(2026, 12, 10, 18, 30).unwrap()
}

fn head(rest: &str) -> String {
    format!("---\ntype: inbox\n{rest}---\n")
}

#[test]
fn the_four_kinds_have_their_names() {
    let names: Vec<&str> = InboxKind::ALL.iter().map(|kind| kind.name()).collect();
    assert_eq!(names, ["texte", "adresse-web", "image", "pdf"]);
    for kind in InboxKind::ALL {
        assert_eq!(InboxKind::from_name(kind.name()), Some(kind));
    }
    assert_eq!(InboxKind::from_name("Texte"), None);
    assert_eq!(TYPE, "inbox");
}

#[test]
fn a_note_without_the_inbox_type_is_not_an_item() {
    assert_eq!(InboxItem::read("# Note\n"), None);
    assert_eq!(InboxItem::read("---\ntype: in\n---\n"), None);
    assert_eq!(InboxItem::read("---\ntype: Inbox\n---\n"), None);
}

#[test]
fn a_text_is_read_with_its_moment_and_its_text() {
    let content = format!(
        "{}\n\nRappeler Paul\n\n- relire\n  \n",
        head("sorte: texte\najout: 2026-12-10 18h30\n")
    );
    let item = InboxItem::read(&content).unwrap().unwrap();
    assert_eq!(item.added, moment());
    assert_eq!(item.week, IsoWeek::of(moment()).unwrap());
    assert_eq!(
        item.content,
        InboxContent::Text("Rappeler Paul\n\n- relire".to_owned())
    );
    assert_eq!(item.kind(), InboxKind::Text);
}

#[test]
fn a_web_address_is_read_with_what_was_read_of_its_page() {
    let content = head(
        "sorte: adresse-web\najout: 2026-12-10 18h30\nadresse: https://a.org/x\ntitre: 'Le titre'\n\
         resume: Début\nsite: A\nimage: apercu.png\n",
    );
    let item = InboxItem::read(&content).unwrap().unwrap();
    assert_eq!(item.kind(), InboxKind::WebAddress);
    assert_eq!(
        item.content,
        InboxContent::WebAddress {
            address: WebAddress::in_link("https://a.org/x").unwrap(),
            page: WebPage {
                title: Some("Le titre".to_owned()),
                summary: Some("Début".to_owned()),
                site: Some("A".to_owned()),
                image: AttachmentName::existing("apercu.png"),
            },
        }
    );
    let bare =
        head("sorte: adresse-web\najout: 2026-12-10 18h30\nadresse: http://a.org\nimage: a.pdf\n");
    let InboxContent::WebAddress { page, .. } = InboxItem::read(&bare).unwrap().unwrap().content
    else {
        panic!("une adresse web");
    };
    assert_eq!(page, WebPage::default());
}

#[test]
fn an_image_and_a_pdf_are_read_with_their_file() {
    let image = head("sorte: image\najout: 2026-12-10 18h30\nfichier: capture.png\n");
    let item = InboxItem::read(&image).unwrap().unwrap();
    assert_eq!(item.kind(), InboxKind::Image);
    assert_eq!(
        item.content,
        InboxContent::File(AttachmentName::existing("capture.png").unwrap())
    );
    let pdf = head("sorte: pdf\najout: 2026-12-10 18h30\nfichier: facture.pdf\n");
    assert_eq!(
        InboxItem::read(&pdf).unwrap().unwrap().kind(),
        InboxKind::Pdf
    );
}

#[test]
fn an_unreadable_item_says_why() {
    let cases = [
        ("ajout: 2026-12-10 18h30\n", InboxUnreadable::Kind),
        (
            "sorte: video\najout: 2026-12-10 18h30\n",
            InboxUnreadable::Kind,
        ),
        ("sorte: texte\n", InboxUnreadable::Added),
        ("sorte: texte\najout: 2026-12-10\n", InboxUnreadable::Added),
        (
            "sorte: texte\najout: 2026-02-31 18h30\n",
            InboxUnreadable::Added,
        ),
        (
            "sorte: adresse-web\najout: 2026-12-10 18h30\n",
            InboxUnreadable::Address,
        ),
        (
            "sorte: adresse-web\najout: 2026-12-10 18h30\nadresse: mailto:a@b.c\n",
            InboxUnreadable::Address,
        ),
        (
            "sorte: image\najout: 2026-12-10 18h30\n",
            InboxUnreadable::File,
        ),
        (
            "sorte: image\najout: 2026-12-10 18h30\nfichier: a.zip\n",
            InboxUnreadable::File,
        ),
        (
            "sorte: image\najout: 2026-12-10 18h30\nfichier: a.pdf\n",
            InboxUnreadable::File,
        ),
        (
            "sorte: pdf\najout: 2026-12-10 18h30\nfichier: a.png\n",
            InboxUnreadable::File,
        ),
    ];
    for (rest, expected) in cases {
        assert_eq!(
            InboxItem::read(&head(rest)).unwrap().unwrap_err(),
            expected,
            "{rest}"
        );
    }
}

#[test]
fn each_unreadable_reason_has_its_key_and_its_sentence() {
    let all = [
        InboxUnreadable::Kind,
        InboxUnreadable::Added,
        InboxUnreadable::Address,
        InboxUnreadable::File,
    ];
    let keys: Vec<&str> = all.iter().map(|reason| reason.key()).collect();
    assert_eq!(keys, ["kind", "added", "address", "file"]);
    let said: Vec<String> = all.iter().map(ToString::to_string).collect();
    assert_eq!(
        said,
        [
            "La sorte est absente ou inconnue.",
            "Le moment d'ajout est absent ou faux.",
            "L'adresse est absente ou n'est pas une adresse web.",
            "Le fichier est absent ou n'est pas de sa sorte.",
        ]
    );
}

#[test]
fn the_preview_of_a_text_is_its_first_three_lines_that_are_not_empty() {
    let item = |text: &str| InboxItem::new(moment(), InboxContent::Text(text.to_owned())).unwrap();
    assert_eq!(
        item("un  \n\n  \ndeux\ntrois\nquatre").preview(),
        ["un", "deux", "trois"]
    );
    assert_eq!(item("seul").preview(), ["seul"]);
    assert_eq!(PREVIEW_LINES, 3);
    let file = InboxItem::new(
        moment(),
        InboxContent::File(AttachmentName::existing("a.png").unwrap()),
    )
    .unwrap();
    assert!(file.preview().is_empty());
}

#[test]
fn a_clean_text_has_no_empty_lines_before_nor_spaces_after() {
    assert_eq!(clean_text("\n  \n  code\nfin  \n\n"), "  code\nfin");
    assert_eq!(clean_text("  \n \n"), "");
    assert_eq!(clean_text("a"), "a");
}

#[test]
fn only_a_lone_http_or_https_address_is_a_web_address() {
    let address = |text: &str| web_address_only(text).map(|a| a.as_str().to_owned());
    assert_eq!(
        address("  https://a.org/x?y=1 \n").as_deref(),
        Some("https://a.org/x?y=1")
    );
    assert_eq!(address("HTTP://A.ORG").as_deref(), Some("HTTP://A.ORG"));
    assert_eq!(address("voir https://a.org"), None);
    assert_eq!(address("https://a.org et b"), None);
    assert_eq!(address("mailto:a@b.c"), None);
    assert_eq!(address("https://"), None);
    assert_eq!(address("ftp://a.org"), None);
}

#[test]
fn an_impossible_day_makes_no_item() {
    let impossible = Moment::new(2026, 2, 31, 9, 0).unwrap();
    assert!(InboxItem::new(impossible, InboxContent::Text("a".to_owned())).is_err());
}
