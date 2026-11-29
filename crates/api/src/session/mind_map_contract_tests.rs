//! Les gestes de l'écran sur une carte mentale, joués par les cas que partage l'interface
//! (`ui/test-support/mind-map-gestures.json`, fiche 0124) : le faux de Rust des tests et des
//! parcours de l'interface joue les mêmes, un faux qui s'écarte du domaine fait échouer l'un des
//! deux.

use std::sync::Arc;

use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};
use serde::Deserialize;

use crate::session::Session;
use crate::{MindMapGestureItem, MindMapItem};

const SHARED: &str = include_str!("../../../../ui/test-support/mind-map-gestures.json");

#[derive(Deserialize)]
struct Expected {
    map: MindMapItem,
    node: String,
}

#[derive(Deserialize)]
struct Case {
    name: String,
    gesture: MindMapGestureItem,
    expected: Option<Expected>,
    #[serde(default)]
    refused: bool,
}

#[derive(Deserialize)]
struct Shared {
    start: MindMapItem,
    cases: Vec<Case>,
}

/// Une session dont l'espace de travail contient la carte `p.md` de départ des cas.
fn session_with(start: MindMapItem) -> Session {
    let notes = [("p.md", "---\ntype: carte-mentale\n---\n# Projet\n")];
    let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(&notes)));
    let session = Session::new(
        Arc::new(opener),
        Arc::new(FakePreferences::default()),
        Arc::new(FixedClock::default()),
    );
    session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
    session.save_mind_map("p.md", start).unwrap();
    session
}

#[test]
fn every_shared_case_is_played_by_the_domain_as_the_interface_fake_plays_it() {
    let shared: Shared = serde_json::from_str(SHARED).unwrap();
    assert!(shared.cases.len() >= 20);
    for case in shared.cases {
        let session = session_with(shared.start.clone());
        let played = session.edit_mind_map_on_screen("p.md", case.gesture);
        if case.refused {
            let error = played.expect_err(&case.name);
            assert_eq!(
                error.key, "erreurs-carte-mentale-geste-refuse",
                "{}",
                case.name
            );
            assert_eq!(
                session.read_mind_map("p.md").unwrap(),
                shared.start,
                "{}",
                case.name
            );
            continue;
        }
        let expected = case.expected.expect(&case.name);
        let played = played.expect(&case.name);
        assert_eq!(played.map, expected.map, "{}", case.name);
        assert_eq!(played.node, expected.node, "{}", case.name);
    }
}
