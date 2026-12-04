//! Assemblage : seul endroit qui connaît toutes les couches.

use std::env;
use std::ffi::OsString;
use std::path::Path;
use std::sync::Arc;

use api::commands::app_status::{FinderOpening, TechnicalLogFolder};
use api::{AppBuildItem, Session, commands};
use application::{
    ConnectionSocket, HealthProbes, IndexOpener, NoteIndex, OpenedIndex, SegmentingIndex,
    StoreError, WorkspaceLocation,
};
use infrastructure::{
    AppToolsRelay, AppleTranscriber, AppleWritingAssistant, CONNECT_OPTION, ClaudeCodeCli,
    FsConnectionKeys, FsExportStore, FsHistories, FsPendingGesturesOpener, FsWorkspaceOpener,
    FsWorkspaceWatcher, JsonPreferences, KeptModels, LogLimits, MacClipboard, ModelFolder,
    PermanentSocket, RELAY_OPTION, SocketPlace, SqliteIndexes, SystemClock, SystemProbes,
    SystemSecretMaker, SystemUptime, TechnicalLog, claude_folders, connect, level_named,
    log_filter, relay,
};
use tauri::{Manager, RunEvent};
use tracing_subscriber::Layer;
use tracing_subscriber::filter::LevelFilter;
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;

#[cfg(feature = "essai")]
mod essai;

const PREFERENCES_FILE: &str = "preferences.json";

/// Le fichier de la clé de branchement, dans le dossier de configuration (fiche 0056).
const CONNECTION_KEY_FILE: &str = "connection-key.json";

/// La variable d'environnement qui change le niveau du journal technique (`error`, `warn`, `info`
/// ou `debug`) ; sans elle, `DEFAULT_LEVEL` (fiche 0153).
const LOG_LEVEL_VARIABLE: &str = "MALOREAN_LOG";

/// Le dossier du journal technique, dans le dossier des données de l'application (jamais dans un
/// espace de travail).
const LOG_FOLDER: &str = "logs";

/// Branche les événements de `tracing` sur la console et sur le journal technique ; le journal
/// n'écrit nulle part avant d'être attaché à son dossier (`attach_log`).
fn start_logging() -> TechnicalLog {
    let log = TechnicalLog::default();
    let level = level_named(env::var(LOG_LEVEL_VARIABLE).ok().as_deref());
    tracing_subscriber::registry()
        .with(tracing_subscriber::fmt::layer().with_filter(LevelFilter::INFO))
        .with(log.layer().with_filter(log_filter(level)))
        .init();
    log
}

/// Attache le journal technique à son dossier ; rien si le dossier ne peut pas le recevoir (le
/// journal reste muet, l'application continue).
fn attach_log(app: &tauri::App, log: &TechnicalLog) -> Option<std::path::PathBuf> {
    let folder = app.path().app_data_dir().ok()?.join(LOG_FOLDER);
    log.attach(folder.clone(), LogLimits::default())
        .inspect_err(|error| {
            tracing::warn!(operation = "open-technical-log", result = "failed", cause = %error, "journal technique non ouvert");
        })
        .ok()?;
    Some(folder)
}

/// Lancée par Claude Code avec `--relais-mcp <prise> <clé>`, l'application n'est que le relais des
/// outils de l'application (fiche 0040) : rien d'autre ne démarre, et rien d'autre n'est écrit sur
/// sa sortie, qui appartient au protocole MCP.
fn run_relay(arguments: &[OsString]) -> ! {
    let (Some(socket), Some(key)) = (
        arguments.get(2),
        arguments.get(3).and_then(|key| key.to_str()),
    ) else {
        std::process::exit(2)
    };
    let relayed = relay(
        Path::new(socket),
        key,
        std::io::stdin().lock(),
        std::io::stdout(),
    );
    std::process::exit(i32::from(relayed.is_err()))
}

/// Lancée par une IA extérieure avec `--brancher <clé>`, l'application n'est que la commande de
/// branchement (fiche 0056) : comme le relais, rien d'autre ne démarre ni ne s'écrit sur sa sortie.
fn run_connect(arguments: &[OsString]) -> ! {
    let (Some(home), Some(key)) = (
        env::var_os("HOME"),
        arguments.get(2).and_then(|key| key.to_str()),
    ) else {
        std::process::exit(2)
    };
    let connected = connect(
        Path::new(&home),
        key,
        std::io::stdin().lock(),
        std::io::stdout(),
    );
    std::process::exit(i32::from(connected.is_err()))
}

