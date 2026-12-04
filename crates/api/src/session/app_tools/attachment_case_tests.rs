//! Le même nom de pièce jointe écrit autrement reçoit un suffixe par l'outil `add_attachment`
//! comme par l'écran (fiche 0173).

use std::sync::Arc;

use application::NoteStore;
use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use domain::{AttachmentName, NotePath};
use serde_json::json;

use super::tests::{found, notes_workspace};
use crate::session::Session;

#[test]
fn a_file_the_mac_confuses_with_an_attachment_gets_a_suffix_and_overwrites_nothing() {
    let store = Arc::new(
        InMemoryNoteStore::with_notes(&[("a.md", "# A")])
            .with_file("Documents", "\u{e9}t\u{e9}.png", b"un")
            .with_file("Documents", "\u{c9}T\u{c9}.png", b"deux"),
    );
    let session = Session::new(
        Arc::new(FakeOpener::new(Arc::clone(&store))),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    for (file, link) in [
        ("\u{e9}t\u{e9}.png", "![](a.assets/\u{e9}t\u{e9}.png)"),
        ("\u{c9}T\u{c9}.png", "![](a.assets/\u{c9}T\u{c9}-2.png)"),
    ] {
        let attached = {
            session.set_templates_folder(Some("Modèles")).unwrap();
            let tools = session.open_tools(notes_workspace()).unwrap();
            found(
                &session,
                tools.key().as_str(),
                "add_attachment",
                json!({ "path": "a.md", "file": format!("Documents/{file}") }),
            )
        };
        assert_eq!(attached, json!({ "path": "a.md", "link": link }));
    }
    let read = |name: &str| {
        store.read_attachment(
            &NotePath::parse("a.md").unwrap(),
            &AttachmentName::existing(name).unwrap(),
        )
    };
    assert_eq!(read("\u{e9}t\u{e9}.png"), Ok(b"un".to_vec()));
    assert_eq!(read("\u{c9}T\u{c9}-2.png"), Ok(b"deux".to_vec()));
}
