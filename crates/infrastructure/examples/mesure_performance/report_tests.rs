//! Le rapport, la référence chiffrée et les avertissements de la comparaison.

use std::collections::BTreeMap;

use super::*;
use crate::dataset::ClassInventory;
use crate::statistics::Summary;
use crate::timing::Observed;

fn ms(value: u64) -> Duration {
    Duration::from_millis(value)
}

fn summary(median: u64) -> Summary {
    Summary {
        count: 9,
        min: ms(median / 2),
        median: ms(median),
        p95: ms(median * 2),
        max: ms(median * 3),
    }
}

fn measurement(id: &str, cold: u64, warm: Option<u64>) -> Measurement {
    Measurement {
        id: id.to_owned(),
        label: format!("mesure {id}"),
        cold: summary(cold),
        warm: warm.map(summary),
        observed: Observed::results(1_234),
        load: (Some(1.5), Some(2.0)),
    }
}

fn conditions(load: Option<(f64, f64, f64)>) -> Conditions {
    Conditions {
        date: "2026-12-02 14:00".to_owned(),
        processor: "Apple M4".to_owned(),
        cores: "10".to_owned(),
        memory_gib: "32".to_owned(),
        system: "macOS 26".to_owned(),
        rustc: "rustc 1.100".to_owned(),
        cargo: "cargo 1.100".to_owned(),
        commit: "abc1234".to_owned(),
        dirty: true,
        profile: "release",
        load,
        busiest: vec![(97.4, "rustc".to_owned())],
    }
}

fn run(load: Option<(f64, f64, f64)>, measurements: Vec<Measurement>) -> Run {
    let mut classes = BTreeMap::new();
    classes.insert(
        SizeClass::Small,
        ClassInventory {
            count: 600,
            samples: vec![],
        },
    );
    let manifest = Manifest {
        notes: 1_000,
        crms: 1,
        folders: 40,
        attachments: 9,
        bytes: 4_800_000,
        classes,
        largest: ("a.md".to_owned(), 118_000),
        digest: String::new(),
    };
    let size = SizeRun {
        notes: 1_000,
        manifest,
        generation: ms(900),
        measurements,
        remarks: vec!["une remarque".to_owned()],
        load: (Some(1.0), Some(3.0)),
    };
    Run {
        conditions: conditions(load),
        seed: 42,
        sizes: vec![size],
    }
}

#[test]
fn durations_are_written_in_milliseconds_then_seconds_with_a_comma() {
    assert_eq!(format_duration(Duration::from_micros(420)), "0,42 ms");
    assert_eq!(format_duration(ms(12)), "12,00 ms");
    assert_eq!(format_duration(Duration::from_micros(1_500)), "1,50 ms");
    assert_eq!(format_duration(ms(999)), "999,00 ms");
    assert_eq!(format_duration(ms(1_000)), "1,00 s");
    assert_eq!(format_duration(ms(12_345)), "12,35 s");
}

#[test]
fn thousands_are_separated_by_a_space() {
    assert_eq!(thousands(0), "0");
    assert_eq!(thousands(999), "999");
    assert_eq!(thousands(1_000), "1 000");
    assert_eq!(thousands(10_000), "10 000");
    assert_eq!(thousands(1_234_567), "1 234 567");
}

#[test]
fn the_report_says_conditions_dataset_table_and_remarks() {
    let run = run(
        Some((1.0, 2.0, 3.0)),
        vec![measurement("a/b", 80, Some(10)), measurement("c", 50, None)],
    );
    let text = markdown(&run, &[]);
    for expected in [
        "# Mesure de performance",
        "Commit : abc1234 (fichiers modifiés non commités)",
        "Apple M4, 10 cœurs, 32 Gio",
        "Profil de compilation : release",
        "Charge de la machine au départ : 1,0 / 2,0 / 3,0",
        "rustc 97 %",
        "## Méthode",
        "## Espace de 1 000 notes",
        "1 000 notes (1 CRM",
        "4 800 Ko",
        "petite (200 à 900 o) : 600",
        "Charge de la machine pendant la série : 1,0 → 3,0",
        "| mesure a/b | 80,00 ms | 10,00 ms | 20,00 ms | 30,00 ms | 9 | 1 234 résultats | 1,5 → 2,0 |",
        "| mesure c | 50,00 ms | — | — | — | 0 | 1 234 résultats |",
        "- une remarque",
        "Aucun écart à signaler",
    ] {
        assert!(text.contains(expected), "manque : {expected}\n{text}");
    }
}

