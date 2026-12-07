//! Le journal technique ne contient jamais ce que l'utilisateur écrit ni les secrets (fiche 0153) :
//! des opérations réelles (vrai dossier, vraies préférences, vrai journal) échouent ou sont
//! refusées devant un contenu de note, un titre, un terme cherché et un secret, et rien de cela
//! n'apparaît dans les fichiers du journal ; ce qui doit y être (le code de l'erreur, l'opération)
//! y est.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::sync::Arc;

use api::{NoteOrderItem, Session};
use application::testing::FlakyIndex;
use application::{IndexOpener, NoteIndex, StoreError, WorkspaceLocation};
use infrastructure::{
    FsWorkspaceOpener, JsonPreferences, LogLimits, SystemClock, TechnicalLog, log_filter,
};
use tempfile::TempDir;
use tracing::level_filters::LevelFilter;
use tracing_subscriber::Layer;
use tracing_subscriber::layer::SubscriberExt;

const CONTENT: &str = "CONTENU-SECRET-DE-NOTE";
const TITLE: &str = "titre-secret-de-note";
const SEARCH: &str = "TERME-CHERCHE-SECRET";
const TOKEN: &str = "JETON-SECRET-GITHUB";

/// Ouvre toujours le même index, que le test peut mettre en panne.
#[derive(Debug)]
struct Shared(Arc<FlakyIndex>);

impl IndexOpener for Shared {
    fn open(&self, _: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
        Ok(self.0.clone())
    }
}

/// Tout ce que le journal a écrit.
fn written(dir: &TempDir) -> String {
    fs::read_dir(dir.path().join("logs"))
        .unwrap()
        .map(|entry| fs::read_to_string(entry.unwrap().path()).unwrap())
        .collect()
}

/// Un espace de travail d'une note et des préférences abîmées qui citent un secret : le fichier est mis de côté.
fn session_in(dir: &TempDir, index: &Arc<FlakyIndex>) -> (Session, String) {
    let notes = dir.path().join("notes");
    fs::create_dir(&notes).unwrap();
    fs::write(
        notes.join(format!("{TITLE}.md")),
        format!("# {TITLE}\n\n{CONTENT}\n"),
    )
    .unwrap();
    let preferences = dir.path().join("preferences.json");
    fs::write(&preferences, format!(r#"{{"workspaces": "{TOKEN}"}}"#)).unwrap();
    let session = Session::new(
        Arc::new(FsWorkspaceOpener),
        Arc::new(JsonPreferences::new(preferences)),
        Arc::new(SystemClock),
    )
    .with_indexes(Arc::new(Shared(Arc::clone(index))));
    (session, notes.to_str().unwrap().to_owned())
}

/// Des opérations qui réussissent, sont refusées ou échouent, toutes chargées de contenu et de secrets.
fn play(session: &Session, notes: &str, index: &FlakyIndex) {
    session.add_workspace("Perso", notes).unwrap();
    let read = session.read_note(&format!("{TITLE}.md")).unwrap();
    // Un refus : la note n'existe pas.
    session.read_note(&format!("{CONTENT}.md")).unwrap_err();
    // Un échec : l'empreinte n'est pas valable.
    session
        .save_note(&format!("{TITLE}.md"), CONTENT, TOKEN)
        .unwrap_err();
    session.search_notes(SEARCH, NoteOrderItem::Title).unwrap();
    // L'index tombe en panne : la note est enregistrée, l'index est à reconstruire.
    index.break_down(true);
    let text = format!("{}\n\n{CONTENT} encore", read.content);
    session
        .save_note(&format!("{TITLE}.md"), &text, &read.fingerprint)
        .unwrap();
    assert!(session.app_warnings().index_to_rebuild);
    assert!(session.app_warnings().preferences_set_aside);
    // Une demande de l'extérieur sans la clé du tour : refusée, sans rien dire de la demande.
    let line = format!(
        r#"{{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{{"name":"read_note","arguments":{{"path":"{TITLE}.md","key":"{TOKEN}"}}}}}}"#
    );
    assert!(session.answer_app_tools(TOKEN, &line).is_some());
}

#[test]
fn nothing_the_user_writes_and_no_secret_reaches_the_log() {
    let dir = TempDir::new().unwrap();
    let index = Arc::new(FlakyIndex::default());
    let (session, notes) = session_in(&dir, &index);
    let log = TechnicalLog::default();
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    let subscriber = tracing_subscriber::registry()
        .with(log.layer().with_filter(log_filter(LevelFilter::DEBUG)));

    application::testing::with_subscriber(subscriber, || play(&session, &notes, &index));

    let log = written(&dir);
    for told in [
        "erreurs-note-introuvable",
        "erreurs-empreinte-invalide",
        "follow-index",
        "index-to-rebuild",
        "refused-key",
        "set-aside",
    ] {
        assert!(log.contains(told), "{told} manque :\n{log}");
    }
    for forbidden in [CONTENT, TITLE, SEARCH, TOKEN, "notes/", "preferences.json"] {
        assert!(
            !log.contains(forbidden),
            "{forbidden} est dans le journal :\n{log}"
        );
    }
    for line in log.lines() {
        serde_json::from_str::<serde_json::Value>(line).unwrap();
    }
}
