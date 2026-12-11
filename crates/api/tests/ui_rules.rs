//! Les règles de Rust que l'écran redit pour guider la saisie ou ranger un chemin : les mêmes cas
//! sont joués des deux côtés (`ui/test-support/*.json`, `ui/src/state/*.test.ts`), de sorte qu'une
//! règle changée d'un seul côté fait échouer un test (une règle métier n'existe qu'à un endroit ;
//! quand l'écran en garde une copie, un test de concordance la garde).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use domain::agenda_12::Month;
use domain::crm::{Color, CrmKind, fiches_folder, owner_of_fiche_folder};
use domain::folded_text::folded;
use domain::in_out::YearMonth;
use domain::title::Title;
use domain::{Folder, FolderName, NotePath};
use serde_json::Value;

const FOLDER_NAMES: &str = include_str!("../../../ui/test-support/folder-names.json");
const FOLDER_COMPARISON: &str = include_str!("../../../ui/test-support/folder-comparison.json");
const FICHE_LAYOUT: &str = include_str!("../../../ui/test-support/fiche-layout.json");
const MARKDOWN_EXTENSION: &str = include_str!("../../../ui/test-support/markdown-extension.json");
const NOTE_TITLE: &str = include_str!("../../../ui/test-support/note-title.json");
const IN_OUT_YEARS: &str = include_str!("../../../ui/test-support/in-out-years.json");
const TAG_COLOR: &str = include_str!("../../../ui/test-support/tag-color.json");
const FOLDED_TEXT: &str = include_str!("../../../ui/test-support/folded-text.json");
const MONTH_DAYS: &str = include_str!("../../../ui/test-support/month-days.json");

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

#[test]
fn the_folder_the_screen_finds_for_a_markdown_file_is_the_one_rust_does() {
    let shared: Value = serde_json::from_str(MARKDOWN_EXTENSION).unwrap();
    for pair in shared["pairs"].as_array().unwrap() {
        let (file, folder) = (pair[0].as_str().unwrap(), pair[1].as_str().unwrap());
        let crm = NotePath::parse(file).unwrap();
        assert_eq!(fiches_folder(&crm).unwrap().to_path(), folder, "{file}");
        // Et le chemin inverse : le fichier que Rust attend pour ce dossier est le même fichier.
        let owner = owner_of_fiche_folder(&Folder::parse(folder).unwrap()).unwrap();
        assert!(owner.same_note_as(&crm), "{file}");
    }
}

#[test]
fn the_screen_reads_the_title_of_a_note_the_way_rust_does() {
    let shared: Value = serde_json::from_str(NOTE_TITLE).unwrap();
    for case in shared["cases"].as_array().unwrap() {
        let content = case[0].as_str().unwrap();
        assert_eq!(
            Title::of(content).as_ref().map(Title::as_str),
            case[1].as_str(),
            "{content:?}"
        );
    }
}

#[test]
fn the_screen_colors_a_tag_the_way_rust_does() {
    let shared: Value = serde_json::from_str(TAG_COLOR).unwrap();
    for case in shared["cases"].as_array().unwrap() {
        let tag = case[0].as_str().unwrap();
        assert_eq!(
            Color::of_tag(tag).name(),
            case[1].as_str().unwrap(),
            "{tag:?}"
        );
    }
}

#[test]
fn the_screen_folds_a_text_the_way_rust_does() {
    let shared: Value = serde_json::from_str(FOLDED_TEXT).unwrap();
    for case in shared["cases"].as_array().unwrap() {
        let text = case[0].as_str().unwrap();
        assert_eq!(folded(text), case[1].as_str().unwrap(), "{text:?}");
    }
}

#[test]
fn the_screen_offers_the_years_of_an_in_or_an_out_that_rust_accepts() {
    let shared: Value = serde_json::from_str(IN_OUT_YEARS).unwrap();
    let month = |year: &Value| YearMonth::new(i32::try_from(year.as_i64().unwrap()).unwrap(), 1);
    for case in shared["cases"].as_array().unwrap() {
        let given = month(&case[0]).unwrap();
        let kept = if case[1].is_null() {
            None
        } else {
            month(&case[1])
        };
        assert_eq!(
            given.may_be_given(kept),
            case[2].as_bool().unwrap(),
            "{case}"
        );
    }
}

#[test]
fn the_screen_knows_the_last_day_of_a_month_the_way_rust_does() {
    let shared: Value = serde_json::from_str(MONTH_DAYS).unwrap();
    for case in shared["cases"].as_array().unwrap() {
        let month = u32::try_from(case[0].as_u64().unwrap()).unwrap();
        let year = case[1].as_i64().map(|year| i32::try_from(year).unwrap());
        let last = Month::new(month).unwrap().last_day(year);
        assert_eq!(u64::from(last), case[2].as_u64().unwrap(), "{case}");
    }
}
