use domain::Moment;
use domain::inbox::{InboxKind, IsoWeek};

use super::*;
use crate::testing::{FixedClock, InMemoryNoteStore};

/// L'horloge des tests est arrêtée le jeudi 10 décembre 2026 à 18h30 (semaine 50).
fn clock() -> FixedClock {
    FixedClock::at(Moment::new(2026, 12, 10, 18, 30).unwrap())
}

fn on() -> InboxSettings {
    InboxSettings { active: true }
}

fn path(text: &str) -> NotePath {
    NotePath::parse(text).unwrap()
}

fn content(store: &InMemoryNoteStore, at: &str) -> String {
    store.read(&path(at)).unwrap().content
}

fn added(store: &InMemoryNoteStore, addition: InboxAddition<'_>) -> Result<NotePath, AppError> {
    AddToInbox::new(store, &clock()).execute(on(), addition)
}

const TEXT_ITEM: &str = "---\ntype: inbox\nsorte: texte\najout: 2026-12-08 09h00\n---\nAvant\n";
const IMAGE_ITEM: &str =
    "---\ntype: inbox\nsorte: image\najout: 2026-12-08 09h00\nfichier: capture.png\n---\n";
const WEB_ITEM: &str = "---\ntype: inbox\nsorte: adresse-web\najout: 2026-12-08 09h00\n\
                        adresse: https://a.org\ntitre: Le titre\n---\n<https://a.org>\n";

fn with_image() -> InMemoryNoteStore {
    let store = InMemoryNoteStore::with_notes(&[
        ("inbox/2026-12-08-0900.md", IMAGE_ITEM),
        ("voyage.md", "# Voyage\n"),
    ]);
    store
        .write_attachment(
            &path("inbox/2026-12-08-0900.md"),
            &AttachmentName::existing("capture.png").unwrap(),
            b"png",
        )
        .unwrap();
    store
}

#[test]
fn everything_is_refused_while_the_inbox_is_off() {
    let store = InMemoryNoteStore::with_notes(&[("inbox/a.md", TEXT_ITEM), ("n.md", "# N")]);
    let off = InboxSettings::default();
    let item = path("inbox/a.md");
    let inactive = |result: Result<(), AppError>| {
        assert!(matches!(result, Err(AppError::Inbox(InboxError::Inactive))));
    };
    inactive(
        AddToInbox::new(&store, &clock())
            .execute(off, InboxAddition::Written("a"))
            .map(drop),
    );
    inactive(ReadInbox::new(&store, &clock()).execute(off).map(drop));
    inactive(ReadInbox::new(&store, &clock()).count(off).map(drop));
    inactive(ReadInboxItem::new(&store).execute(off, &item).map(drop));
    inactive(ChangeInboxText::new(&store).execute(off, &item, "b"));
    inactive(DeleteInboxItem::new(&store).execute(off, &item).map(drop));
    inactive(
        PasteInboxItem::new(&store, &clock())
            .execute(off, &item, &path("n.md"))
            .map(drop),
    );
    assert_eq!(content(&store, "inbox/a.md"), TEXT_ITEM);
}

#[test]
fn a_written_text_is_a_text_item_named_after_its_moment_in_the_inbox_folder() {
    let store = InMemoryNoteStore::default();
    let note = added(&store, InboxAddition::Written("\nhttps://a.org\n")).unwrap();
    assert_eq!(note.to_path(), "inbox/2026-12-10-1830.md");
    assert_eq!(
        content(&store, "inbox/2026-12-10-1830.md"),
        "---\ntype: inbox\nsorte: texte\najout: 2026-12-10 18h30\n---\nhttps://a.org\n"
    );
    let second = added(&store, InboxAddition::Written("deux")).unwrap();
    assert_eq!(second.to_path(), "inbox/2026-12-10-1830-2.md");
}

#[test]
fn an_empty_text_is_refused_and_nothing_is_written() {
    let store = InMemoryNoteStore::default();
    for text in ["", "  \n\t\n"] {
        for addition in [InboxAddition::Written(text), InboxAddition::Pasted(text)] {
            assert!(matches!(
                added(&store, addition),
                Err(AppError::Inbox(InboxError::EmptyText))
            ));
        }
    }
    assert!(store.folders().unwrap().is_empty());
}

