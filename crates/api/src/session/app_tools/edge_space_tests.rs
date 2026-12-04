//! Un dossier ou un fichier dont le nom commence ou finit par une espace (`Matériel `, `ma note .md`)
//! se gère de bout en bout, par l'écran et par les outils des IA, et reste distinct de son frère
//! sans espace (fiche 0161). Un nom existant est lu tel quel ; un nom saisi perd ses espaces autour.

use serde_json::json;

use super::folders_tests::{call, fails};
use super::tests::opened;
use crate::{NoteOrderItem, session::Session};

const DEEP: &str = "Matériel /Sous /Niveau 3 /Niveau 4 ";

fn workspace() -> Session {
    opened(&[
        ("Matériel /perceuse.md", "# Perceuse avec espace"),
        ("Matériel/perceuse.md", "# Perceuse sans espace"),
        (&format!("{DEEP}/ma note .md"), "# Ma note"),
    ])
}

fn titles(session: &Session, folder: &str) -> Vec<String> {
    session
        .list_notes(folder, NoteOrderItem::Title)
        .unwrap()
        .into_iter()
        .map(|note| note.title)
        .collect()
}

#[test]
fn the_screen_lists_folders_and_notes_by_exact_path() {
    let session = workspace();
    assert_eq!(
        session.list_folders().unwrap(),
        [
            "Matériel",
            "Matériel ",
            "Matériel /Sous ",
            "Matériel /Sous /Niveau 3 ",
            DEEP,
        ]
    );
    assert_eq!(titles(&session, "Matériel "), ["Perceuse avec espace"]);
    assert_eq!(titles(&session, "Matériel"), ["Perceuse sans espace"]);
    assert_eq!(titles(&session, DEEP), ["Ma note"]);
    let note = session.read_note(&format!("{DEEP}/ma note .md")).unwrap();
    assert_eq!(note.path, format!("{DEEP}/ma note .md"));
    assert_eq!(note.content, "# Ma note");
    assert!(session.read_note(&format!("{DEEP}/ma note.md")).is_err());
}

#[test]
fn the_screen_creates_with_a_typed_name_and_a_parent_read_as_it_is() {
    let session = workspace();
    // Le parent est un chemin existant, lu tel quel ; le nom tapé perd ses espaces autour.
    assert_eq!(
        session.create_folder("Matériel ", "  Neuf  ").unwrap(),
        "Matériel /Neuf"
    );
    assert_eq!(
        session.create_folder("Matériel", "Neuf").unwrap(),
        "Matériel/Neuf"
    );
    assert!(session.create_folder("Matériel ", "Neuf").is_err());
    assert!(session.create_folder("Absent ", "Neuf").is_err());
    assert!(session.create_folder("Matériel ", "   ").is_err());
}

#[test]
fn the_screen_renames_moves_trashes_and_restores_by_exact_path() {
    let session = workspace();
    assert_eq!(
        session
            .rename_folder("Matériel /Sous ", "Dessous ")
            .unwrap(),
        "Matériel /Dessous"
    );
    assert_eq!(
        session
            .move_folder("Matériel /Dessous", "Matériel")
            .unwrap(),
        "Matériel/Dessous"
    );
    assert_eq!(
        session.rename_folder("Matériel ", "Équipement").unwrap(),
        "Équipement"
    );
    assert_eq!(titles(&session, "Matériel"), ["Perceuse sans espace"]);

    assert_eq!(
        session.trash_folder("Matériel/Dessous").unwrap(),
        "Matériel/Dessous"
    );
    assert!(session.read_note("Matériel/perceuse.md").is_ok());
    assert_eq!(
        session.restore_folder("Matériel/Dessous").unwrap(),
        "Matériel/Dessous"
    );
}

#[test]
fn the_screen_trashes_and_restores_a_note_of_a_deep_edge_space_folder() {
    let session = workspace();
    session.move_folder("Matériel /Sous ", "Matériel").unwrap();
    let note = "Matériel/Sous /Niveau 3 /Niveau 4 /ma note .md".to_string();
    assert_eq!(session.read_note(&note).unwrap().content, "# Ma note");

    let trashed = session.trash_note(&note).unwrap();
    assert_eq!(trashed.path, note);
    assert_eq!(trashed.moved, std::slice::from_ref(&note));
    assert_eq!(session.restore_note(&note).unwrap().path, note);
}

