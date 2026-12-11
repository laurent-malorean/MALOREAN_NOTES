//! Le journal technique (fiche 0153) : une ligne JSON par événement, des fichiers par jour et par
//! taille, des bornes de conservation, et jamais un contenu confié à une opération.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::sync::{Arc, Mutex};

use domain::diagnostic;
use infrastructure::{
    ALLOWED_FIELDS, DEFAULT_LEVEL, LogLimits, LogTime, TechnicalLog, level_named, log_filter,
};
use jiff::Timestamp;
use serde_json::Value;
use tempfile::TempDir;
use tracing::level_filters::LevelFilter;
use tracing_subscriber::Layer;
use tracing_subscriber::layer::SubscriberExt;

/// Une heure que le test fait avancer.
#[derive(Debug)]
pub(crate) struct Moving(Mutex<Timestamp>);

impl Moving {
    pub(crate) fn at(text: &str) -> Arc<Self> {
        Arc::new(Self(Mutex::new(text.parse().unwrap())))
    }

    pub(crate) fn set(&self, text: &str) {
        *self.0.lock().unwrap() = text.parse().unwrap();
    }
}

impl LogTime for Moving {
    fn now(&self) -> Timestamp {
        *self.0.lock().unwrap()
    }
}

pub(crate) const NOON: &str = "2026-12-02T12:30:45.123456Z";

pub(crate) fn journal(dir: &TempDir, time: &Arc<Moving>, limits: LogLimits) -> TechnicalLog {
    let log = TechnicalLog::with_time(Arc::clone(time) as Arc<dyn LogTime>);
    log.attach(dir.path().join("logs"), limits).unwrap();
    log
}

/// Joue `events` sous une couche qui écrit dans `log`.
pub(crate) fn recording(log: &TechnicalLog, events: impl FnOnce()) {
    let subscriber = tracing_subscriber::registry().with(log.layer());
    application::testing::with_subscriber(subscriber, events);
}

pub(crate) fn names(dir: &TempDir) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir.path().join("logs"))
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

pub(crate) fn lines_of(dir: &TempDir, name: &str) -> Vec<Value> {
    fs::read_to_string(dir.path().join("logs").join(name))
        .unwrap()
        .lines()
        .map(|line| serde_json::from_str(line).unwrap())
        .collect()
}

pub(crate) fn everything(dir: &TempDir) -> String {
    names(dir)
        .iter()
        .map(|name| fs::read_to_string(dir.path().join("logs").join(name)).unwrap())
        .collect()
}

pub(crate) fn put(dir: &TempDir, name: &str, size: usize) {
    fs::write(dir.path().join("logs").join(name), vec![b'x'; size]).unwrap();
}

#[test]
fn an_event_is_one_json_line_with_its_allowed_fields() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(
            operation = "read-preferences",
            result = "set-aside",
            code = "erreurs-stockage-indisponible",
            cause = "Permission denied (os error 13)",
            version = "0.1.0",
            "préférences illisibles, mises de côté"
        );
    });
    assert_eq!(names(&dir), ["malorean-2026-12-02.jsonl"]);
    let lines = lines_of(&dir, "malorean-2026-12-02.jsonl");
    assert_eq!(lines.len(), 1);
    let line = &lines[0];
    assert!(
        line["component"]
            .as_str()
            .unwrap()
            .contains("technical_log")
    );
    for (key, expected) in [
        ("ts", "2026-12-02T12:30:45.123Z"),
        ("level", "WARN"),
        ("operation", "read-preferences"),
        ("result", "set-aside"),
        ("code", "erreurs-stockage-indisponible"),
        ("cause", "Permission denied (os error 13)"),
        ("version", "0.1.0"),
        ("message", "préférences illisibles, mises de côté"),
    ] {
        assert_eq!(line[key], expected, "{key}");
    }
}