#[test]
fn warnings_are_listed_in_the_report() {
    let run = run(None, vec![measurement("a", 1, Some(1))]);
    let text = markdown(&run, &["trop lent".to_owned()]);
    assert!(text.contains("- Avertissement : trop lent"));
    assert!(text.contains("jamais bloquants"));
    assert!(text.contains("Charge de la machine au départ : inconnue"));
}

#[test]
fn the_reference_round_trips_with_the_typical_median() {
    let run = run(
        None,
        vec![measurement("a/b", 80, Some(10)), measurement("c", 50, None)],
    );
    let reference = parse_reference(&reference_json(&run)).unwrap();
    assert_eq!(reference.len(), 2);
    assert!((reference[&(1_000, "a/b".to_owned())] - 10.0).abs() < 1e-9);
    assert!((reference[&(1_000, "c".to_owned())] - 50.0).abs() < 1e-9);
    let json: Value = serde_json::from_str(&reference_json(&run)).unwrap();
    assert_eq!(json["commit"], "abc1234");
    assert_eq!(json["graine"], 42);
    assert_eq!(json["mesures"][0]["froid_ms"], 80.0);
    assert_eq!(json["mesures"][0]["p95_ms"], 20.0);
    assert_eq!(json["mesures"][1]["p95_ms"], Value::Null);
}

#[test]
fn a_broken_reference_is_refused_with_a_reason() {
    assert!(
        parse_reference("pas du json")
            .unwrap_err()
            .contains("illisible")
    );
    assert!(parse_reference("{}").unwrap_err().contains("mesures"));
    assert!(
        parse_reference("{\"mesures\": [{\"id\": \"a\"}]}")
            .unwrap_err()
            .contains("incomplète")
    );
}

fn reference_of(median: f64) -> Reference {
    Reference::from([((1_000, "a".to_owned()), median)])
}

#[test]
fn a_big_and_noticeable_slowdown_is_warned_about() {
    let run = run(Some((1.0, 1.0, 1.0)), vec![measurement("a", 1, Some(100))]);
    let found = warnings(&run, &reference_of(50.0));
    assert_eq!(found.len(), 1);
    assert!(
        found[0].contains(
            "mesure a (1 000 notes) : 100,00 ms contre 50,00 ms dans la référence (×2,0)"
        ),
        "{found:?}"
    );
}

#[test]
fn a_small_ratio_or_a_small_gap_or_a_speedup_is_not_warned_about() {
    let calm = Some((1.0, 1.0, 1.0));
    // ×1,4 : sous le rapport.
    assert!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(70))]),
            &reference_of(50.0)
        )
        .is_empty()
    );
    // ×2 mais 4 ms d'écart : du bruit.
    assert!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(8))]),
            &reference_of(4.0)
        )
        .is_empty()
    );
    // Plus rapide.
    assert!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(10))]),
            &reference_of(50.0)
        )
        .is_empty()
    );
    // Une mesure absente de la référence.
    assert!(
        warnings(
            &run(calm, vec![measurement("z", 1, Some(1_000))]),
            &reference_of(1.0)
        )
        .is_empty()
    );
}

#[test]
fn exactly_the_ratio_and_the_gap_is_not_yet_a_warning() {
    let calm = Some((1.0, 1.0, 1.0));
    // 75 contre 50 : exactement ×1,5 ; 10 contre 5 : ×2 mais exactement 5 ms d'écart.
    assert!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(75))]),
            &reference_of(50.0)
        )
        .is_empty()
    );
    assert!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(10))]),
            &reference_of(5.0)
        )
        .is_empty()
    );
    assert_eq!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(76))]),
            &reference_of(50.0)
        )
        .len(),
        1
    );
    assert_eq!(
        warnings(
            &run(calm, vec![measurement("a", 1, Some(11))]),
            &reference_of(5.0)
        )
        .len(),
        1
    );
}

#[test]
fn a_busy_machine_is_flagged() {
    let found = warnings(&run(Some((8.0, 5.0, 3.0)), vec![]), &Reference::new());
    assert_eq!(found.len(), 1);
    assert!(
        found[0].contains("(8,0) est élevée pour 10 cœurs"),
        "{found:?}"
    );
    assert!(warnings(&run(Some((7.0, 5.0, 3.0)), vec![]), &Reference::new()).is_empty());
}
