//! L'aperçu d'une adresse web (spécification `doc/specs/inbox.md` § 7, fiche 0186) : la page lue
//! une fois à l'ajout, son image copiée ; rien de lu pour une adresse locale ; un échec garde
//! l'adresse seule.

use domain::Moment;
use domain::inbox::InboxSettings;

use super::*;
use crate::testing::{FakeWebPages, FixedClock, InMemoryNoteStore};

fn clock() -> FixedClock {
    FixedClock::at(Moment::new(2026, 12, 10, 18, 30).unwrap())
}

const ON: InboxSettings = InboxSettings { active: true };
const PAGE: &str = r#"<head><meta property="og:title" content="Le titre">
    <meta property="og:description" content="Le résumé"><meta property="og:site_name" content="Exemple">
    <meta property="og:image" content="/a.png"></head>"#;

fn pasted(store: &InMemoryNoteStore, web: &FakeWebPages, text: &str) -> String {
    let note = AddToInbox::new(store, &clock())
        .reading(web)
        .execute(ON, InboxAddition::Pasted(text))
        .unwrap();
    store.read(&note).unwrap().content
}

#[test]
fn a_pasted_address_is_read_once_with_its_title_summary_site_and_image() {
    let store = InMemoryNoteStore::default();
    let web = FakeWebPages::default()
        .with_page("https://exemple.org/article", PAGE)
        .with_image("https://exemple.org/a.png", "image/png", b"png");
    let content = pasted(&store, &web, " https://exemple.org/article ");
    assert_eq!(
        content,
        "---\ntype: inbox\nsorte: adresse-web\najout: 2026-12-10 18h30\n\
         adresse: https://exemple.org/article\ntitre: Le titre\nresume: Le résumé\n\
         site: Exemple\nimage: apercu.png\n---\n<https://exemple.org/article>\n"
    );
    assert_eq!(
        web.asked(),
        ["https://exemple.org/article", "https://exemple.org/a.png"]
    );
    let note = NotePath::parse("inbox/2026-12-10-1830.md").unwrap();
    let image = AttachmentName::existing("apercu.png").unwrap();
    assert_eq!(store.read_attachment(&note, &image).unwrap(), b"png");
}

#[test]
fn an_image_of_another_type_or_unread_is_not_kept() {
    for web in [
        FakeWebPages::default()
            .with_page("https://exemple.org/", PAGE)
            .with_image("https://exemple.org/a.png", "image/svg+xml", b"<svg/>"),
        FakeWebPages::default().with_page("https://exemple.org/", PAGE),
    ] {
        let store = InMemoryNoteStore::default();
        let content = pasted(&store, &web, "https://exemple.org/");
        assert!(content.contains("titre: Le titre\n"), "{content}");
        assert!(!content.contains("image:"), "{content}");
        let note = NotePath::parse("inbox/2026-12-10-1830.md").unwrap();
        assert_eq!(store.attachment_names(&note).unwrap(), []);
    }
}

#[test]
fn a_page_that_does_not_read_keeps_the_address_alone() {
    let store = InMemoryNoteStore::default();
    let content = pasted(&store, &FakeWebPages::default(), "https://exemple.org/");
    assert_eq!(
        content,
        "---\ntype: inbox\nsorte: adresse-web\najout: 2026-12-10 18h30\n\
         adresse: https://exemple.org/\n---\n<https://exemple.org/>\n"
    );
}

#[test]
fn a_local_address_or_a_local_image_is_never_asked() {
    let store = InMemoryNoteStore::default();
    let web = FakeWebPages::default().with_page("http://127.0.0.1/", PAGE);
    let content = pasted(&store, &web, "http://127.0.0.1/");
    assert!(!content.contains("titre:"));
    let local_image = r#"<meta property="og:title" content="T">
        <meta property="og:image" content="http://192.168.1.2/a.png">"#;
    let web = FakeWebPages::default()
        .with_page("https://exemple.org/", local_image)
        .with_image("http://192.168.1.2/a.png", "image/png", b"png");
    let content = pasted(&store, &web, "https://exemple.org/");
    assert!(content.contains("titre: T\n"));
    assert!(!content.contains("image:"));
    assert_eq!(web.asked(), ["https://exemple.org/"]);
}

#[test]
fn only_a_pasted_address_is_read() {
    let store = InMemoryNoteStore::default();
    let web = FakeWebPages::default().with_page("https://exemple.org/", PAGE);
    AddToInbox::new(&store, &clock())
        .reading(&web)
        .execute(ON, InboxAddition::Written("https://exemple.org/"))
        .unwrap();
    pasted(&store, &web, "un texte avec https://exemple.org/");
    assert_eq!(web.asked(), Vec::<String>::new());
}

#[test]
fn without_reading_nothing_is_asked() {
    let store = InMemoryNoteStore::default();
    let note = AddToInbox::new(&store, &clock())
        .execute(ON, InboxAddition::Pasted("https://exemple.org/"))
        .unwrap();
    assert!(!store.read(&note).unwrap().content.contains("titre:"));
}
