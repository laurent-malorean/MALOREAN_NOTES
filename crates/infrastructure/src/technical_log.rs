//! Le journal technique (fiche 0153) : ce que l'application raconte d'elle-même, gardé dans des
//! fichiers du dossier des données de l'application, pour comprendre un incident après la
//! fermeture. Une ligne JSON par événement, jamais le contenu d'une note, d'une conversation, d'un
//! secret ni d'une recherche : seuls les champs de [`ALLOWED_FIELDS`] sont écrits.

mod files;
mod line;

use std::fmt::Debug;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, PoisonError, RwLock};

use jiff::Timestamp;
use tracing::level_filters::LevelFilter;
use tracing::span::Attributes;
use tracing::{Event, Id, Subscriber};
use tracing_subscriber::filter::Targets;
use tracing_subscriber::layer::{Context, Layer};
use tracing_subscriber::registry::LookupSpan;

pub use files::{FILE_BYTES, FOLDER_BYTES, KEPT_DAYS, LogLimits};
pub use line::{ALLOWED_FIELDS, ALLOWED_SPAN_FIELDS};

use files::LogFiles;
use line::{CorrelationNumber, Line};

/// Le niveau gardé par défaut : les informations rares (démarrage), les avertissements et les
/// erreurs ; jamais le détail d'un cas normal.
pub const DEFAULT_LEVEL: LevelFilter = LevelFilter::INFO;

/// Les crates dont les événements sont gardés au niveau choisi ; ceux des dépendances ne le sont
/// qu'à partir de l'avertissement.
const OWN_TARGETS: [&str; 5] = [
    "malorean_notes",
    "api",
    "application",
    "infrastructure",
    "domain",
];

/// Le niveau demandé par `name` (`error`, `warn`, `info` ou `debug`, majuscules ignorées) ; le
/// niveau par défaut pour tout autre texte.
#[must_use]
pub fn level_named(name: Option<&str>) -> LevelFilter {
    match name.map(str::to_ascii_lowercase).as_deref() {
        Some("error") => LevelFilter::ERROR,
        Some("warn") => LevelFilter::WARN,
        Some("debug") => LevelFilter::DEBUG,
        _ => DEFAULT_LEVEL,
    }
}

/// Le filtre du journal : le `level` pour les crates de l'application, l'avertissement pour le
/// reste.
#[must_use]
pub fn log_filter(level: LevelFilter) -> Targets {
    Targets::new()
        .with_default(LevelFilter::WARN)
        .with_targets(OWN_TARGETS.map(|target| (target, level)))
}

/// Ce qui donne l'heure du journal.
pub trait LogTime: Send + Sync + Debug {
    /// L'instant présent.
    fn now(&self) -> Timestamp;
}

/// L'heure du Mac.
#[derive(Debug, Default)]
struct SystemLogTime;

impl LogTime for SystemLogTime {
    #[expect(
        clippy::disallowed_methods,
        reason = "l'horloge du journal est, avec l'horloge réelle, le seul endroit qui lit l'heure"
    )]
    fn now(&self) -> Timestamp {
        Timestamp::now()
    }
}

#[derive(Debug)]
struct Sink {
    files: RwLock<Option<LogFiles>>,
    time: Arc<dyn LogTime>,
}

/// Le journal technique : prêt dès le lancement, il n'écrit dans un dossier qu'une fois
/// [`TechnicalLog::attach`] appelé (le dossier des données de l'application n'est connu qu'au
/// démarrage de Tauri).
#[derive(Debug, Clone)]
pub struct TechnicalLog {
    sink: Arc<Sink>,
}

impl Default for TechnicalLog {
    fn default() -> Self {
        Self::with_time(Arc::new(SystemLogTime))
    }
}

impl TechnicalLog {
    /// Un journal qui lit l'heure sur `time`.
    #[must_use]
    pub fn with_time(time: Arc<dyn LogTime>) -> Self {
        Self {
            sink: Arc::new(Sink {
                files: RwLock::new(None),
                time,
            }),
        }
    }

    /// La couche à brancher sur les événements de `tracing`.
    #[must_use]
    pub fn layer(&self) -> TechnicalLogLayer {
        TechnicalLogLayer {
            sink: Arc::clone(&self.sink),
        }
    }

    /// Écrit désormais dans `folder`, créé au besoin et nettoyé selon `limits`.
    ///
    /// # Errors
    ///
    /// Le dossier ne peut pas être créé : le journal reste muet, l'application continue.
    pub fn attach(&self, folder: PathBuf, limits: LogLimits) -> io::Result<()> {
        let files = LogFiles::open(folder, limits, self.sink.time.now())?;
        *self
            .sink
            .files
            .write()
            .unwrap_or_else(PoisonError::into_inner) = Some(files);
        Ok(())
    }

    /// Les `count` dernières lignes du journal, des plus anciennes aux plus récentes, telles
    /// qu'écrites ; aucune si le journal est muet (fiche 0169). Rien n'est écrit.
    #[must_use]
    pub fn recent_lines(&self, count: usize) -> Vec<String> {
        let files = self
            .sink
            .files
            .read()
            .unwrap_or_else(PoisonError::into_inner);
        files
            .as_ref()
            .map(|files| files.recent_lines(count))
            .unwrap_or_default()
    }

    /// Le dossier du journal, une fois branché.
    #[must_use]
    pub fn folder(&self) -> Option<PathBuf> {
        let files = self
            .sink
            .files
            .read()
            .unwrap_or_else(PoisonError::into_inner);
        files
            .as_ref()
            .map(|files| Path::to_path_buf(files.folder()))
    }
}

/// La couche qui écrit chaque événement dans le journal.
#[derive(Debug)]
pub struct TechnicalLogLayer {
    sink: Arc<Sink>,
}

/// Le numéro de corrélation gardé dans un span, à sa création.
struct Correlation(u64);

impl<S> Layer<S> for TechnicalLogLayer
where
    S: Subscriber + for<'span> LookupSpan<'span>,
{
    fn on_new_span(&self, attributes: &Attributes<'_>, id: &Id, context: Context<'_, S>) {
        let mut number = CorrelationNumber::default();
        attributes.record(&mut number);
        if let (Some(number), Some(span)) = (number.0, context.span(id)) {
            span.extensions_mut().insert(Correlation(number));
        }
    }

    fn on_event(&self, event: &Event<'_>, context: Context<'_, S>) {
        let files = self
            .sink
            .files
            .read()
            .unwrap_or_else(PoisonError::into_inner);
        let Some(files) = files.as_ref() else {
            return;
        };
        let now = self.sink.time.now();
        // Le span de corrélation le plus proche de l'événement, s'il est dans une action de l'utilisateur.
        let correlation = context.event_scope(event).and_then(|scope| {
            scope.into_iter().find_map(|span| {
                span.extensions()
                    .get::<Correlation>()
                    .map(|correlation| correlation.0)
            })
        });
        // Le journal ne peut pas se plaindre de lui-même : une ligne perdue (disque plein) ne
        // doit jamais arrêter l'application.
        #[expect(
            clippy::unused_result_ok,
            reason = "le journal ne peut pas se plaindre de lui-même : une ligne perdue (disque plein) n'arrête jamais l'application"
        )]
        files
            .append(&Line::of(event, now, correlation).json(), now)
            .ok();
    }
}
