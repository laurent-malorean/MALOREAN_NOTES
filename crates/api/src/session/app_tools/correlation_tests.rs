//! L'appel d'un outil par une IA est une action : ses événements portent un numéro de corrélation
//! (fiche 0167), et deux appels successifs en ont chacun un.

use application::testing::recorded_events;
use serde_json::json;

use super::tests::opened;

#[test]
fn each_request_of_an_ai_is_its_own_action_with_its_own_number() {
    let session = opened(&[("a.md", "# A")]);
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }).to_string();
    let events = recorded_events(|| {
        // Une clé qui n'est pas celle du tour : le refus est un événement du journal.
        assert!(session.answer_app_tools("devinée", &request).is_some());
        assert!(session.answer_app_tools("devinée", &request).is_some());
    });
    let refusals: Vec<_> = events
        .iter()
        .filter(|event| {
            event
                .fields
                .get("result")
                .is_some_and(|r| r == "refused-key")
        })
        .collect();
    assert_eq!(refusals.len(), 2);
    assert!(refusals[0].correlation.is_some());
    assert!(refusals[1].correlation.is_some());
    assert_ne!(refusals[0].correlation, refusals[1].correlation);
}