#[test]
fn a_pasted_lone_address_is_a_web_address_and_any_other_text_a_text() {
    let store = InMemoryNoteStore::default();
    let web = added(&store, InboxAddition::Pasted(" https://a.org/x \n")).unwrap();
    assert_eq!(
        content(&store, &web.to_path()),
        "---\ntype: inbox\nsorte: adresse-web\najout: 2026-12-10 18h30\nadresse: https://a.org/x\n---\n<https://a.org/x>\n"
    );
    let text = added(&store, InboxAddition::Pasted("voir https://a.org")).unwrap();
    assert!(content(&store, &text.to_path()).contains("sorte: texte"));
}

#[test]
fn an_image_or_a_pdf_is_copied_in_the_attachments_of_its_item() {
    let store = InMemoryNoteStore::default();
    let dropped = InboxAddition::File {
        source: AttachmentSource::Dropped {
            file_name: "/Users/moi/Mes photos/Vue #1.PNG",
        },
        bytes: b"png",
    };
    let note = added(&store, dropped).unwrap();
    let file = AttachmentName::existing("Vue -1.png").unwrap();
    assert_eq!(
        content(&store, &note.to_path()),
        "---\ntype: inbox\nsorte: image\najout: 2026-12-10 18h30\nfichier: Vue -1.png\n---\n\
         ![](2026-12-10-1830.assets/Vue%20-1.png)\n"
    );
    assert_eq!(store.read_attachment(&note, &file).unwrap(), b"png");
    let pasted = InboxAddition::File {
        source: AttachmentSource::Pasted {
            media_type: "application/pdf",
        },
        bytes: b"pdf",
    };
    let pdf = added(&store, pasted).unwrap();
    let read = ReadInboxItem::new(&store).execute(on(), &pdf).unwrap();
    assert_eq!(read.item.kind(), InboxKind::Pdf);
    assert_eq!(
        read.item.content,
        InboxContent::File(AttachmentName::existing("document-2026-12-10-1830.pdf").unwrap())
    );
}

#[test]
fn a_txt_or_md_file_becomes_a_text_and_any_other_file_is_refused_by_its_name() {
    let store = InMemoryNoteStore::default();
    let file = |file_name, bytes| InboxAddition::File {
        source: AttachmentSource::Dropped { file_name },
        bytes,
    };
    let note = added(&store, file("dossier/idées.MD", "# Idée\n".as_bytes())).unwrap();
    assert!(
        content(&store, &note.to_path())
            .ends_with("sorte: texte\najout: 2026-12-10 18h30\n---\n# Idée\n")
    );
    assert!(added(&store, file("liste.txt", b"lait")).is_ok());
    let refused = |result: Result<NotePath, AppError>| match result {
        Err(AppError::Inbox(InboxError::RefusedFile(name))) => name,
        other => panic!("refus attendu : {other:?}"),
    };
    assert_eq!(
        refused(added(&store, file("/a/b/archive.zip", b"z"))),
        "archive.zip"
    );
    assert_eq!(
        refused(added(&store, file("sans-extension", b"z"))),
        "sans-extension"
    );
    assert_eq!(
        refused(added(&store, file("binaire.txt", &[0xff, 0xfe]))),
        "binaire.txt"
    );
    assert!(matches!(
        added(&store, file("vide.md", b"  \n")),
        Err(AppError::Inbox(InboxError::EmptyText))
    ));
    let pasted = InboxAddition::File {
        source: AttachmentSource::Pasted {
            media_type: "video/mp4",
        },
        bytes: b"v",
    };
    assert_eq!(refused(added(&store, pasted)), "video/mp4");
}

#[test]
fn a_file_over_fifty_megabytes_is_refused_and_one_at_the_limit_is_kept() {
    let store = InMemoryNoteStore::default();
    let limit = vec![0_u8; 50 * 1024 * 1024];
    let file = |bytes| InboxAddition::File {
        source: AttachmentSource::Dropped { file_name: "a.png" },
        bytes,
    };
    assert!(added(&store, file(&limit)).is_ok());
    let over = vec![0_u8; 50 * 1024 * 1024 + 1];
    assert!(matches!(
        added(&store, file(&over)),
        Err(AppError::AttachmentTooLarge {
            limit_megabytes: 50
        })
    ));
}

