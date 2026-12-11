//! Les gestes en attente sur disque : le dossier caché `.pending-gestures/` à la racine de
//! l'espace de travail, un fichier JSON par geste (`7.json`), que ni la liste, ni l'index, ni la
//! corbeille, ni la surveillance ne voient. Un geste est écrit dans un fichier temporaire puis
//! renommé : jamais de geste à moitié écrit.

use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use application::{
    Gesture, GestureId, GestureStep, PendingGestures, PendingGesturesOpener, StoreError,
    WorkspaceLocation,
};
use domain::NotePath;
use domain::free_number::first_free;
use serde::{Deserialize, Serialize};

use crate::fs_temporary::{AtOnce, write_at_once};

/// Le dossier des gestes en attente : caché, il n'est ni listé, ni cherché, ni indexé.
const FOLDER: &str = ".pending-gestures";
const EXTENSION: &str = "json";
/// La réservation d'un numéro de geste : un fichier vide, créé seul, le temps d'écrire le geste.
const RESERVATION_EXTENSION: &str = "tmp";
/// Ce qui suit le nom d'un geste illisible mis de côté : il n'est plus lu comme un geste.
const SET_ASIDE_SUFFIX: &str = ".illisible";
/// Le nombre de numéros de geste essayés au plus, à partir du suivant du dernier : un numéro n'est
/// pris que par un geste en cours ou sa réservation, jamais 1 000 à la fois. Au-delà,
/// l'enregistrement refuse au lieu de chercher sans fin (fiche 0184, complément du 10/12).
const MOST_NUMBERS_TRIED: usize = 1_000;

/// Un pas, tel qu'il est écrit dans le fichier du geste.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum StepFile {
    Rewrite { note: String, content: String },
    Trash { note: String },
}

impl From<&GestureStep> for StepFile {
    fn from(step: &GestureStep) -> Self {
        match step {
            GestureStep::Rewrite { note, content } => Self::Rewrite {
                note: note.to_path(),
                content: content.clone(),
            },
            GestureStep::Trash { note } => Self::Trash {
                note: note.to_path(),
            },
        }
    }
}

impl StepFile {
    fn step(self) -> Option<GestureStep> {
        Some(match self {
            Self::Rewrite { note, content } => GestureStep::Rewrite {
                note: NotePath::parse(&note).ok()?,
                content,
            },
            Self::Trash { note } => GestureStep::Trash {
                note: NotePath::parse(&note).ok()?,
            },
        })
    }
}

/// Les gestes en attente d'un espace de travail sur disque.
#[derive(Debug)]
pub struct FsPendingGestures {
    folder: PathBuf,
}

impl FsPendingGestures {
    /// Les gestes en attente de l'espace de travail dont le dossier est `root`.
    #[must_use]
    pub fn new(root: &Path) -> Self {
        Self {
            folder: root.join(FOLDER),
        }
    }

    fn file(&self, id: GestureId) -> PathBuf {
        self.folder.join(format!("{}.{EXTENSION}", id.0))
    }

    /// Les numéros des gestes gardés, du plus petit au plus grand ; un fichier qui n'est pas un geste
    /// (temporaire, étranger) n'en est pas un.
    fn ids(&self) -> Result<Vec<GestureId>, StoreError> {
        let entries = match fs::read_dir(&self.folder) {
            Ok(entries) => entries,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(error) => return Err(unavailable(&error)),
        };
        let mut ids = Vec::new();
        for entry in entries {
            let name = entry.map_err(|e| unavailable(&e))?.file_name();
            let id = name
                .to_str()
                .and_then(|name| name.strip_suffix(&format!(".{EXTENSION}")))
                .and_then(|number| number.parse().ok());
            ids.extend(id.map(GestureId));
        }
        ids.sort_unstable();
        Ok(ids)
    }

