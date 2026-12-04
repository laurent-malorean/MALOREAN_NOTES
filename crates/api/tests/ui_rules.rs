//! Les règles de Rust que l'écran redit pour guider la saisie ou ranger un chemin : les mêmes cas
//! sont joués des deux côtés (`ui/test-support/*.json`, `ui/src/state/*.test.ts`), de sorte qu'une
//! règle changée d'un seul côté fait échouer un test (une règle métier n'existe qu'à un endroit ;
//! quand l'écran en garde une copie, un test de concordance la garde).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::crm::CrmKind;
use domain::{Folder, FolderName, NotePath};
use serde_json::Value;

const FOLDER_NAMES: &str = include_str!("../../../ui/test-support/folder-names.json");
const FOLDER_COMPARISON: &str = include_str!("../../../ui/test-support/folder-comparison.json");
const FICHE_LAYOUT: &str = include_str!("../../../ui/test-support/fiche-layout.json");

fn texts(shared: &Value, key: &str) -> Vec<String> {
    shared[key]
        .as_array()
        .unwrap()
        .iter()
        .map(|text| text.as_str().unwrap().to_owned())
        .collect()
}

#[test]
fn the_folder_names_the_screen_accepts_or_refuses_are_the_ones_rust_does() {
    let shared: Value = serde_json::from_str(FOLDER_NAMES).unwrap();
    for name in texts(&shared, "accepted") {
        let parsed = FolderName::parse(&name);
        assert_eq!(
            parsed.as_ref().map(FolderName::as_str),
            Ok(name.trim()),
            "{name:?}"
        );
    }
    for name in texts(&shared, "refused") {
        assert!(FolderName::parse(&name).is_err(), "{name:?}");
    }
}

/// Les paires de chemins du corpus partagé sous la clé `key`.
fn pairs(shared: &Value, key: &str) -> Vec<(Folder, Folder)> {
    let folder = |value: &Value| Folder::parse(value.as_str().unwrap()).unwrap();
    shared[key]
        .as_array()
        .unwrap()
        .iter()
        .map(|pair| (folder(&pair[0]), folder(&pair[1])))
        .collect()
}

#[test]
fn the_folders_the_screen_takes_for_the_same_one_are_the_ones_rust_does() {
    let shared: Value = serde_json::from_str(FOLDER_COMPARISON).unwrap();
    for (a, b) in pairs(&shared, "same") {
        assert!(a.same_folder_as(&b), "{:?} {:?}", a.to_path(), b.to_path());
        assert!(b.same_folder_as(&a), "{:?} {:?}", b.to_path(), a.to_path());
    }
    for (a, b) in pairs(&shared, "different") {
        assert!(!a.same_folder_as(&b), "{:?} {:?}", a.to_path(), b.to_path());
        assert!(!b.same_folder_as(&a), "{:?} {:?}", b.to_path(), a.to_path());
    }
}

#[test]
fn the_screen_lays_out_the_fiches_of_a_crm_the_way_rust_does() {
    let shared: Value = serde_json::from_str(FICHE_LAYOUT).unwrap();
    let kinds = shared["kinds"].as_array().unwrap();
    let rows: Vec<(String, String)> = kinds
        .iter()
        .map(|kind| {
            (
                kind["type"].as_str().unwrap().to_owned(),
                kind["folder"].as_str().unwrap().to_owned(),
            )
        })
        .collect();
    // Chaque sorte de fiche de Rust est dans le tableau de l'écran, avec le même type et le même dossier.
    let expected: Vec<(String, String)> = CrmKind::ALL
        .into_iter()
        .filter_map(|kind| Some((kind.name().to_owned(), kind.folder()?.to_owned())))
        .collect();
    for row in &expected {
        assert!(rows.contains(row), "{row:?}");
    }
    assert_eq!(rows.len(), expected.len());
    // Et le chemin que l'écran range sous `clients/<dossier>/a.md` est une fiche du CRM `clients.md`.
    for (name, folder) in rows {
        let kind = CrmKind::ALL
            .into_iter()
            .find(|kind| kind.name() == name)
            .unwrap();
        let path = NotePath::parse(&format!("clients/{folder}/a.md")).unwrap();
        assert_eq!(
            kind.container_of(&path),
            Some(NotePath::parse("clients.md").unwrap()),
            "{name}"
        );
    }
}
