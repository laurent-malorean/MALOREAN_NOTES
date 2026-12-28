//! Le diagnostic local ne contient rien de personnel (fiche 0169) : un jeu de données piégé (titres,
//! contenus, noms de dossiers, chemin du dossier personnel, jetons, adresse électronique, terme
//! cherché, une ligne du journal falsifiée qui en cite), joué avec de vrais adaptateurs (vrai
//! dossier, vraies préférences, vrai journal, vraies vérifications), et aucun de ces pièges ne doit
//! apparaître dans le texte du diagnostic. Ce qui doit y être (version, commit, états, raisons,
//! lignes du journal) y est.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::sync::Arc;

use api::{AppBuildItem, NoteOrderItem, Session};
use application::testing::FlakyIndex;
use application::{Clock, HealthProbes, IndexOpener, NoteIndex, StoreError, WorkspaceLocation};
use infrastructure::{
    FsWorkspaceOpener, JsonPreferences, LogLimits, SystemClock, SystemProbes, TechnicalLog,
    log_filter,
};
use tempfile::TempDir;
use tracing::level_filters::LevelFilter;
use tracing_subscriber::Layer;
use tracing_subscriber::layer::SubscriberExt;

const CONTENT: &str = "CONTENU-SECRET-DE-NOTE";
const TITLE: &str = "titre-secret-de-note";
const SEARCH: &str = "TERME-CHERCHE-SECRET";
const TOKEN: &str = "ghp_JETON1234567890SECRETGITHUB";
const API_KEY: &str = "sk-ant-api03-CLE-SECRETE-DE-LIA";
const HOME_NAME: &str = "laurent-dupont";
const FOLDER_NAME: &str = "Mon Journal Intime Perso";
const WORKSPACE_NAME: &str = "Espace-Prive-Secret";
const EMAIL: &str = "laurent.dupont@exemple.fr";
const QUOTED_TITLE: &str = "Plan de divorce";

/// Ouvre toujours le même index, que le test peut mettre en panne.
#[derive(Debug)]
struct Shared(Arc<FlakyIndex>);

impl IndexOpener for Shared {
    fn open(&self, _: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
        Ok(self.0.clone())
    }
}

/// Les pièges, tels qu'un diagnostic ne doit jamais les montrer.
fn traps(home: &str, notes: &str) -> Vec<String> {
    [
        CONTENT,
        TITLE,
        SEARCH,
        TOKEN,
        API_KEY,
        HOME_NAME,
        FOLDER_NAME,
        WORKSPACE_NAME,
        EMAIL,
        QUOTED_TITLE,
        "preferences.json",
        "connection-key",
        home,
        notes,
        "/Users/",
    ]
    .map(str::to_owned)
    .to_vec()
}

/// Une ligne qu'une version plus ancienne, ou une main, a laissée dans le journal : champs hors liste,
/// chemins, titres, jetons, adresse.
fn tampered_lines(home: &str) -> String {
    [
        format!(
            r#"{{"ts":"2026-12-04T10:00:00.000Z","level":"ERROR","component":"api","operation":"save-note","title":"{TITLE}","path":"{home}/{FOLDER_NAME}/{TITLE}.md","message":"échec"}}"#
        ),
        format!(
            r#"{{"ts":"2026-12-04T10:00:01.000Z","level":"WARN","component":"api","cause":"écriture de {TITLE}.md dans {home}/{FOLDER_NAME} avec {TOKEN} et {API_KEY} par {EMAIL} pour « {QUOTED_TITLE} »","message":"« {QUOTED_TITLE} » absent"}}"#
        ),
        format!(
            r#"{{"ts":"2026-12-04T10:00:02.000Z","level":"INFO","component":"{home}","operation":"{TOKEN}","result":"{QUOTED_TITLE}","code":"{CONTENT}","version":"{home}","correlation":"{TOKEN}","duration_ms":"{CONTENT}","message":"« {SEARCH} »"}}"#
        ),
        format!("ligne illisible {home}/{FOLDER_NAME} {TOKEN}"),
    ]
    .join("\n")
}

