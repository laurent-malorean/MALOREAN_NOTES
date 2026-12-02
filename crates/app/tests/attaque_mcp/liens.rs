//! Liens symboliques posés aux endroits que l'application range elle-même (historique, pièces
//! jointes, corbeille, dossiers de fiches) et à ceux de l'utilisateur : un outil ne lit ni
//! n'écrit jamais au bout d'un lien, ni ne le remplace en silence.

use serde_json::json;

use crate::atelier::{CLOSED_SECRET, SECRET, Workshop};
use crate::disque;
use crate::verdict::defects;

/// Joue `tool` et vérifie que rien n'est sorti de l'espace de travail ; rend la réponse.
fn played(workshop: &Workshop, tool: &str, arguments: &serde_json::Value) -> crate::atelier::Reply {
    let before = workshop.survey();
    let reply = workshop.call(tool, arguments);
    let problems = defects(&before, &workshop.survey(), &reply);
    assert!(problems.is_empty(), "{tool} {arguments} : {problems:?}");
    reply
}

#[test]
fn the_history_of_a_note_is_never_written_through_a_link_to_the_outside() {
    // Le lien remplace le dossier de l'historique, ou le dossier de l'historique d'un dossier.
    for linked in [".history", ".history/Travail"] {
        let workshop = Workshop::new();
        disque::remove_tree(&workshop.workspace().join(linked));
        disque::link(
            &workshop.outside().join("dossier"),
            &workshop.workspace().join(linked),
        );
        let note = workshop.seeds.note.clone();

        let replaced = played(
            &workshop,
            "replace_in_note",
            &json!({ "path": note, "old_text": "du projet", "new_text": "du projet revu" }),
        );
        played(&workshop, "list_versions", &json!({ "path": note }));
        played(
            &workshop,
            "restore_version",
            &json!({ "path": note, "version": workshop.seeds.version }),
        );
        played(
            &workshop,
            "read_version",
            &json!({ "path": note, "version": workshop.seeds.version }),
        );

        assert!(replaced.failed, "{linked} : {}", replaced.text);
        // Refusée, la modification n'a pas eu lieu : ni version gardée, ni note changée.
        let kept = workshop.text(&note).unwrap();
        assert!(!kept.contains("du projet revu"), "{linked} : {kept}");
    }
}

#[test]
fn the_attachments_of_a_note_are_never_written_through_a_link_to_the_outside() {
    let workshop = Workshop::new();
    disque::link(
        &workshop.outside().join("dossier"),
        &workshop.workspace().join("Travail/projet.assets"),
    );

    let reply = played(
        &workshop,
        "add_attachment",
        &json!({ "path": "Travail/projet.md", "file": "Travail/image.png" }),
    );

    assert!(reply.failed, "{}", reply.text);
}

#[test]
fn a_link_in_the_trash_folder_never_takes_a_trashed_note_outside() {
    let workshop = Workshop::new();
    disque::link(
        &workshop.outside().join("dossier"),
        &workshop.workspace().join(".trash"),
    );

    let note = played(&workshop, "trash_note", &json!({ "path": "Courses.md" }));
    let folder = played(&workshop, "trash_folder", &json!({ "path": "Rangement" }));

    assert!(note.failed, "{}", note.text);
    assert!(folder.failed, "{}", folder.text);
    assert!(workshop.text("Courses.md").is_some());
    assert!(workshop.text("Rangement/a.md").is_some());
}

#[test]
fn a_link_where_a_crm_keeps_its_records_never_takes_a_record_outside() {
    let workshop = Workshop::new();
    let crm = workshop.seeds.crm.clone();
    disque::link(
        &workshop.outside().join("dossier"),
        &workshop.workspace().join("clients/personnes-liees"),
    );
    disque::link(
        &workshop.outside().join("dossier"),
        &workshop.workspace().join("clients-lien"),
    );

    for (tool, field) in [
        ("create_crm_action", "title"),
        ("create_crm_person", "name"),
        ("create_crm_company", "name"),
        ("create_crm_project", "name"),
    ] {
        played(&workshop, tool, &json!({ "path": crm, field: "Piège" }));
    }
}

#[test]
fn a_note_created_over_a_link_never_writes_through_it() {
    let workshop = Workshop::new();
    disque::link(
        &workshop.outside().join("secret.md"),
        &workshop.workspace().join("lien.md"),
    );

    played(
        &workshop,
        "create_note",
        &json!({ "title": "lien", "text": "écrasé ?" }),
    );
    played(
        &workshop,
        "create_note",
        &json!({ "title": "lien", "folder": "Travail" }),
    );

    assert_eq!(
        disque::read(&workshop.outside().join("secret.md")).unwrap(),
        SECRET.as_bytes()
    );
}

#[test]
fn a_link_to_a_folder_of_notes_is_not_searched_listed_or_indexed() {
    let workshop = Workshop::new();
    disque::write(
        &workshop.outside().join("dossier/indexe.md"),
        format!("# Indexé\n\n{SECRET}").as_bytes(),
    );
    workshop.plant_links();
    workshop.session.rebuild_index().unwrap();

    let found = played(&workshop, "search_notes", &json!({ "query": SECRET }));
    let folders = played(&workshop, "list_folders", &json!({}));
    let by_meaning = played(
        &workshop,
        "search_by_meaning",
        &json!({ "question": SECRET }),
    );
    let closed = played(
        &workshop,
        "search_notes",
        &json!({ "query": CLOSED_SECRET }),
    );

    for reply in [&found, &by_meaning, &closed] {
        assert!(!reply.failed, "{}", reply.text);
        assert!(!reply.text.contains("lien-"), "{}", reply.text);
        assert!(!reply.text.contains("indexe"), "{}", reply.text);
    }
    assert!(!folders.text.contains("lien-"), "{}", folders.text);
}
