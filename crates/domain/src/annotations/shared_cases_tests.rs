//! Les cas que Rust partage avec le faux des parcours de l'interface
//! (`ui/test-support/annotations-cases.json`, joué côté interface par
//! `ui/src/state/annotations-cases.test.ts`) : le faux (`ui/e2e/fake-annotations.ts`) lit une note
//! comme le domaine, ou l'un des deux tests échoue. Les cas d'écriture (`writes` : annoter,
//! modifier, supprimer) bornent de même les commandes d'écriture du faux
//! (`ui/e2e/fake-annotation-gestures.ts`, joué par `ui/src/state/annotation-gestures-cases.test.ts`).
//! Les cas de retraits (`removals` : plusieurs annotations retirées ensemble) bornent la réunion
//! des zones et des séparations que fait l'écran (`ui/src/state/annotation-marks.ts`, joué par
//! `ui/src/state/annotation-marks.test.ts`) : elle donne ce que donne la règle des retraits.

use serde_json::Value;

use super::removal::removed_zones;
use super::writing::applied;
use super::{
    Annotating, AnnotationChange, AnnotationId, AnnotationText, RefusedAnnotation, TextUnits,
    annotate, change_text, read_annotations, remove,
};
use crate::ContentType;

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

/// Le nombre dont les 4 chiffres en base 36 forment l'identifiant `id` : le tirage qui le donne.
fn draw_of(id: &str) -> u64 {
    id.trim_start_matches("a-").chars().fold(0, |number, c| {
        number * 36 + u64::from(c.to_digit(36).expect("chiffre en base 36"))
    })
}

/// Le code d'un refus, comme l'écran le reçoit (`notInOneBlock`).
fn code(refused: &RefusedAnnotation) -> String {
    let name = format!("{refused:?}");
    let mut chars = name.chars();
    let first = chars.next().expect("nom").to_ascii_lowercase();
    format!("{first}{}", chars.as_str())
}

/// Ce que donne un geste : le texte après ses changements, l'annotation existante, ou un refus.
#[derive(Debug, PartialEq, Eq)]
enum Played {
    Result(String),
    Existing(String),
    Refused(String),
}

fn outcome(content: &str, change: Result<AnnotationChange, RefusedAnnotation>) -> Played {
    match change {
        Ok(change) => Played::Result(applied(content, &change.changes)),
        Err(refused) => Played::Refused(code(&refused)),
    }
}

fn annotated(case: &Value, content: &str) -> Played {
    let units = TextUnits::new(content);
    let at = |name: &str| {
        let unit = usize::try_from(case[name].as_u64().expect(name)).expect(name);
        units.to_utf8(unit).expect(name)
    };
    let draw = draw_of(field(case, "id"));
    let annotating = AnnotationText::new(field(case, "remark")).and_then(|text| {
        annotate(
            content,
            ContentType::of(content),
            at("from")..at("to"),
            &text,
            || draw,
        )
    });
    match annotating {
        Ok(Annotating::Existing(id)) => Played::Existing(id.as_str().to_owned()),
        Ok(Annotating::Change(change)) => outcome(content, Ok(change)),
        Err(refused) => outcome(content, Err(refused)),
    }
}

/// Ce que donne le geste du cas.
fn played(case: &Value) -> Played {
    let content = field(case, "content");
    let id = || AnnotationId::parse(field(case, "id")).expect("identifiant");
    match field(case, "gesture") {
        "annotate" => annotated(case, content),
        "change" => outcome(
            content,
            AnnotationText::new(field(case, "remark"))
                .and_then(|text| change_text(content, &id(), &text)),
        ),
        "remove" => outcome(content, remove(content, &id())),
        other => panic!("geste inconnu : {other}"),
    }
}

/// Ce que le cas attend.
fn expected(case: &Value) -> Played {
    if let Some(result) = case["result"].as_str() {
        Played::Result(result.to_owned())
    } else if let Some(existing) = case["existing"].as_str() {
        Played::Existing(existing.to_owned())
    } else {
        Played::Refused(field(case, "refused").to_owned())
    }
}

#[test]
fn the_domain_writes_every_shared_case() {
    let shared: Value = serde_json::from_str(SHARED).expect("JSON valide");
    let cases = list(&shared, "writes");
    assert!(cases.len() >= 20);
    for case in cases {
        assert_eq!(played(case), expected(case), "{}", field(case, "name"));
    }
}

#[test]
fn a_draw_gives_back_its_identifier() {
    assert_eq!(draw_of("a-0001"), 1);
    assert_eq!(draw_of("a-0010"), 36);
    assert_eq!(draw_of("a-zzzz"), 36_u64.pow(4) - 1);
}

#[test]
fn the_domain_says_which_shared_contents_are_annotable() {
    let shared: Value = serde_json::from_str(SHARED).expect("JSON valide");
    let cases = list(&shared, "annotable");
    assert!(cases.len() >= 8);
    for case in cases {
        let content = field(case, "content");
        assert_eq!(
            ContentType::of(content).is_annotable(),
            case["annotable"].as_bool().expect("annotable"),
            "{}",
            field(case, "name")
        );
    }
}

/// `content` sans les annotations `ids`, retirées ensemble : leurs marques et ce que la règle des
/// retraits fait partir avec leurs définitions.
fn removed_together(content: &str, ids: &[&str]) -> String {
    let read = read_annotations(content);
    let removed: Vec<_> = read
        .annotations
        .iter()
        .filter(|annotation| ids.contains(&annotation.id.as_str()))
        .collect();
    assert_eq!(removed.len(), ids.len(), "{ids:?}");
    let lines: Vec<_> = removed.iter().map(|a| a.definition.clone()).collect();
    let mut zones = removed_zones(content, &read.definitions(), &lines);
    for annotation in &removed {
        zones.push(annotation.passage.opening.clone());
        zones.push(annotation.passage.closing.clone());
    }
    zones.sort_by_key(|zone| zone.start);
    let mut out = String::new();
    let mut kept = 0;
    for zone in zones {
        out.push_str(&content[kept..zone.start]);
        kept = zone.end;
    }
    out + &content[kept..]
}

#[test]
fn the_domain_removes_together_every_shared_case() {
    let shared: Value = serde_json::from_str(SHARED).expect("JSON valide");
    let cases = list(&shared, "removals");
    assert!(cases.len() >= 10);
    for case in cases {
        let ids: Vec<&str> = list(case, "removed")
            .iter()
            .map(|id| id.as_str().expect("identifiant"))
            .collect();
        assert_eq!(
            removed_together(field(case, "content"), &ids),
            field(case, "result"),
            "{}",
            field(case, "name")
        );
    }
}