/// Claude Code, qui offre les outils de l'application par le relais (le programme de
/// l'application) et la prise `place`, s'ils ont pu être préparés.
fn claude_code(home: Option<&Path>, place: Option<&SocketPlace>) -> ClaudeCodeCli {
    let claude = ClaudeCodeCli::searching(claude_folders(home, env::var_os("PATH").as_deref()));
    match (place, env::current_exe()) {
        (Some(place), Ok(program)) => claude.with_app_tools(AppToolsRelay {
            program,
            socket: place.socket(),
        }),
        _ => claude,
    }
}

/// Les index des espaces de travail : l'index de mots et l'index de sens partagent le même fichier,
/// et chaque changement de l'index de mots range aussi les segments des notes dans l'index de sens
/// (fiches 0044 et 0046).
#[derive(Debug)]
struct MeaningIndexes(SqliteIndexes);

impl IndexOpener for MeaningIndexes {
    fn open(&self, location: &WorkspaceLocation) -> Result<Arc<dyn NoteIndex>, StoreError> {
        Ok(self.open_with_meaning(location)?.words)
    }

    fn open_with_meaning(&self, location: &WorkspaceLocation) -> Result<OpenedIndex, StoreError> {
        let (words, meaning) = self.0.open_with_meaning(location)?;
        Ok(OpenedIndex {
            words: Arc::new(SegmentingIndex::new(words, meaning.clone())),
            meaning,
        })
    }
}

/// Ouvre la prise locale des outils de l'application, qui répond par `session`, et la garde
/// ouverte tant que l'application tourne.
fn serve_app_tools(
    app: &tauri::App,
    place: SocketPlace,
    session: &Arc<Session>,
    probes: &SystemProbes,
) {
    let answering = Arc::clone(session);
    let answer = move |key: &str, line: &str| answering.answer_app_tools(key, line);
    match place.serve(Arc::new(answer)) {
        Ok(socket) => {
            // La vérification de l'état des composants (fiche 0169) sait où la prise répond.
            probes.tools_socket_opened(socket.path());
            app.manage(socket);
        }
        Err(error) => tracing::warn!(
            operation = "open-app-tools-socket",
            result = "failed",
            cause = %error,
            "prise des outils non ouverte"
        ),
    }
}

/// La session où l'on peut brancher une IA extérieure par `socket` (fiche 0056) : la clé de
/// branchement est gardée dans le dossier de configuration. Sans prise (pas de dossier personnel),
/// aucune IA ne peut être branchée.
fn with_connection(
    session: Session,
    app: &tauri::App,
    socket: Option<&Arc<PermanentSocket>>,
) -> Result<Session, Box<dyn std::error::Error>> {
    let Some(socket) = socket else {
        return Ok(session);
    };
    let keys = FsConnectionKeys::new(app.path().app_config_dir()?.join(CONNECTION_KEY_FILE));
    Ok(session.with_connection(
        Arc::new(keys),
        Arc::new(SystemSecretMaker),
        Arc::clone(socket) as Arc<dyn ConnectionSocket>,
        env::current_exe()?,
    ))
}

/// Fait répondre la prise de branchement par `session`, puis l'ouvre si une clé de branchement
/// existe ; sans clé, aucune prise n'est ouverte.
fn open_connection(session: &Arc<Session>, socket: &PermanentSocket) {
    let answering = Arc::clone(session);
    socket.answer_with(Arc::new(move |key: &str, line: &str| {
        answering.answer_connection(key, line)
    }));
    if let Err(error) = session.open_connection() {
        tracing::warn!(
            operation = "open-connection-socket",
            result = "failed",
            code = error.key,
            "prise de branchement non ouverte"
        );
    }
}

/// La session avec ses stockages : espaces de travail, index de mots et de sens, modèles de sens
/// (dans le dossier de support de l'application, `models/`), historique, surveillance, exports,
/// presse-papiers, aide à l'écriture et saisie vocale. Sans modèle de sens téléchargé, la recherche se fait par
/// les mots seuls.
fn base_session(
    app: &tauri::App,
    preferences: JsonPreferences,
) -> Result<Session, Box<dyn std::error::Error>> {
    let support = app.path().app_data_dir()?;
    Ok(Session::new(
        Arc::new(FsWorkspaceOpener),
        Arc::new(preferences),
        Arc::new(SystemClock),
    )
    .with_uptime(Arc::new(SystemUptime::default()))
    .with_indexes(Arc::new(MeaningIndexes(SqliteIndexes::new(
        support.clone(),
    ))))
    .with_meaning_models(Arc::new(KeptModels::new(
        Arc::new(ModelFolder::new(&support)),
        Arc::new(SystemUptime::default()),
    )))
    .with_meaning_events(Arc::new(commands::meaning::TauriMeaningEvents(
        app.handle().clone(),
    )))
    .with_histories(Arc::new(FsHistories))
    .with_pending_gestures(Arc::new(FsPendingGesturesOpener))
    .with_watcher(Arc::new(FsWorkspaceWatcher))
    .with_exports(Arc::new(FsExportStore))
    .with_clipboard(Arc::new(MacClipboard::default()))
    .with_writing_assistant(Arc::new(AppleWritingAssistant::installed()))
    .with_voice_input(
        Arc::new(AppleTranscriber::installed()),
        Arc::new(commands::voice::TauriVoiceEvents(app.handle().clone())),
        Arc::new(SystemUptime::default()),
    ))
}

