//! L'outil de l'Inbox, joué par son protocole sur des faux : les mêmes règles que l'écran (Inbox non
//! activée refusée, fichier refusé nommé), un texte ou un fichier de l'espace de travail, jamais les
//! deux.

use std::sync::Arc;

use application::NoteStore;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use domain::NotePath;
use serde_json::json;

use super::tests::{found, notes_workspace, refused};
use super::workspaces_tests::world;
use crate::InboxSettingsItem;
use crate::session::Session;

/// L'horloge de test est au 16 novembre 2026 à 18h30.
const FIRST: &str = "inbox/2026-11-16-1830.md";

/// Une session ouverte sur un espace qui a une image, un PDF et un texte rangés, Inbox `active`.
fn opened(active: bool) -> (Session, Arc<InMemoryNoteStore>) {
    let store = Arc::new(
        InMemoryNoteStore::with_notes(&[("a.md", "# A")])
            .with_file("Documents", "plan.pdf", b"PDF")
            .with_file("Documents", "vue.png", b"PNG")
            .with_file("Documents", "liste.zip", b"ZIP"),
    );
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::clone(&store))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    session
        .set_inbox_settings(InboxSettingsItem { active })
        .unwrap();
    (session, store)
}

fn done(session: &Session, arguments: serde_json::Value) -> serde_json::Value {
    let tools = session.open_tools(notes_workspace()).unwrap();
    found(session, tools.key().as_str(), "add_to_inbox", arguments)
}

fn failed(session: &Session, arguments: serde_json::Value) -> String {
    let tools = session.open_tools(notes_workspace()).unwrap();
    refused(session, tools.key().as_str(), "add_to_inbox", arguments)
}

fn content(store: &InMemoryNoteStore, path: &str) -> String {
    store.read(&NotePath::parse(path).unwrap()).unwrap().content
}

#[test]
fn a_text_and_a_lone_address_are_added_by_the_tool() {
    let (session, store) = opened(true);
    assert_eq!(
        done(&session, json!({ "text": "Rappeler Paul" })),
        json!({ "path": FIRST })
    );
    assert!(content(&store, FIRST).contains("sorte: texte"));
    let web = done(&session, json!({ "text": "https://a.org" }));
    assert_eq!(web, json!({ "path": "inbox/2026-11-16-1830-2.md" }));
    assert!(content(&store, "inbox/2026-11-16-1830-2.md").contains("adresse: https://a.org"));
}

#[test]
fn an_image_or_a_pdf_of_the_workspace_is_copied_into_the_inbox() {
    let (session, store) = opened(true);
    done(&session, json!({ "file": "Documents/vue.png" }));
    assert!(content(&store, FIRST).contains("fichier: vue.png"));
    done(&session, json!({ "file": "Documents/plan.pdf" }));
    assert!(content(&store, "inbox/2026-11-16-1830-2.md").contains("sorte: pdf"));
    let view = session.read_inbox().unwrap();
    assert_eq!(view.count, 2);
}

#[test]
fn the_rules_of_the_screen_apply_to_the_tool() {
    let (session, _) = opened(false);
    let inactive = "L'Inbox n'est pas activée dans cet espace de travail.";
    assert_eq!(failed(&session, json!({ "text": "a" })), inactive);
    assert_eq!(failed(&session, json!({ "file": "absent.png" })), inactive);
    let (session, store) = opened(true);
    assert_eq!(
        failed(&session, json!({ "file": "Documents/liste.zip" })),
        "« liste.zip » est refusé : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), les PDF et les fichiers .txt et .md."
    );
    assert!(failed(&session, json!({ "file": "Documents/absent.png" })).contains("absent.png"));
    assert!(failed(&session, json!({ "file": "../x.png" })).contains(".."));
    assert_eq!(
        failed(
            &session,
            json!({ "text": "a", "file": "Documents/vue.png" })
        ),
        "give `text` or `file`, not both"
    );
    assert_eq!(failed(&session, json!({})), "give `text` or `file`");
    assert_eq!(
        failed(&session, json!({ "text": "  " })),
        "give `text` or `file`"
    );
    assert!(
        store
            .folders()
            .unwrap()
            .iter()
            .all(|f| f.to_path() != "inbox")
    );
}

#[test]
fn the_tool_aims_at_the_workspace_of_the_ai() {
    let world = world();
    world.allow(&["Travail"]);
    world
        .session
        .set_inbox_settings(InboxSettingsItem { active: true })
        .unwrap();
    assert_eq!(
        world.found("add_to_inbox", json!({ "text": "Idée" })),
        json!({ "path": FIRST })
    );
    assert!(world.travail.read(&NotePath::parse(FIRST).unwrap()).is_ok());
}

#[test]
fn the_tool_and_the_screen_read_the_page_of_an_address_by_the_same_rule() {
    let (session, store) = opened(true);
    let web = application::testing::FakeWebPages::default().with_page(
        "https://exemple.org/a",
        r#"<meta property="og:title" content="Titre lu">"#,
    );
    let session = session.with_web_pages(Arc::new(web));
    done(&session, json!({ "text": "https://exemple.org/a" }));
    assert!(content(&store, FIRST).contains("titre: Titre lu\n"));
    let screen = session
        .add_text_to_inbox("https://exemple.org/a", true)
        .unwrap();
    assert!(content(&store, &screen.path).contains("titre: Titre lu\n"));
}