/// Deux jours avant aujourd'hui (date locale de l'horloge réelle ; deux jours plutôt qu'un, pour rester avant le jour UTC
/// qui nomme les fichiers du journal) : un fichier daté en dur vieillit et finit supprimé par la rétention du journal
/// (14 jours), le test ne verrait plus ses pièges.
fn two_days_ago() -> jiff::civil::Date {
    let today: jiff::civil::Date = SystemClock.now().iso()[..10].parse().unwrap();
    today.checked_sub(jiff::Span::new().days(2)).unwrap()
}

/// La session sur un vrai dossier d'une note, de vraies préférences et un vrai journal.
struct World {
    _dir: TempDir,
    session: Session,
    log: TechnicalLog,
    index: Arc<FlakyIndex>,
    home: String,
    notes: String,
}

fn world() -> World {
    let dir = TempDir::new().unwrap();
    let home = dir.path().join(HOME_NAME);
    let notes = home.join(FOLDER_NAME);
    fs::create_dir_all(&notes).unwrap();
    fs::write(
        notes.join(format!("{TITLE}.md")),
        format!("# {TITLE}\n\n{CONTENT}\n"),
    )
    .unwrap();
    let log = TechnicalLog::default();
    let logs = home.join("logs");
    log.attach(logs.clone(), LogLimits::default()).unwrap();
    let home_text = home.to_str().unwrap().to_owned();
    fs::write(
        logs.join(format!("malorean-{}.jsonl", two_days_ago())),
        tampered_lines(&home_text) + "\n",
    )
    .unwrap();
    let probes = Arc::new(SystemProbes::new(log.clone()));
    let index = Arc::new(FlakyIndex::default());
    let session = Session::new(
        Arc::new(FsWorkspaceOpener),
        Arc::new(JsonPreferences::new(home.join("preferences.json"))),
        Arc::new(SystemClock),
    )
    .with_indexes(Arc::new(Shared(Arc::clone(&index))))
    .with_health_probes(probes as Arc<dyn HealthProbes>);
    World {
        notes: notes.to_str().unwrap().to_owned(),
        _dir: dir,
        session,
        log,
        index,
        home: home_text,
    }
}

/// Des opérations réelles, chargées de pièges, dont une panne d'index : le journal en garde des lignes.
fn play(world: &World) {
    let session = &world.session;
    session.add_workspace(WORKSPACE_NAME, &world.notes).unwrap();
    let read = session.read_note(&format!("{TITLE}.md")).unwrap();
    session.read_note(&format!("{CONTENT}.md")).unwrap_err();
    session.search_notes(SEARCH, NoteOrderItem::Title).unwrap();
    world.index.break_down(true);
    let text = format!("{}\n\n{CONTENT} encore", read.content);
    session
        .save_note(&format!("{TITLE}.md"), &text, &read.fingerprint)
        .unwrap();
}

fn build() -> AppBuildItem {
    AppBuildItem::new("1.2.3", Some("0123456789ab"), false)
}

#[test]
fn nothing_personal_reaches_the_diagnostic() {
    let world = world();
    // Le vrai journal du monde : il reçoit les lignes jouées ci-dessous, que le diagnostic relit.
    let subscriber = tracing_subscriber::registry().with(
        world
            .log
            .layer()
            .with_filter(log_filter(LevelFilter::DEBUG)),
    );
    application::testing::with_subscriber(subscriber, || play(&world));

    let text = world.session.diagnostic(&build());

    for trap in traps(&world.home, &world.notes) {
        assert!(!text.contains(&trap), "« {trap} » apparaît :\n{text}");
    }
    for told in [
        "version: 1.2.3\n",
        "commit: 0123456789ab\n",
        "  notes-index: degraded (index-to-rebuild)\n",
        "  technical-log: operational (log-writable)\n",
        "  workspaces: 1\n",
        "crash-reports: macOS keeps them in ~/Library/Logs/DiagnosticReports (not read)",
        "operation=follow-index",
        "WARN api",
    ] {
        assert!(text.contains(told), "{told} manque :\n{text}");
    }
    assert!(text.contains("lines-not-recognised: 1\n"), "{text}");
}