#[test]
fn the_inbox_is_read_by_week_with_its_count_and_its_unreadable_items() {
    let store = InMemoryNoteStore::with_notes(&[
        ("inbox/2026-12-08-0900.md", TEXT_ITEM),
        (
            "inbox/2026-11-30-0800.md",
            "---\ntype: inbox\nsorte: texte\najout: 2026-11-30 08h00\n---\nVieux\n",
        ),
        ("inbox/casse.md", "---\ntype: inbox\nsorte: texte\n---\nx\n"),
        ("inbox/note.md", "# Une note\n"),
        ("inbox/plan.canvas", "{}"),
        ("inbox/plus/loin.md", TEXT_ITEM),
    ]);
    let now = added(&store, InboxAddition::Written("Neuf")).unwrap();
    let view = ReadInbox::new(&store, &clock()).execute(on()).unwrap();
    assert_eq!(view.count, 3);
    let weeks: Vec<(IsoWeek, Vec<String>)> = view
        .weeks
        .iter()
        .map(|week| {
            (
                week.week,
                week.items.iter().map(|read| read.path.to_path()).collect(),
            )
        })
        .collect();
    assert_eq!(
        weeks,
        [
            (
                IsoWeek {
                    year: 2026,
                    number: 50
                },
                vec![now.to_path(), "inbox/2026-12-08-0900.md".to_owned()]
            ),
            (
                IsoWeek {
                    year: 2026,
                    number: 49
                },
                vec!["inbox/2026-11-30-0800.md".to_owned()]
            ),
        ]
    );
    assert_eq!(
        view.unreadable,
        [(path("inbox/casse.md"), InboxUnreadable::Added)]
    );
    assert_eq!(
        view.current,
        IsoWeek {
            year: 2026,
            number: 50
        }
    );
    assert_eq!(ReadInbox::new(&store, &clock()).count(on()).unwrap(), 3);
}

#[test]
fn an_inbox_without_its_folder_is_empty() {
    let store = InMemoryNoteStore::default();
    let view = ReadInbox::new(&store, &clock()).execute(on()).unwrap();
    assert_eq!(view.count, 0);
    assert!(view.weeks.is_empty() && view.unreadable.is_empty());
    assert_eq!(ReadInbox::new(&store, &clock()).count(on()).unwrap(), 0);
}

#[test]
fn only_a_readable_item_of_the_inbox_folder_is_read() {
    let store = InMemoryNoteStore::with_notes(&[
        ("inbox/a.md", TEXT_ITEM),
        ("inbox/casse.md", "---\ntype: inbox\n---\n"),
        ("inbox/note.md", "# Note\n"),
        ("ailleurs/a.md", TEXT_ITEM),
    ]);
    let read = |at: &str| ReadInboxItem::new(&store).execute(on(), &path(at));
    assert_eq!(
        read("inbox/a.md").unwrap().item.content,
        InboxContent::Text("Avant".to_owned())
    );
    for at in [
        "inbox/casse.md",
        "inbox/note.md",
        "ailleurs/a.md",
        "inbox/a.canvas",
    ] {
        assert!(
            matches!(read(at), Err(AppError::Inbox(InboxError::NotAnItem))),
            "{at}"
        );
    }
    assert!(matches!(
        read("inbox/parti.md"),
        Err(AppError::Inbox(InboxError::Gone))
    ));
    let empty = InMemoryNoteStore::default();
    assert!(matches!(
        ReadInboxItem::new(&empty).execute(on(), &path("inbox/a.md")),
        Err(AppError::Inbox(InboxError::Gone))
    ));
}

#[test]
fn the_text_of_a_text_item_changes_and_its_header_stays() {
    let store = InMemoryNoteStore::with_notes(&[
        ("inbox/a.md", TEXT_ITEM),
        ("inbox/b.md", IMAGE_ITEM),
        ("inbox/c.md", "---\ntype: inbox\n---\n"),
    ]);
    let change = |at: &str, text: &str| ChangeInboxText::new(&store).execute(on(), &path(at), text);
    change("inbox/a.md", "Après").unwrap();
    assert_eq!(
        content(&store, "inbox/a.md"),
        "---\ntype: inbox\nsorte: texte\najout: 2026-12-08 09h00\n---\nAprès\n"
    );
    change("inbox/a.md", "").unwrap();
    assert_eq!(
        content(&store, "inbox/a.md"),
        "---\ntype: inbox\nsorte: texte\najout: 2026-12-08 09h00\n---\n"
    );
    let unchanged = store.read(&path("inbox/a.md")).unwrap().modified;
    change("inbox/a.md", "\n").unwrap();
    assert_eq!(store.read(&path("inbox/a.md")).unwrap().modified, unchanged);
    assert!(matches!(
        change("inbox/b.md", "x"),
        Err(AppError::Inbox(InboxError::NotAText))
    ));
    assert!(matches!(
        change("inbox/c.md", "x"),
        Err(AppError::Inbox(InboxError::NotAnItem))
    ));
    assert!(matches!(
        change("inbox/z.md", "x"),
        Err(AppError::Inbox(InboxError::Gone))
    ));
}

