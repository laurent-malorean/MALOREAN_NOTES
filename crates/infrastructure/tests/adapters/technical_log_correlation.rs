//! Le journal technique et l'identifiant de corrélation (fiche 0167) : les événements émis dans un span
//! `correlation` portent son numéro, et seulement lui ; la durée d'une opération lente est un nombre.

use infrastructure::{ALLOWED_SPAN_FIELDS, LogLimits};
use tempfile::TempDir;
use tracing::level_filters::LevelFilter;
use tracing_subscriber::Layer;
use tracing_subscriber::layer::SubscriberExt;

use crate::technical_log::{Moving, NOON, journal, lines_of, recording};

const DAY: &str = "malorean-2026-12-02.jsonl";

#[test]
fn the_only_field_kept_from_a_span_is_the_correlation() {
    assert_eq!(ALLOWED_SPAN_FIELDS, ["correlation"]);
}

#[test]
fn every_event_inside_a_correlation_span_carries_its_number() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::error_span!("correlation", correlation = 42_u64).in_scope(|| {
            tracing::warn!(target: "application::x", operation = "first", "premier");
            tracing::warn!(target: "infrastructure::y", operation = "second", "second");
        });
        tracing::warn!(operation = "outside", "hors de l'action de l'utilisateur");
    });
    let lines = lines_of(&dir, DAY);
    assert_eq!(lines.len(), 3);
    assert_eq!(lines[0]["correlation"], 42);
    assert_eq!(lines[1]["correlation"], 42);
    assert!(lines[2].get("correlation").is_none(), "{}", lines[2]);
}

#[test]
fn two_correlations_keep_their_own_numbers() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        for number in [1_u64, 2] {
            tracing::error_span!("correlation", correlation = number)
                .in_scope(|| tracing::warn!("un événement"));
        }
    });
    let lines = lines_of(&dir, DAY);
    assert_eq!(lines[0]["correlation"], 1);
    assert_eq!(lines[1]["correlation"], 2);
}

#[test]
fn an_inner_span_does_not_hide_the_correlation_of_its_parent() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::error_span!("correlation", correlation = 7_u64).in_scope(|| {
            tracing::error_span!("inner", detail = "x").in_scope(|| tracing::warn!("dedans"));
        });
    });
    assert_eq!(lines_of(&dir, DAY)[0]["correlation"], 7);
}

#[test]
fn a_span_field_other_than_the_correlation_is_never_written() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::error_span!(
            "correlation",
            title = "TITRE-SECRET",
            path = "notes/secret.md"
        )
        .in_scope(|| tracing::warn!("un événement"));
    });
    let line = &lines_of(&dir, DAY)[0];
    assert!(line.get("correlation").is_none(), "{line}");
    assert!(!line.to_string().contains("SECRET"), "{line}");
}

#[test]
fn a_correlation_that_is_not_a_number_is_never_written() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::error_span!("correlation", correlation = "TITRE-SECRET")
            .in_scope(|| tracing::warn!("un événement"));
    });
    let line = &lines_of(&dir, DAY)[0];
    assert!(line.get("correlation").is_none(), "{line}");
}

#[test]
fn the_correlation_survives_the_level_filter_of_the_log() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    // Même assemblage que l'application, au niveau le plus strict.
    let subscriber = tracing_subscriber::registry().with(
        log.layer()
            .with_filter(infrastructure::log_filter(LevelFilter::ERROR)),
    );
    application::testing::with_subscriber(subscriber, || {
        tracing::error_span!(target: "api::correlation", "correlation", correlation = 9_u64)
            .in_scope(|| tracing::error!(target: "api::x", "échec"));
    });
    assert_eq!(lines_of(&dir, DAY)[0]["correlation"], 9);
}

#[test]
fn a_duration_is_written_as_a_number_of_milliseconds() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(
            operation = "search-notes",
            result = "slow",
            duration_ms = 1500_u64,
            "opération lente"
        );
    });
    let line = &lines_of(&dir, DAY)[0];
    assert_eq!(line["duration_ms"], 1500);
    assert!(line["duration_ms"].is_u64());
}

#[test]
fn a_duration_that_is_not_a_number_is_never_written() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(duration_ms = "TITRE-SECRET", "opération lente");
        tracing::warn!(duration_ms = -5_i64, "durée négative");
    });
    let lines = lines_of(&dir, DAY);
    assert!(lines[0].get("duration_ms").is_none(), "{}", lines[0]);
    assert!(lines[1].get("duration_ms").is_none(), "{}", lines[1]);
}

#[test]
fn a_correlation_given_as_a_plain_integer_is_written() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::error_span!("correlation", correlation = 5).in_scope(|| tracing::warn!("un"));
        tracing::error_span!("correlation", correlation = -5).in_scope(|| tracing::warn!("deux"));
    });
    let lines = lines_of(&dir, DAY);
    assert_eq!(lines[0]["correlation"], 5);
    assert!(lines[1].get("correlation").is_none(), "{}", lines[1]);
}

#[test]
fn a_duration_given_as_a_plain_integer_is_written() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(duration_ms = 1500, "opération lente")
    });
    assert_eq!(lines_of(&dir, DAY)[0]["duration_ms"], 1500);
}
