//! L'outil `rename_note` passe par le renommage de l'écran (fiche 0090) : mêmes refus, même sort
//! d'un CRM (son dossier de fiches le suit) et d'un canvas (son nom de fichier est son titre).

use serde_json::json;

use super::canvas_changing_tests::{done, failed};
use super::tests::opened;
use crate::session::Session;

fn text(session: &Session, path: &str) -> String {
    session.read_note(path).unwrap().content
}

#[test]
fn a_crm_fiche_is_not_renamed_by_the_tool_and_stays_as_it_was() {
    let fiche = "---\ntype: crm-personne\n---\n# Jean\n";
    let session = opened(&[
        ("clients.md", "---\ntype: crm\n---\n# Clients\n"),
        ("clients/personnes/jean.md", fiche),
    ]);
    assert_eq!(
        failed(
            &session,
            "rename_note",
            json!({ "path": "clients/personnes/jean.md", "title": "Autre" })
        ),
        "le nom d'une fiche de CRM se change dans son écran"
    );
    assert_eq!(text(&session, "clients/personnes/jean.md"), fiche);
}

#[test]
fn a_crm_renamed_by_the_tool_takes_the_folder_of_its_fiches_with_it() {
    let session = opened(&[
        ("clients.md", "---\ntype: crm\n---\n# Clients\n"),
        (
            "clients/personnes/jean.md",
            "---\ntype: crm-personne\n---\n# Jean\n",
        ),
    ]);
    let renamed = done(
        &session,
        "rename_note",
        json!({ "path": "clients.md", "title": "Prospects" }),
    );
    assert_eq!(renamed["path"], "prospects.md");
    assert!(session.read_note("prospects/personnes/jean.md").is_ok());
    assert!(session.read_note("clients/personnes/jean.md").is_err());
}

#[test]
fn a_canvas_renamed_by_the_tool_keeps_its_json_and_takes_a_canvas_file_name() {
    let canvas = "{\"nodes\":[],\"edges\":[]}";
    let session = opened(&[("plan.canvas", canvas)]);
    let renamed = done(
        &session,
        "rename_note",
        json!({ "path": "plan.canvas", "title": "Mon plan" }),
    );
    assert_eq!(renamed["path"], "mon-plan.canvas");
    assert_eq!(text(&session, "mon-plan.canvas"), canvas);
    assert!(session.read_note("plan.canvas").is_err());
}

#[test]
fn a_note_renamed_by_the_tool_to_a_taken_title_gets_a_number_like_on_screen() {
    let session = opened(&[
        ("a.md", "# Alpha"),
        ("gamma.md", "# Gamma"),
        ("b.md", "# Beta"),
    ]);
    let renamed = done(
        &session,
        "rename_note",
        json!({ "path": "a.md", "title": "GAMMA" }),
    );
    assert_eq!(renamed["path"], "gamma-2.md");
    assert_eq!(renamed["title"], "GAMMA 2");
    assert_eq!(text(&session, "gamma-2.md"), "# GAMMA 2");
    assert_eq!(text(&session, "gamma.md"), "# Gamma");
    // L'écran donne le même résultat.
    assert_eq!(
        session.rename_note("b.md", "Gamma").unwrap().title,
        "Gamma 3"
    );
}

#[test]
fn an_agenda_12_renamed_by_the_tool_takes_the_folder_of_its_events_with_it() {
    let session = opened(&[
        ("salons.md", "---\ntype: agenda-12\n---\n# Salons\n"),
        (
            "salons/vivatech.md",
            "---\ntype: agenda-12-evenement\nmois: 1\njour: 15\n---\n# VivaTech\n",
        ),
    ]);
    let renamed = done(
        &session,
        "rename_note",
        json!({ "path": "salons.md", "title": "Foires" }),
    );
    assert_eq!(renamed["path"], "foires.md");
    assert!(session.read_note("foires/vivatech.md").is_ok());
    assert!(session.read_note("salons/vivatech.md").is_err());
}