#[test]
fn a_deleted_item_goes_to_the_trash_with_its_file_even_unreadable() {
    let store = with_image();
    store
        .write(&path("inbox/casse.md"), "---\ntype: inbox\n---\n")
        .unwrap();
    let delete = |at: &str| DeleteInboxItem::new(&store).execute(on(), &path(at));
    let trashed = delete("inbox/2026-12-08-0900.md").unwrap();
    assert!(store.read(&path("inbox/2026-12-08-0900.md")).is_err());
    let trash = store.trash().unwrap();
    assert!(trash.notes.iter().any(|note| note.path == trashed));
    assert!(delete("inbox/casse.md").is_ok());
    assert!(matches!(
        delete("voyage.md"),
        Err(AppError::Inbox(InboxError::NotAnItem))
    ));
    assert!(matches!(
        delete("inbox/casse.md"),
        Err(AppError::Inbox(InboxError::Gone))
    ));
}

#[test]
fn a_pasted_text_or_address_gives_its_markdown_and_leaves_the_inbox() {
    let store = InMemoryNoteStore::with_notes(&[
        ("inbox/a.md", TEXT_ITEM),
        ("inbox/b.md", WEB_ITEM),
        ("voyage.md", "# Voyage\n"),
        (
            "cahier.md",
            "---\ntype: cahier-de-recherche\n---\n# Cahier\n",
        ),
    ]);
    let paste = |at: &str, into: &str| {
        PasteInboxItem::new(&store, &clock()).execute(on(), &path(at), &path(into))
    };
    assert_eq!(paste("inbox/a.md", "voyage.md").unwrap(), "Avant");
    assert_eq!(
        paste("inbox/b.md", "cahier.md").unwrap(),
        "[Le titre](https://a.org)"
    );
    assert_eq!(ReadInbox::new(&store, &clock()).count(on()).unwrap(), 0);
    assert_eq!(content(&store, "voyage.md"), "# Voyage\n");
}

#[test]
fn a_pasted_image_becomes_an_attachment_of_the_note_and_leaves_the_inbox() {
    let store = with_image();
    let pasted = PasteInboxItem::new(&store, &clock())
        .execute(on(), &path("inbox/2026-12-08-0900.md"), &path("voyage.md"))
        .unwrap();
    assert_eq!(pasted, "![](voyage.assets/capture.png)");
    assert_eq!(
        store
            .read_attachment(
                &path("voyage.md"),
                &AttachmentName::existing("capture.png").unwrap()
            )
            .unwrap(),
        b"png"
    );
    assert!(store.read(&path("inbox/2026-12-08-0900.md")).is_err());
}

#[test]
fn an_image_is_not_pasted_in_a_notebook_nor_anything_outside_a_note_and_stays() {
    let store = with_image();
    for (into, text) in [
        (
            "cahier.md",
            "---\ntype: cahier-de-recherche\n---\n# Cahier\n",
        ),
        ("carte.md", "---\ntype: carte-mentale\n---\n# Carte\n"),
        ("inbox/autre.md", TEXT_ITEM),
    ] {
        store.write(&path(into), text).unwrap();
        assert!(
            matches!(
                PasteInboxItem::new(&store, &clock()).execute(
                    on(),
                    &path("inbox/2026-12-08-0900.md"),
                    &path(into)
                ),
                Err(AppError::Inbox(InboxError::NotPastableHere))
            ),
            "{into}"
        );
    }
    assert!(matches!(
        PasteInboxItem::new(&store, &clock()).execute(
            on(),
            &path("inbox/2026-12-08-0900.md"),
            &path("absente.md")
        ),
        Err(AppError::NoteNotFound(_))
    ));
    assert_eq!(content(&store, "inbox/2026-12-08-0900.md"), IMAGE_ITEM);
}