#[test]
fn the_tools_list_and_read_by_exact_path() {
    let session = workspace();
    assert_eq!(
        call(&session, "list_folders", json!({})),
        json!({ "folders": [
            "Matériel", "Matériel ", "Matériel /Sous ", "Matériel /Sous /Niveau 3 ", DEEP
        ] })
    );
    let read = call(
        &session,
        "read_note",
        json!({ "path": format!("{DEEP}/ma note .md") }),
    );
    assert!(read.to_string().contains("# Ma note"), "{read}");
    let twin = call(
        &session,
        "read_note",
        json!({ "path": "Matériel /perceuse.md" }),
    );
    assert!(twin.to_string().contains("avec espace"), "{twin}");
}

#[test]
fn a_tool_creates_folders_by_reading_what_exists_and_trimming_what_is_new() {
    let session = workspace();
    // `Matériel ` existe : il est lu tel quel ; `Neuf ` est neuf : saisi, il perd son espace.
    assert_eq!(
        call(
            &session,
            "create_folder",
            json!({ "path": "Matériel /Neuf " })
        ),
        json!({ "path": "Matériel /Neuf" })
    );
    // Sans espace, c'est le frère qui reçoit le dossier.
    assert_eq!(
        call(
            &session,
            "create_folder",
            json!({ "path": "Matériel/Neuf " })
        ),
        json!({ "path": "Matériel/Neuf" })
    );
    // Un dossier qui existe déjà est laissé tel quel, sans en créer un voisin.
    assert_eq!(
        call(&session, "create_folder", json!({ "path": DEEP })),
        json!({ "path": DEEP })
    );
    assert_eq!(session.list_folders().unwrap().len(), 7);
}

#[test]
fn a_tool_creating_a_content_puts_it_in_the_exact_folder_or_in_a_trimmed_new_one() {
    let session = workspace();
    let created = call(
        &session,
        "create_note",
        json!({ "title": "Marteau", "folder": "Matériel " }),
    );
    assert_eq!(created, json!({ "path": "Matériel /marteau.md" }));
    let created = call(
        &session,
        "create_note",
        json!({ "title": "Marteau", "folder": "Nouveau " }),
    );
    assert_eq!(created, json!({ "path": "Nouveau/marteau.md" }));
    assert_eq!(titles(&session, "Matériel"), ["Perceuse sans espace"]);
}

#[test]
fn the_folder_tools_work_on_the_exact_path() {
    let session = workspace();
    assert_eq!(
        call(
            &session,
            "rename_folder",
            json!({ "path": "Matériel /Sous ", "name": "Dessous " })
        ),
        json!({ "path": "Matériel /Dessous" })
    );
    assert_eq!(
        call(
            &session,
            "move_folder",
            json!({ "path": "Matériel /Dessous", "folder": "Matériel" })
        ),
        json!({ "path": "Matériel/Dessous" })
    );
    assert_eq!(
        call(&session, "trash_folder", json!({ "path": "Matériel " })),
        json!({ "trashed": "Matériel " })
    );
    assert!(session.read_note("Matériel/perceuse.md").is_ok());
    assert!(session.read_note("Matériel /perceuse.md").is_err());
}

#[test]
fn a_blank_or_hidden_name_stays_refused_whatever_its_spaces() {
    let session = workspace();
    assert_eq!(
        fails(&session, "create_folder", json!({ "path": "   " })),
        "`path` is missing"
    );
    for path in [
        "Matériel /   ",
        " .. ",
        "Matériel / .caché ",
        "Matériel /voyage.assets ",
    ] {
        let message = fails(&session, "create_folder", json!({ "path": path }));
        assert!(
            message.starts_with("nom de dossier invalide"),
            "{path:?}: {message}"
        );
    }
    assert_eq!(session.list_folders().unwrap().len(), 5);
}

#[test]
fn a_path_with_spaces_never_leaves_the_workspace_nor_reaches_the_twin() {
    let session = workspace();
    for path in [
        " ../dehors/secret.md",
        "Matériel /../../dehors/secret.md",
        "../ dehors",
    ] {
        let message = fails(&session, "read_note", json!({ "path": path }));
        assert!(!message.contains("# "), "{path:?}: {message}");
    }
    assert!(session.read_note(" ../dehors/secret.md").is_err());
    // Le chemin du frère sans espace ne désigne pas la note du dossier à espace, et inversement.
    let twin = fails(
        &session,
        "read_note",
        json!({ "path": "Matériel /perceuse.md " }),
    );
    assert!(!twin.contains("Perceuse"), "{twin}");
}
