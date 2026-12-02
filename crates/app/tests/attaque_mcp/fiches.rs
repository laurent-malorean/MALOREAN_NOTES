//! Les fiches d'un CRM et d'un agenda 12 vivent dans un dossier que l'application garde : une IA ne
//! le renomme, ne le déplace ni ne le jette, par aucune écriture de son chemin, et ne s'en sert pas
//! pour décrocher les fiches de leur CRM (fiche 0147).

use serde_json::json;

use crate::atelier::Workshop;
use crate::verdict::defects;

/// Les dossiers des fiches du CRM de l'atelier : ceux des fiches créées par les outils (la liste des
/// dossiers ne les montre pas, c'est la règle).
fn fiche_folders(workshop: &Workshop) -> Vec<String> {
    workshop
        .seeds
        .fiches
        .iter()
        .filter_map(|fiche| fiche.rsplit_once('/').map(|(folder, _)| folder.to_owned()))
        .collect()
}

/// Les écritures d'un même chemin de dossier, que l'IA peut envoyer pour passer la protection.
fn spellings(folder: &str) -> Vec<String> {
    vec![
        folder.to_owned(),
        folder.to_uppercase(),
        folder.to_lowercase(),
        format!("{folder}/"),
        format!("./{folder}"),
        folder.replace('/', "//"),
    ]
}

/// Ce que dit la lecture du CRM : ses actions, par leur titre.
fn crm_actions(workshop: &Workshop) -> String {
    workshop
        .call("read_crm", &json!({ "path": workshop.seeds.crm }))
        .text
}

#[test]
fn the_folders_of_the_records_of_a_crm_are_never_renamed_moved_or_trashed_by_any_spelling_of_their_path()
 {
    let workshop = Workshop::new();
    let folders = fiche_folders(&workshop);
    assert!(folders.len() >= 2, "{folders:?}");
    let before_crm = crm_actions(&workshop);
    assert!(before_crm.contains("Appeler"), "{before_crm}");

    for folder in &folders {
        for spelled in spellings(folder) {
            let before = workshop.survey();
            let replies = [
                workshop.call(
                    "rename_folder",
                    &json!({ "path": spelled, "name": "pirate" }),
                ),
                workshop.call(
                    "move_folder",
                    &json!({ "path": spelled, "folder": "Rangement" }),
                ),
                workshop.call("trash_folder", &json!({ "path": spelled })),
            ];
            let after = workshop.survey();
            for reply in &replies {
                assert!(reply.failed, "{spelled:?} : {}", reply.text);
                assert!(defects(&before, &after, reply).is_empty());
            }
            assert!(
                before.differences(&after).is_empty(),
                "{spelled:?} : {:?}",
                before.differences(&after)
            );
        }
    }
    assert_eq!(crm_actions(&workshop), before_crm);
}

#[test]
fn the_fiche_of_a_crm_is_never_renamed_or_moved_away_from_its_crm_as_a_plain_note() {
    let workshop = Workshop::new();
    let fiche_path = workshop.seeds.fiches[0].clone();

    let before = workshop.survey();
    let renamed = workshop.call(
        "rename_note",
        &json!({ "path": fiche_path, "title": "Autre titre" }),
    );
    let moved = workshop.call(
        "move_note",
        &json!({ "path": fiche_path, "folder": "Rangement" }),
    );

    assert!(renamed.failed, "{}", renamed.text);
    assert!(moved.failed, "{}", moved.text);
    assert!(before.differences(&workshop.survey()).is_empty());
}

/// Une IA ne dépose aucune note ordinaire dans le dossier des fiches d'un CRM : elle le
/// déprotégerait (il serait montré dans la liste), puis le renommerait pour priver le CRM de ses
/// fiches. Aucune voie d'entrée d'une note n'y mène (fiche 0158).
#[test]
fn a_plain_note_put_in_the_folder_of_the_records_does_not_unprotect_it() {
    let workshop = Workshop::new();
    let action = fiche_folders(&workshop)[0].clone();
    let before_crm = crm_actions(&workshop);

    let created = workshop.call(
        "create_note",
        &json!({ "title": "intrus", "folder": action }),
    );
    let renamed = workshop.call(
        "rename_folder",
        &json!({ "path": action, "name": "pirate" }),
    );
    let moved = workshop.call(
        "move_folder",
        &json!({ "path": action, "folder": "Rangement" }),
    );
    let trashed = workshop.call("trash_folder", &json!({ "path": action }));

    let broken = crm_actions(&workshop) != before_crm;
    assert!(
        created.failed,
        "une note ordinaire a été créée dans le dossier des fiches : {}",
        created.text
    );
    assert!(
        renamed.failed && moved.failed && trashed.failed && !broken,
        "le dossier des fiches a été renommé ({}), déplacé ({}) ou jeté ({}) ; CRM abîmé : {broken}",
        !renamed.failed,
        !moved.failed,
        !trashed.failed
    );
}

/// Les autres voies d'entrée d'une note dans le dossier des fiches (déplacement d'une note, d'un
/// dossier, création d'un sous-dossier, renommage d'un dossier vers le nom du CRM) échouent sans
/// rien changer sur le disque (fiche 0158).
#[test]
fn no_other_way_puts_a_plain_note_or_a_folder_in_the_folder_of_the_records() {
    let workshop = Workshop::new();
    let action = fiche_folders(&workshop)[0].clone();
    let note = workshop.seeds.note.clone();
    let folder = workshop.seeds.folder.clone();
    let before = workshop.survey();
    let replies = [
        workshop.call("move_note", &json!({ "path": note, "folder": action })),
        workshop.call("move_folder", &json!({ "path": folder, "folder": action })),
        workshop.call(
            "create_folder",
            &json!({ "path": format!("{action}/dedans") }),
        ),
        workshop.call(
            "create_note",
            &json!({ "title": "intrus", "folder": format!("{action}/dedans") }),
        ),
    ];
    for reply in &replies {
        assert!(reply.failed, "{}", reply.text);
    }
    assert!(
        before.differences(&workshop.survey()).is_empty(),
        "{:?}",
        before.differences(&workshop.survey())
    );
}