#[test]
fn an_event_without_optional_fields_writes_only_what_it_has() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || tracing::error!("démarrage impossible"));
    let line = &lines_of(&dir, "malorean-2026-12-02.jsonl")[0];
    let keys: Vec<&str> = line
        .as_object()
        .unwrap()
        .keys()
        .map(String::as_str)
        .collect();
    assert_eq!(keys.len(), 4);
    for key in ["ts", "level", "component", "message"] {
        assert!(keys.contains(&key), "{key}");
    }
    assert_eq!(line["level"], "ERROR");
}

#[test]
fn every_allowed_field_passes_and_a_field_that_is_not_allowed_is_dropped() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(
            operation = "save-note",
            result = "refused",
            code = "erreurs-stockage-indisponible",
            cause = "Permission denied (os error 13)",
            version = "0.1.0",
            duration_ms = 1500_u64,
            note = "autre champ",
            count = 3_u64,
            "enregistrement refusé"
        );
    });
    let raw = everything(&dir);
    let line = &lines_of(&dir, "malorean-2026-12-02.jsonl")[0];
    let mut written: Vec<&str> = line
        .as_object()
        .unwrap()
        .keys()
        .map(String::as_str)
        .filter(|key| !["ts", "level", "component", "message"].contains(key))
        .collect();
    let mut allowed = ALLOWED_FIELDS.to_vec();
    written.sort_unstable();
    allowed.sort_unstable();
    assert_eq!(written, allowed);
    assert_eq!(line["duration_ms"], 1500);
    assert_eq!(line["operation"], "save-note");
    // Les champs permis s'écrivent dans l'ordre de la liste, entre le module et le message.
    let positions: Vec<usize> = [
        "\"component\"",
        "\"operation\"",
        "\"result\"",
        "\"code\"",
        "\"cause\"",
        "\"version\"",
        "\"duration_ms\"",
        "\"message\"",
    ]
    .iter()
    .map(|key| raw.find(key).unwrap())
    .collect();
    assert!(positions.is_sorted(), "{raw}");
    assert!(!raw.contains("autre champ"));
}

#[test]
fn a_number_given_to_a_text_field_or_a_text_given_to_the_duration_is_ignored() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(
            operation = 7_u64,
            duration_ms = "TEXTE-LIBRE",
            "valeurs de mauvais type"
        );
    });
    let line = &lines_of(&dir, "malorean-2026-12-02.jsonl")[0];
    assert!(line.get("operation").is_none());
    assert!(line.get("duration_ms").is_none());
    assert!(!everything(&dir).contains("TEXTE-LIBRE"));
}

#[test]
fn a_note_content_or_a_secret_given_to_an_operation_never_reaches_the_file() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    let content = "CONTENU-SECRET-DE-NOTE";
    let token = "ghp_JETON-SECRET";
    let search = "TERME-CHERCHE";
    recording(&log, || {
        tracing::warn!(
            operation = "save-note",
            content,
            token = %token,
            search = ?search,
            body = %content,
            "enregistrement refusé"
        );
        tracing::error!(note = content, key = token, "échec");
    });
    let written = everything(&dir);
    assert!(written.contains("save-note"));
    for forbidden in [content, token, search] {
        assert!(
            !written.contains(forbidden),
            "{forbidden} est dans le journal"
        );
    }
}

#[test]
fn a_word_that_looks_like_a_path_is_replaced() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || {
        tracing::warn!(
            cause = "No such file: /Users/moi/Notes/Banque/mot de passe.md (os error 2)",
            "échec"
        );
    });
    let cause = lines_of(&dir, "malorean-2026-12-02.jsonl")[0]["cause"]
        .as_str()
        .unwrap()
        .to_owned();
    assert_eq!(cause, "No such file: <path>");
}