    /// Le geste du fichier `id` ; rien s'il est illisible (il est alors mis de côté, et dit au
    /// journal).
    fn read(&self, id: GestureId) -> Result<Option<Gesture>, StoreError> {
        let text = fs::read_to_string(self.file(id)).map_err(|e| unavailable(&e))?;
        let steps: Option<Vec<GestureStep>> = serde_json::from_str::<Vec<StepFile>>(&text)
            .ok()
            .and_then(|steps| steps.into_iter().map(StepFile::step).collect());
        if steps.is_none() {
            tracing::warn!(
                operation = "read-pending-gesture",
                result = "set-aside",
                "geste en attente illisible : mis de côté"
            );
            self.set_aside(id)?;
        }
        Ok(steps.map(Gesture::new))
    }

    /// Met le fichier illisible du geste `id` de côté, sous un nom qui n'est plus celui d'un geste
    /// et n'écrase aucune copie : `<id>.json.illisible`, sinon `-2`, `-3`… Il contient le texte des
    /// notes que le geste devait réécrire : il n'est jamais effacé.
    fn set_aside(&self, id: GestureId) -> Result<(), StoreError> {
        let mut base = self.file(id).into_os_string();
        base.push(SET_ASIDE_SUFFIX);
        let mut free = PathBuf::from(&base);
        if free.exists() {
            free = first_free(
                &free.to_string_lossy(),
                |number| {
                    let mut name = base.clone();
                    name.push(format!("-{number}"));
                    PathBuf::from(name)
                },
                |candidate| candidate.exists(),
            )
            .map_err(|e| unavailable(&e))?;
        }
        fs::rename(self.file(id), free).map_err(|e| unavailable(&e))
    }
}

impl PendingGestures for FsPendingGestures {
    /// Réserve le premier numéro libre par la création exclusive de son fichier de réservation,
    /// écrit le geste d'un coup sous ce numéro, puis retire la réservation.
    fn begin(&self, gesture: &Gesture) -> Result<GestureId, StoreError> {
        fs::create_dir_all(&self.folder).map_err(|e| unavailable(&e))?;
        let steps: Vec<StepFile> = gesture.steps().iter().map(StepFile::from).collect();
        let text = serde_json::to_string(&steps).map_err(|e| unavailable(&e))?;
        let first = self.ids()?.last().map_or(1, |last| last.0 + 1);
        for next in (first..).take(MOST_NUMBERS_TRIED) {
            let id = GestureId(next);
            let reservation = self.file(id).with_extension(RESERVATION_EXTENSION);
            let created = fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&reservation);
            match created {
                Ok(_) => {
                    let how = AtOnce {
                        keep_existing: true,
                        ..AtOnce::default()
                    };
                    let written =
                        write_at_once(&self.file(id), how, |file| file.write_all(text.as_bytes()));
                    if let Err(cleanup) = fs::remove_file(&reservation) {
                        tracing::debug!(operation = "clean-temporary", cause = %cleanup, "réservation déjà absente");
                    }
                    return written.map(|()| id).map_err(|error| unavailable(&error));
                }
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
                Err(error) => return Err(unavailable(&error)),
            }
        }
        Err(unavailable(&format!(
            "aucun numéro de geste libre : {MOST_NUMBERS_TRIED} numéros essayés depuis {first}"
        )))
    }

    fn end(&self, id: GestureId) -> Result<(), StoreError> {
        match fs::remove_file(self.file(id)) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => Err(unavailable(&error)),
            _ => Ok(()),
        }
    }

    fn interrupted(&self) -> Result<Vec<(GestureId, Gesture)>, StoreError> {
        let mut gestures = Vec::new();
        for id in self.ids()? {
            if let Some(gesture) = self.read(id)? {
                gestures.push((id, gesture));
            }
        }
        Ok(gestures)
    }
}

/// Ouvre les gestes en attente de chaque espace de travail, dans son propre dossier.
#[derive(Debug, Default, Clone, Copy)]
pub struct FsPendingGesturesOpener;

impl PendingGesturesOpener for FsPendingGesturesOpener {
    fn open(&self, location: &WorkspaceLocation) -> Result<Arc<dyn PendingGestures>, StoreError> {
        Ok(Arc::new(FsPendingGestures::new(Path::new(
            location.as_str(),
        ))))
    }
}

fn unavailable(error: &impl std::fmt::Display) -> StoreError {
    StoreError::Unavailable(error.to_string())
}