/// Prépare l'application au lancement : préférences, session avec ses stockages, outils de
/// l'application pour Claude (prise du tour) et pour les IA extérieures (prise de branchement).
fn setup(app: &mut tauri::App, log: &TechnicalLog) -> Result<(), Box<dyn std::error::Error>> {
    app.manage(TechnicalLogFolder(attach_log(app, log)));
    app.manage(FinderOpening::of_the_mac(app.handle().clone()));
    // Le commit fixé à la compilation par build.rs (fiche 0165) ; rien s'il n'a pas pu être su.
    app.manage(AppBuildItem::new(
        env!("CARGO_PKG_VERSION"),
        option_env!("MALOREAN_COMMIT"),
        option_env!("MALOREAN_COMMIT_MODIFIED").is_some(),
    ));
    tracing::info!(
        operation = "start",
        result = "ok",
        version = env!("CARGO_PKG_VERSION"),
        "application démarrée"
    );
    let preferences = JsonPreferences::new(app.path().app_config_dir()?.join(PREFERENCES_FILE));
    let connection = app
        .path()
        .home_dir()
        .ok()
        .map(|home| Arc::new(PermanentSocket::new(&home)));
    // Ce que la vérification de l'état des composants demande au Mac, à la demande (fiche 0169).
    let probes = Arc::new(SystemProbes::new(log.clone()));
    let session = with_connection(base_session(app, preferences)?, app, connection.as_ref())?
        .with_health_probes(Arc::clone(&probes) as Arc<dyn HealthProbes>);
    // La prise locale des outils de l'application : réservée au compte de l'utilisateur,
    // aucun port réseau (fiche 0040). Sans elle, Claude n'a que ses propres outils.
    let place = SocketPlace::new()
        .inspect_err(|error| {
            tracing::warn!(
                operation = "prepare-app-tools-socket",
                result = "failed",
                cause = %error,
                "prise des outils non préparée"
            );
        })
        .ok();
    let home = app.path().home_dir().ok();
    let claude = claude_code(home.as_deref(), place.as_ref());
    let screen = commands::claude::TauriScreen(app.handle().clone());
    let session = Arc::new(
        session
            .with_claude(Arc::new(claude))
            .with_screen(Arc::new(screen)),
    );
    if let Some(place) = place {
        serve_app_tools(app, place, &session, &probes);
    }
    if let Some(socket) = connection {
        open_connection(&session, &socket);
        app.manage(socket);
    }
    app.manage(session);
    #[cfg(feature = "essai")]
    app.manage(essai::Essai::from_environment());
    Ok(())
}

fn main() {
    let arguments: Vec<OsString> = env::args_os().collect();
    if arguments
        .get(1)
        .is_some_and(|option| option == RELAY_OPTION)
    {
        run_relay(&arguments);
    }
    if arguments
        .get(1)
        .is_some_and(|option| option == CONNECT_OPTION)
    {
        run_connect(&arguments);
    }
    let log = start_logging();
    // Les commandes de l'essai de l'application réelle, seulement dans l'application construite pour
    // lui (fiche 0054).
    let handler = commands::invoke_handler();
    #[cfg(feature = "essai")]
    let handler = essai::handler(handler);
    let started = tauri::Builder::default()
        // La barre des menus est celle de l'interface (`install_menu`) : pas celle de Tauri, dont
        // Cmd+W fermerait la fenêtre au lieu de l'onglet.
        .enable_macos_default_menu(false)
        .on_menu_event(|app, event| commands::menu::chosen(app, &event))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| setup(app, &log))
        .invoke_handler(handler)
        .build(tauri::generate_context!());
    match started {
        Ok(app) => app.run(|app, event| {
            // Quitter l'application, c'est quitter ses notes : une version de chacune de celles
            // enregistrées depuis leur dernière version.
            if let RunEvent::Exit = event {
                tracing::info!(operation = "exit", result = "ok", "application fermée");
                let session = app.state::<Arc<Session>>();
                session.keep_pending_versions();
                session.stop_meaning();
                session.stop_voice_input();
            }
        }),
        Err(error) => {
            tracing::error!(
                operation = "start",
                result = "failed",
                cause = %error,
                "l'application n'a pas pu démarrer"
            );
            std::process::exit(1);
        }
    }
}