/// Le journal expurge par la règle du domaine, la seule (celle du diagnostic) : tout ce que la
/// copie de l'infrastructure retirait (chemin, ligne unique, coupure) l'est encore,
/// et ce qu'elle laissait passer (adresse, jeton, nom de fichier, texte cité) ne passe plus.
#[test]
fn a_value_is_scrubbed_by_the_rule_of_the_domain() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    let values = [
        "lecture C:\\Users\\moi refusée",
        "envoi à laurent@example.com refusé",
        "jeton sk-abcdef refusé",
        "lecture de journal.md refusée",
        "note « Mon journal intime » absente",
        "ligne\nsuivante",
    ];
    recording(&log, || {
        for value in values {
            tracing::warn!(cause = value, "échec");
        }
    });
    let lines = lines_of(&dir, "malorean-2026-12-02.jsonl");
    for (line, value) in lines.iter().zip(values) {
        assert_eq!(line["cause"], diagnostic::scrub_text(value), "{value}");
    }
    assert_eq!(lines[0]["cause"], "lecture <path>");
    assert_eq!(lines[1]["cause"], "envoi à <address> refusé");
    assert_eq!(lines[2]["cause"], "jeton <secret> refusé");
    assert_eq!(lines[3]["cause"], "lecture de <file> refusée");
    assert_eq!(lines[4]["cause"], "note <text> absente");
    assert_eq!(lines[5]["cause"], "ligne suivante");
}

#[test]
fn a_value_is_one_line_and_is_cut_when_too_long() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    let long = "é".repeat(400);
    recording(&log, || {
        tracing::warn!(cause = "première\nseconde", "court");
        tracing::warn!(cause = %long, "long");
    });
    let lines = lines_of(&dir, "malorean-2026-12-02.jsonl");
    assert_eq!(lines[0]["cause"], "première seconde");
    let cut = lines[1]["cause"].as_str().unwrap();
    assert_eq!(cut.chars().count(), 301);
    assert!(cut.ends_with('…'));
}

#[test]
fn the_exact_length_limit_is_kept_whole() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    let exact = "é".repeat(300);
    recording(&log, || tracing::warn!(cause = %exact, "pile"));
    let cause = &lines_of(&dir, "malorean-2026-12-02.jsonl")[0]["cause"];
    assert_eq!(cause.as_str().unwrap(), exact);
}

#[test]
fn nothing_is_written_before_the_log_is_attached() {
    let dir = TempDir::new().unwrap();
    let log = TechnicalLog::with_time(Moving::at(NOON));
    assert_eq!(log.folder(), None);
    recording(&log, || tracing::error!("trop tôt"));
    assert!(!dir.path().join("logs").exists());
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    assert_eq!(log.folder(), Some(dir.path().join("logs")));
    assert!(names(&dir).is_empty());
}

#[test]
fn a_folder_that_cannot_be_created_leaves_the_log_silent() {
    let dir = TempDir::new().unwrap();
    fs::write(dir.path().join("logs"), "un fichier").unwrap();
    let log = TechnicalLog::with_time(Moving::at(NOON));
    assert!(
        log.attach(dir.path().join("logs"), LogLimits::default())
            .is_err()
    );
    assert_eq!(log.folder(), None);
    recording(&log, || tracing::error!("muet"));
}

#[test]
fn a_new_day_starts_a_new_file() {
    let dir = TempDir::new().unwrap();
    let time = Moving::at("2026-12-02T23:59:59Z");
    let log = journal(&dir, &time, LogLimits::default());
    recording(&log, || {
        tracing::warn!("avant minuit");
        time.set("2026-12-03T00:00:01Z");
        tracing::warn!("après minuit");
    });
    assert_eq!(
        names(&dir),
        ["malorean-2026-12-02.jsonl", "malorean-2026-12-03.jsonl"]
    );
    assert_eq!(
        lines_of(&dir, "malorean-2026-12-03.jsonl")[0]["message"],
        "après minuit"
    );
}

#[test]
fn a_restart_the_same_day_continues_the_same_file() {
    let dir = TempDir::new().unwrap();
    let time = Moving::at(NOON);
    let first = journal(&dir, &time, LogLimits::default());
    recording(&first, || tracing::warn!("un"));
    let second = journal(&dir, &time, LogLimits::default());
    recording(&second, || tracing::warn!("deux"));
    assert_eq!(names(&dir), ["malorean-2026-12-02.jsonl"]);
    assert_eq!(lines_of(&dir, "malorean-2026-12-02.jsonl").len(), 2);
}

