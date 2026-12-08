//! Les cas que Rust partage avec le faux des parcours de l'interface
//! (`ui/test-support/annotations-cases.json`, joué côté interface par
//! `ui/src/state/annotations-cases.test.ts`) : le faux (`ui/e2e/fake-annotations.ts`) lit une note
//! comme le domaine, ou l'un des deux tests échoue.

use serde_json::Value;

use super::read_annotations;

const SHARED: &str = include_str!("../../../../ui/test-support/annotations-cases.json");

/// Le texte d'un champ du cas.
fn field<'a>(value: &'a Value, name: &str) -> &'a str {
    value[name].as_str().unwrap_or_else(|| panic!("{name}"))
}

fn list<'a>(case: &'a Value, name: &str) -> &'a [Value] {
    case[name].as_array().unwrap_or_else(|| panic!("{name}"))
}

#[test]
fn the_domain_reads_every_shared_case() {
    let shared: Value = serde_json::from_str(SHARED).expect("JSON valide");
    let cases = list(&shared, "cases");
    assert!(cases.len() >= 15);
    for case in cases {
        let (name, content) = (field(case, "name"), field(case, "content"));
        let read = read_annotations(content);
        let found: Vec<(String, String, String)> = read
            .annotations
            .iter()
            .map(|annotation| {
                (
                    annotation.id.as_str().to_owned(),
                    content[annotation.passage.text.clone()].to_owned(),
                    annotation.text.clone(),
                )
            })
            .collect();
        let expected: Vec<(String, String, String)> = list(case, "annotations")
            .iter()
            .map(|a| {
                (
                    field(a, "id").to_owned(),
                    field(a, "passage").to_owned(),
                    field(a, "text").to_owned(),
                )
            })
            .collect();
        assert_eq!(found, expected, "{name}");
        let orphans: Vec<&str> = read.orphans.iter().map(|o| o.id.as_str()).collect();
        let expected: Vec<&str> = list(case, "orphans")
            .iter()
            .map(|o| o.as_str().expect("identifiant"))
            .collect();
        assert_eq!(orphans, expected, "{name}");
    }
}
