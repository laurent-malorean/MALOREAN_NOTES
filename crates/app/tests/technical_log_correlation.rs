//! Une action de l'utilisateur se retrouve en entier dans le journal technique (fiche 0167) : avec
//! le vrai journal et la vraie couche, l'enregistrement d'une note dont l'index tombe en panne écrit
//! des événements de couches différentes (l'application, l'api), tous marqués du même numéro de
//! corrélation ; une autre action a un autre numéro ; rien de ce que l'utilisateur écrit n'y passe.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::collections::BTreeSet;
use std::fs;
use std::sync::Arc;
use std::time::Duration;

use api::{NoteOrderItem, Session};
use application::testing::{FlakyIndex, SteppingUptime};
use application::{IndexOpener, NoteIndex, StoreError, WorkspaceLocation, with_correlation};
use infrastructure::{
    FsWorkspaceOpener, JsonPreferences, LogLimits, SystemClock, TechnicalLog, log_filter,
};
use serde_json::Value;
use tempfile::TempDir;
use tracing::level_filters::LevelFilter;
use tracing_subscriber::Layer;
use tracing_subscriber::layer::SubscriberExt;

const CONTENT: &str = "CONTENU-SECRET-DE-NOTE";
const TITLE: &str = "titre-secret-de-note";

/// Ouvre toujours le même index, que le test peut mettre en panne.
#[derive(Debug)]
struct Shared(Arc<FlakyIndex>);

impl IndexOpener for Shared {
    fn open(&self, _: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
        Ok(self.0.clone())
    }
}

/// Les lignes du journal, dans l'ordre où elles ont été écrites.
fn lines(dir: &TempDir) -> Vec<Value> {
    let mut names: Vec<_> = fs::read_dir(dir.path().join("logs"))
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .collect();
    names.sort();
    names
        .iter()
        .flat_map(|name| {
            fs::read_to_string(name)
                .unwrap()
                .lines()
                .map(str::to_owned)
                .collect::<Vec<_>>()
        })
        .map(|line| serde_json::from_str(&line).unwrap())
        .collect()
}

fn of_operation<'a>(lines: &'a [Value], operation: &str) -> Vec<&'a Value> {
    lines
        .iter()
        .filter(|line| line["operation"] == operation)
        .collect()
}

/// Une session sur un espace d'une note, dont chaque opération mesurée dure 600 ms (l'enregistrement
/// dépasse son seuil de 500 ms, la recherche, à 1 s, non), et le vrai journal dans `dir`.
fn session_and_log(dir: &TempDir, index: &Arc<FlakyIndex>) -> (Session, TechnicalLog, String) {
    let notes = dir.path().join("notes");
    fs::create_dir(&notes).unwrap();
    fs::write(
        notes.join(format!("{TITLE}.md")),
        format!("# {TITLE}\n\n{CONTENT}\n"),
    )
    .unwrap();
    let session = Session::new(
        Arc::new(FsWorkspaceOpener),
        Arc::new(JsonPreferences::new(dir.path().join("preferences.json"))),
        Arc::new(SystemClock),
    )
    .with_indexes(Arc::new(Shared(Arc::clone(index))))
    .with_uptime(Arc::new(SteppingUptime::new(Duration::from_millis(600))));
    let log = TechnicalLog::default();
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    (session, log, notes.to_str().unwrap().to_owned())
}

#[test]
fn every_event_of_one_action_carries_the_same_number_across_layers() {
    let dir = TempDir::new().unwrap();
    let index = Arc::new(FlakyIndex::default());
    let (session, log, notes) = session_and_log(&dir, &index);
    let subscriber =
        tracing_subscriber::registry().with(log.layer().with_filter(log_filter(LevelFilter::INFO)));

    application::testing::with_subscriber(subscriber, || {
        session.add_workspace("Perso", &notes).unwrap();
        let read = session.read_note(&format!("{TITLE}.md")).unwrap();
        index.break_down(true);
        // Première action : l'enregistrement d'une note, pendant que l'index est en panne.
        with_correlation(|| {
            let text = format!("{}\n\nplus", read.content);
            session
                .save_note(&format!("{TITLE}.md"), &text, &read.fingerprint)
                .unwrap();
        });
        // Une recherche de 600 ms, sous son seuil d'une seconde : rien n'est écrit.
        with_correlation(|| {
            session.search_notes("mot", NoteOrderItem::Title).unwrap();
        });
        // Un événement hors de toute action.
        session.read_note("absente.md").unwrap_err();
    });

    let lines = lines(&dir);
    let followed = of_operation(&lines, "follow-index");
    let slow = of_operation(&lines, "save-note");
    assert!(!followed.is_empty(), "{lines:?}");
    assert_eq!(slow.len(), 1, "{lines:?}");
    // L'événement de l'application (l'index) et celui de l'api (la durée) viennent de couches
    // différentes et portent le même numéro.
    let components: BTreeSet<&str> = [followed[0], slow[0]]
        .iter()
        .map(|line| line["component"].as_str().unwrap())
        .collect();
    assert_eq!(components.len(), 2, "{components:?}");
    let number = slow[0]["correlation"].as_u64().unwrap();
    assert!(followed.iter().all(|line| line["correlation"] == number));
    assert_eq!(slow[0]["duration_ms"], 600);
    assert!(of_operation(&lines, "search-notes").is_empty(), "{lines:?}");
    // L'événement hors de toute action n'a pas de numéro.
    let outside = lines
        .iter()
        .find(|line| line["code"] == "erreurs-note-introuvable")
        .unwrap();
    assert!(outside.get("correlation").is_none(), "{outside}");
    let text = serde_json::to_string(&lines).unwrap();
    for forbidden in [CONTENT, TITLE] {
        assert!(!text.contains(forbidden), "{forbidden} est dans le journal");
    }
}

#[test]
fn two_successive_actions_are_told_apart_in_the_log() {
    let dir = TempDir::new().unwrap();
    let index = Arc::new(FlakyIndex::default());
    let session = Session::new(
        Arc::new(FsWorkspaceOpener),
        Arc::new(JsonPreferences::new(dir.path().join("preferences.json"))),
        Arc::new(SystemClock),
    )
    .with_indexes(Arc::new(Shared(index)));
    let log = TechnicalLog::default();
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    let subscriber =
        tracing_subscriber::registry().with(log.layer().with_filter(log_filter(LevelFilter::INFO)));
    application::testing::with_subscriber(subscriber, || {
        for _ in 0..2 {
            with_correlation(|| session.read_note("absente.md").unwrap_err());
        }
    });
    let lines = lines(&dir);
    let numbers: Vec<u64> = lines
        .iter()
        .filter(|line| line["code"] == "erreurs-aucun-espace-ouvert")
        .map(|line| line["correlation"].as_u64().unwrap())
        .collect();
    assert_eq!(numbers.len(), 2, "{lines:?}");
    assert_ne!(numbers[0], numbers[1]);
}