#[test]
fn a_file_that_would_grow_too_big_gives_way_to_the_next_one() {
    let dir = TempDir::new().unwrap();
    let limits = LogLimits {
        file_bytes: 400,
        ..LogLimits::default()
    };
    let log = journal(&dir, &Moving::at(NOON), limits);
    recording(&log, || {
        for number in 0..12 {
            tracing::warn!(cause = "x".repeat(40), "ligne {number}");
        }
    });
    let files = names(&dir);
    assert!(files.len() >= 3, "{files:?}");
    assert!(files.contains(&"malorean-2026-12-02.jsonl".to_owned()));
    assert!(files.contains(&"malorean-2026-12-02.2.jsonl".to_owned()));
    for file in &files {
        let size = fs::metadata(dir.path().join("logs").join(file))
            .unwrap()
            .len();
        assert!(size <= 400, "{file} : {size}");
    }
    let total: usize = files.iter().map(|file| lines_of(&dir, file).len()).sum();
    assert_eq!(total, 12);
}

#[test]
fn a_line_longer_than_the_limit_is_still_written_alone_in_its_file() {
    let dir = TempDir::new().unwrap();
    let limits = LogLimits {
        file_bytes: 50,
        ..LogLimits::default()
    };
    let log = journal(&dir, &Moving::at(NOON), limits);
    recording(&log, || {
        tracing::warn!("une ligne bien plus longue que la limite de cinquante octets");
        tracing::warn!("seconde ligne bien plus longue que la limite de cinquante octets");
    });
    assert_eq!(
        names(&dir),
        ["malorean-2026-12-02.2.jsonl", "malorean-2026-12-02.jsonl"]
    );
}

#[test]
fn a_restart_reuses_the_last_file_of_the_day_only_if_it_has_room() {
    let dir = TempDir::new().unwrap();
    let limits = LogLimits {
        file_bytes: 300,
        ..LogLimits::default()
    };
    let time = Moving::at(NOON);
    let first = journal(&dir, &time, limits);
    recording(&first, || tracing::warn!("un"));
    put(&dir, "malorean-2026-12-02.jsonl", 299);
    let second = journal(&dir, &time, limits);
    recording(&second, || tracing::warn!("deux"));
    assert_eq!(
        names(&dir),
        ["malorean-2026-12-02.2.jsonl", "malorean-2026-12-02.jsonl"]
    );
}

#[test]
fn files_older_than_the_kept_days_are_removed_and_other_files_are_never_touched() {
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("logs")).unwrap();
    // Le 02/12, 14 jours gardés : du 19/11 au 02/12.
    put(&dir, "malorean-2026-11-18.jsonl", 10);
    put(&dir, "malorean-2026-11-18.3.jsonl", 10);
    put(&dir, "malorean-2026-11-19.jsonl", 10);
    put(&dir, "malorean-2026-12-01.jsonl", 10);
    put(&dir, "notes-perso.txt", 10);
    put(&dir, "malorean-hier.jsonl", 10);
    put(&dir, "malorean-2026-11-01.0.jsonl", 10);
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || tracing::warn!("aujourd'hui"));
    assert_eq!(
        names(&dir),
        [
            "malorean-2026-11-01.0.jsonl",
            "malorean-2026-11-19.jsonl",
            "malorean-2026-12-01.jsonl",
            "malorean-2026-12-02.jsonl",
            "malorean-hier.jsonl",
            "notes-perso.txt"
        ]
    );
}

#[test]
fn a_single_kept_day_keeps_only_today() {
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("logs")).unwrap();
    put(&dir, "malorean-2026-12-01.jsonl", 10);
    let limits = LogLimits {
        days: 1,
        ..LogLimits::default()
    };
    let log = journal(&dir, &Moving::at(NOON), limits);
    recording(&log, || tracing::warn!("aujourd'hui"));
    assert_eq!(names(&dir), ["malorean-2026-12-02.jsonl"]);
    let none = LogLimits {
        days: 0,
        ..LogLimits::default()
    };
    let again = journal(&dir, &Moving::at(NOON), none);
    recording(&again, || tracing::warn!("encore"));
    assert_eq!(names(&dir), ["malorean-2026-12-02.jsonl"]);
}

