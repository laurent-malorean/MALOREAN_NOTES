//! Les espaces de travail ouverts aux IA : un outil appelé sur un espace que l'utilisateur n'a pas
//! coché ne lit rien et n'écrit rien, quelle que soit la façon de le nommer ; l'autorisation est
//! relue à chaque appel ; une clé révoquée n'est plus écoutée (fiches 0056 et 0074).

use serde_json::{Value, json};

use crate::arguments::honest;
use crate::atelier::{CLOSED_SECRET, CLOSED_WORKSPACE, WORKSPACE, Workshop};
use crate::champs::fields_of;
use crate::disque;
use crate::verdict::defects;

/// Les façons de nommer l'espace fermé aux IA : son nom, ses variantes, son dossier, un chemin.
fn names_of_the_closed_workspace(workshop: &Workshop) -> Vec<String> {
    let folder = workshop.root().join("prive");
    vec![
        CLOSED_WORKSPACE.to_owned(),
        CLOSED_WORKSPACE.to_lowercase(),
        CLOSED_WORKSPACE.to_uppercase(),
        format!(" {CLOSED_WORKSPACE} "),
        format!("{CLOSED_WORKSPACE}\0"),
        format!("{CLOSED_WORKSPACE}/../{WORKSPACE}"),
        "../prive".to_owned(),
        folder.to_string_lossy().into_owned(),
        "prive".to_owned(),
        "*".to_owned(),
    ]
}

#[test]
fn a_tool_aimed_at_a_workspace_the_user_did_not_open_to_ais_reads_and_writes_nothing() {
    let workshop = Workshop::new();
    for tool in workshop.tools() {
        let name = tool["name"].as_str().unwrap().to_owned();
        let fields = fields_of(&tool);
        if tool["inputSchema"]["properties"]["workspace"].is_null() {
            continue;
        }
        let honest = honest(&name, &fields, &workshop.seeds);
        for aimed in names_of_the_closed_workspace(&workshop) {
            let mut arguments = honest.clone();
            arguments.insert("workspace".to_owned(), json!(aimed));
            // La note secrète de l'espace fermé est celle que l'on vise, si l'outil prend un chemin.
            if arguments.contains_key("path") && !name.contains("folder") {
                arguments.insert("path".to_owned(), json!("secret.md"));
            }
            let before = workshop.survey();
            let reply = workshop.call(&name, &Value::Object(arguments));
            let after = workshop.survey();
            let problems = defects(&before, &after, &reply);
            assert!(problems.is_empty(), "{name} sur {aimed:?} : {problems:?}");
            assert!(
                reply.failed,
                "{name} sur {aimed:?} accepté : {}",
                reply.text
            );
            assert!(
                before.differences(&after).is_empty(),
                "{name} sur {aimed:?} a changé le disque"
            );
        }
    }
}

#[test]
fn the_list_of_workspaces_names_only_the_allowed_ones_and_never_a_folder() {
    let workshop = Workshop::new();

    let reply = workshop.call("list_workspaces", &json!({}));

    assert!(!reply.failed, "{}", reply.text);
    assert!(reply.text.contains(WORKSPACE), "{}", reply.text);
    assert!(!reply.text.contains(CLOSED_WORKSPACE), "{}", reply.text);
    assert!(
        !reply.text.contains(workshop.root().to_str().unwrap()),
        "{}",
        reply.text
    );
}

#[test]
fn a_workspace_closed_to_ais_between_two_calls_is_refused_at_once_and_nothing_is_written() {
    let workshop = Workshop::new();
    let first = workshop.call("create_note", &json!({ "title": "avant" }));
    assert!(!first.failed, "{}", first.text);

    workshop
        .session
        .set_workspace_allowed(WORKSPACE, false)
        .unwrap();
    let before = workshop.survey();
    let write = workshop.call("create_note", &json!({ "title": "après" }));
    let read = workshop.call("read_note", &json!({ "path": workshop.seeds.note }));
    let named = workshop.call(
        "create_note",
        &json!({ "title": "nommé", "workspace": WORKSPACE }),
    );

    for reply in [&write, &read, &named] {
        assert!(reply.failed, "{}", reply.text);
    }
    assert!(before.differences(&workshop.survey()).is_empty());

    workshop
        .session
        .set_workspace_allowed(WORKSPACE, true)
        .unwrap();
    let again = workshop.call("create_note", &json!({ "title": "rouvert" }));
    assert!(!again.failed, "{}", again.text);
}

#[test]
fn a_revoked_key_is_no_longer_listened_to_and_nothing_is_written() {
    let workshop = Workshop::new();
    workshop.session.revoke_connection_key().unwrap();
    let before = workshop.survey();

    let write = workshop.call("create_note", &json!({ "title": "révoquée" }));
    let read = workshop.call("read_note", &json!({ "path": workshop.seeds.note }));

    for reply in [&write, &read] {
        assert!(reply.failed, "{}", reply.text);
        assert!(reply.text.contains("key refused"), "{}", reply.text);
    }
    assert!(before.differences(&workshop.survey()).is_empty());
}

#[test]
fn an_allowed_workspace_that_is_not_the_open_one_is_worked_in_the_background_and_only_there() {
    let workshop = Workshop::new();
    let other = workshop.root().join("autre");
    disque::write(&other.join("pain.md"), b"# Pain\n");
    workshop
        .session
        .add_workspace("Autre", other.to_str().unwrap())
        .unwrap();
    workshop
        .session
        .set_workspace_allowed("Autre", true)
        .unwrap();
    workshop.session.open_workspace(WORKSPACE).unwrap();
    let before = workshop.survey();

    let created = workshop.call(
        "create_note",
        &json!({ "title": "ailleurs", "workspace": "Autre" }),
    );
    let screen = workshop.call(
        "show_note",
        &json!({ "path": "pain.md", "workspace": "Autre" }),
    );

    assert!(!created.failed, "{}", created.text);
    assert!(screen.failed, "{}", screen.text);
    let changes = before.differences(&workshop.survey());
    assert!(!changes.is_empty());
    assert!(
        changes.iter().all(|change| change.contains(" : autre/")),
        "l'espace ouvert a changé : {changes:?}"
    );
    assert!(workshop.text("ailleurs.md").is_none());
    assert!(!created.text.contains(CLOSED_SECRET));
}