#[test]
fn the_oldest_files_go_first_when_the_folder_grows_too_big() {
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("logs")).unwrap();
    put(&dir, "malorean-2026-11-30.jsonl", 400);
    put(&dir, "malorean-2026-12-01.jsonl", 400);
    put(&dir, "malorean-2026-12-01.2.jsonl", 400);
    let limits = LogLimits {
        folder_bytes: 1000,
        ..LogLimits::default()
    };
    let log = journal(&dir, &Moving::at(NOON), limits);
    assert_eq!(
        names(&dir),
        ["malorean-2026-12-01.2.jsonl", "malorean-2026-12-01.jsonl"]
    );
    recording(&log, || tracing::warn!("aujourd'hui"));
    // 800 octets gardés et une courte ligne : sous la limite, rien de plus ne part.
    assert_eq!(
        names(&dir),
        [
            "malorean-2026-12-01.2.jsonl",
            "malorean-2026-12-01.jsonl",
            "malorean-2026-12-02.jsonl"
        ]
    );
}

#[test]
fn the_current_file_is_never_removed_even_when_alone_over_the_limit() {
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("logs")).unwrap();
    put(&dir, "malorean-2026-12-02.jsonl", 500);
    let limits = LogLimits {
        folder_bytes: 100,
        ..LogLimits::default()
    };
    journal(&dir, &Moving::at(NOON), limits);
    assert_eq!(names(&dir), ["malorean-2026-12-02.jsonl"]);
}

#[test]
fn the_files_belong_to_the_user_alone() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    recording(&log, || tracing::warn!("privé"));
    let folder = dir.path().join("logs");
    let mode = |path: &Path| fs::metadata(path).unwrap().permissions().mode() & 0o777;
    assert_eq!(mode(&folder), 0o700);
    assert_eq!(mode(&folder.join("malorean-2026-12-02.jsonl")), 0o600);
}

#[test]
fn the_level_is_chosen_by_name_and_defaults_to_information() {
    assert_eq!(DEFAULT_LEVEL, LevelFilter::INFO);
    assert_eq!(level_named(None), LevelFilter::INFO);
    assert_eq!(level_named(Some("nimporte")), LevelFilter::INFO);
    assert_eq!(level_named(Some("info")), LevelFilter::INFO);
    assert_eq!(level_named(Some("ERROR")), LevelFilter::ERROR);
    assert_eq!(level_named(Some("Warn")), LevelFilter::WARN);
    assert_eq!(level_named(Some("debug")), LevelFilter::DEBUG);
}

#[test]
fn the_filter_keeps_the_applications_events_at_the_level_and_the_others_from_warnings() {
    let dir = TempDir::new().unwrap();
    let log = journal(&dir, &Moving::at(NOON), LogLimits::default());
    let subscriber =
        tracing_subscriber::registry().with(log.layer().with_filter(log_filter(LevelFilter::INFO)));
    application::testing::with_subscriber(subscriber, || {
        tracing::debug!(target: "infrastructure::x", "trop détaillé");
        tracing::info!(target: "infrastructure::x", "gardé");
        tracing::info!(target: "hyper::client", "bruit d'une dépendance");
        tracing::warn!(target: "hyper::client", "avertissement d'une dépendance");
    });
    let messages: Vec<String> = lines_of(&dir, "malorean-2026-12-02.jsonl")
        .iter()
        .map(|line| line["message"].as_str().unwrap().to_owned())
        .collect();
    assert_eq!(messages, ["gardé", "avertissement d'une dépendance"]);
}

#[test]
fn the_real_clock_gives_a_current_date() {
    let dir = TempDir::new().unwrap();
    let log = TechnicalLog::default();
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    recording(&log, || tracing::warn!("maintenant"));
    let name = names(&dir).remove(0);
    assert!(name.starts_with("malorean-20"), "{name}");
}
