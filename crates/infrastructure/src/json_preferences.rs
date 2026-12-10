//! Préférences dans un petit fichier JSON, dans le dossier de configuration de l'application.

use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, PoisonError};

use application::{
    Preferences, StoreError, Workspace, WorkspaceLocation, WorkspaceName, Workspaces,
};
use domain::annotations::AnnotationsPanel;
use domain::assistant::Assistant;
use domain::external_servers::ServerName;
use domain::free_number::first_free;
use domain::reporting::{ActiveDays, ReportingSettings, Weekday};
use domain::voice_shortcut::VoiceShortcut;
use domain::{Folder, MeaningModel, NotePath};
use serde::{Deserialize, Serialize};

mod discarded;
mod in_out;

use in_out::StoredInOut;

/// Un espace de travail tel qu'il est écrit dans le fichier.
#[derive(Serialize, Deserialize)]
struct StoredWorkspace {
    name: String,
    folder: String,
    /// Autorisé pour les IA (fiche 0074) ; absent tant qu'il ne l'est pas.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    allowed: bool,
    /// Son dossier des modèles (fiche 0077) ; absent tant qu'il n'en a pas. Un dossier invalide
    /// est oublié à la lecture.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    templates: Option<String>,
    /// Sa note des favoris (fiche 0102), par son chemin ; absente tant qu'il n'en a pas. Un chemin
    /// invalide est oublié à la lecture.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    favorites: Option<String>,
    /// Les réglages de ses reportings ; absents tant qu'ils sont ceux par défaut. Une partie
    /// illisible vaut sa valeur par défaut.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    reporting: Option<StoredReporting>,
    /// Les réglages de son IN/OUT ; absents tant qu'ils sont ceux par défaut.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    in_out: Option<StoredInOut>,
}

/// Les réglages des reportings d'un espace de travail, tels qu'ils sont écrits : chaque partie
/// manque tant qu'elle est celle par défaut.
#[derive(Default, Serialize, Deserialize)]
struct StoredReporting {
    /// Le dossier des reportings.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    folder: Option<String>,
    /// Le premier jour de la semaine : `monday`… `sunday`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    week_start: Option<String>,
    /// Les jours actifs : `monday`… `sunday`, du lundi au dimanche.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    active_days: Option<Vec<String>>,
}

impl StoredReporting {
    /// Les réglages lus : ce qui manque ou ne se lit pas vaut sa valeur par défaut.
    fn settings(&self) -> ReportingSettings {
        let default = ReportingSettings::default();
        ReportingSettings {
            folder: self
                .folder
                .as_deref()
                .and_then(|folder| Folder::parse(folder).ok())
                .unwrap_or(default.folder),
            week_start: self
                .week_start
                .as_deref()
                .and_then(Weekday::from_key)
                .unwrap_or(default.week_start),
            active_days: self
                .active_days
                .as_ref()
                .and_then(|keys| {
                    let days: Vec<Weekday> = keys
                        .iter()
                        .filter_map(|key| Weekday::from_key(key))
                        .collect();
                    ActiveDays::from_days(&days)
                })
                .unwrap_or(default.active_days),
        }
    }

    /// Les réglages à écrire ; rien s'ils sont ceux par défaut.
    fn of(settings: &ReportingSettings) -> Option<Self> {
        let default = ReportingSettings::default();
        let stored = Self {
            folder: (settings.folder != default.folder).then(|| settings.folder.to_path()),
            week_start: (settings.week_start != default.week_start)
                .then(|| settings.week_start.key().to_owned()),
            active_days: (settings.active_days != default.active_days).then(|| {
                settings
                    .active_days
                    .days()
                    .into_iter()
                    .map(|day| day.key().to_owned())
                    .collect()
            }),
        };
        (settings != &default).then_some(stored)
    }
}

/// La version du format du fichier, écrite à chaque enregistrement (fiche 0147).
const VERSION: u32 = 1;

#[derive(Default, Serialize, Deserialize)]
struct Stored {
    /// La version du format du fichier. Elle est écrite à chaque enregistrement ; tant qu'il n'y a
    /// qu'un format, la valeur lue (absente pour un fichier d'avant : zéro) ne sert à rien.
    #[serde(default)]
    version: u32,
    /// Le seul dossier gardé avant les espaces de travail (`last_library` avant encore) : il
    /// devient le premier espace de travail, nommé d'après lui. Lu, jamais réécrit.
    #[serde(alias = "last_library", skip_serializing)]
    last_workspace: Option<String>,
    #[serde(default)]
    workspaces: Vec<StoredWorkspace>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    active: Option<String>,
    /// Le nom du modèle de sens choisi ; un nom inconnu vaut le modèle par défaut.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    meaning_model: Option<String>,
    /// La langue de la saisie vocale (fiche 0103), ex. `fr-FR` ; absente tant qu'on suit la langue
    /// du Mac.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    voice_language: Option<String>,
    /// Le code de la langue de l'interface (ex. `en`) ; absent tant que c'est la langue
    /// automatique, celle du Mac.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    interface_language: Option<String>,
    /// Le raccourci de la saisie vocale (fiche 0109), ex. `Ctrl+Maj+E` ; absent tant que c'est
    /// Ctrl+Maj+D. Un raccourci illisible vaut le raccourci par défaut.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    voice_shortcut: Option<String>,
    /// Les bips de la saisie vocale sont voulus (fiche 0109) ; absents tant qu'ils ne le sont pas.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    voice_beeps: bool,
    /// Le panneau des annotations est-il montré (`doc/specs/annotations.md`, § 2.2) ; absent tant
    /// que c'est l'affichage par défaut ([`AnnotationsPanel::default`]).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    annotations_panel_shown: Option<bool>,
    /// Les noms des serveurs MCP extérieurs permis à Claude dans la colonne Claude Code (fiche
    /// 0105) ; absents tant qu'aucun n'est coché.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    allowed_mcp_servers: Vec<String>,
    /// Les noms des serveurs MCP extérieurs permis à Codex dans la colonne Codex (fiche 0176) ;
    /// absents tant qu'aucun n'est coché.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    codex_allowed_mcp_servers: Vec<String>,
}

impl Stored {
    /// Les noms des serveurs permis à `assistant`.
    const fn servers_of(&self, assistant: Assistant) -> &Vec<String> {
        match assistant {
            Assistant::ClaudeCode => &self.allowed_mcp_servers,
            Assistant::Codex => &self.codex_allowed_mcp_servers,
        }
    }

    /// Les noms des serveurs permis à `assistant`, à changer.
    const fn servers_of_mut(&mut self, assistant: Assistant) -> &mut Vec<String> {
        match assistant {
            Assistant::ClaudeCode => &mut self.allowed_mcp_servers,
            Assistant::Codex => &mut self.codex_allowed_mcp_servers,
        }
    }

    /// Ce que `part` lit de chaque espace de travail gardé, avec son nom ; un nom ou une partie illisible est sauté.
    fn per_workspace<T>(
        &self,
        part: impl Fn(&StoredWorkspace) -> Option<T>,
    ) -> Vec<(WorkspaceName, T)> {
        self.workspaces
            .iter()
            .filter_map(|w| Some((WorkspaceName::new(&w.name).ok()?, part(w)?)))
            .collect()
    }

    fn workspaces(&self) -> Workspaces {
        if self.workspaces.is_empty() {
            return self
                .last_workspace
                .as_ref()
                .map_or_else(Workspaces::default, |folder| {
                    let name = folder_name(folder);
                    let active = WorkspaceName::new(&name).ok();
                    Workspaces::from_saved(
                        workspace(&name, folder.clone()).into_iter().collect(),
                        active,
                    )
                });
        }
        let active = self
            .active
            .as_ref()
            .and_then(|name| WorkspaceName::new(name).ok());
        let allowed: Vec<WorkspaceName> = self
            .workspaces
            .iter()
            .filter(|w| w.allowed)
            .filter_map(|w| WorkspaceName::new(&w.name).ok())
            .collect();
        let templates = self.per_workspace(|w| Folder::parse(w.templates.as_deref()?).ok());
        let favorites = self.per_workspace(|w| NotePath::parse(w.favorites.as_deref()?).ok());
        let reporting = self.per_workspace(|w| Some(w.reporting.as_ref()?.settings()));
        let in_out = self.per_workspace(|w| Some(w.in_out.as_ref()?.settings()));
        let list = self
            .workspaces
            .iter()
            .filter_map(|w| workspace(&w.name, w.folder.clone()))
            .collect();
        Workspaces::from_saved(list, active)
            .with_allowed(&allowed)
            .with_templates_folders(&templates)
            .with_favorites_notes(&favorites)
            .with_reporting_settings(&reporting)
            .with_in_out_settings(&in_out)
    }

    fn of(workspaces: &Workspaces) -> Self {
        Self {
            version: VERSION,
            last_workspace: None,
            workspaces: workspaces
                .list()
                .iter()
                .map(|w| StoredWorkspace {
                    name: w.name.as_str().to_owned(),
                    folder: w.location.as_str().to_owned(),
                    allowed: workspaces.is_allowed(&w.name),
                    templates: workspaces.templates_folder(&w.name).map(Folder::to_path),
                    favorites: workspaces.favorites_note(&w.name).map(NotePath::to_path),
                    reporting: StoredReporting::of(&workspaces.reporting_settings(&w.name)),
                    in_out: StoredInOut::of(workspaces.in_out_settings(&w.name)),
                })
                .collect(),
            active: workspaces.active().map(|w| w.name.as_str().to_owned()),
            meaning_model: None,
            voice_language: None,
            interface_language: None,
            voice_shortcut: None,
            voice_beeps: false,
            annotations_panel_shown: None,
            allowed_mcp_servers: Vec::new(),
            codex_allowed_mcp_servers: Vec::new(),
        }
    }

    /// Les mêmes préférences sous leur forme actuelle : un fichier d'avant les espaces de travail
    /// n'y réécrit pas l'ancienne clé.
    fn rewritten(self) -> Self {
        let workspaces = self.workspaces();
        self.replacing_workspaces(&workspaces)
    }

    /// Les mêmes choix (modèle de sens, saisie vocale, serveurs permis), avec ces
    /// espaces de travail à la place des siens.
    fn replacing_workspaces(self, workspaces: &Workspaces) -> Self {
        Self {
            meaning_model: self.meaning_model,
            voice_language: self.voice_language,
            interface_language: self.interface_language,
            voice_shortcut: self.voice_shortcut,
            voice_beeps: self.voice_beeps,
            annotations_panel_shown: self.annotations_panel_shown,
            allowed_mcp_servers: self.allowed_mcp_servers,
            codex_allowed_mcp_servers: self.codex_allowed_mcp_servers,
            ..Self::of(workspaces)
        }
    }
}

/// Un espace de travail lu dans le fichier ; rien si son nom ou son dossier est vide.
fn workspace(name: &str, folder: String) -> Option<Workspace> {
    Some(Workspace {
        name: WorkspaceName::new(name).ok()?,
        location: WorkspaceLocation::new(folder).ok()?,
    })
}

/// Le nom du dossier, dernier élément de son emplacement.
fn folder_name(folder: &str) -> String {
    Path::new(folder)
        .file_name()
        .map_or_else(|| folder.to_owned(), |n| n.to_string_lossy().into_owned())
}

/// Préférences gardées dans un fichier JSON.
#[derive(Debug)]
pub struct JsonPreferences {
    file: PathBuf,
    /// Une seule lecture ou relecture-puis-écriture à la fois : deux réglages enregistrés en même
    /// temps ne se perdent pas l'un l'autre (fiche 0147).
    lock: Mutex<()>,
    /// Un fichier illisible a été mis de côté depuis le lancement.
    set_aside: AtomicBool,
    /// Les préférences isolées déjà dites écartées au journal depuis le lancement : chacune une
    /// seule fois, pas à chaque lecture.
    reported: Mutex<Vec<&'static str>>,
}

impl JsonPreferences {
    /// Des préférences gardées dans `file`, créé au premier enregistrement.
    #[must_use]
    pub fn new(file: PathBuf) -> Self {
        Self {
            file,
            lock: Mutex::new(()),
            set_aside: AtomicBool::new(false),
            reported: Mutex::new(Vec::new()),
        }
    }

    /// Lit le fichier. Un fichier illisible est mis de côté en entier (`set_aside`), puis on repart
    /// des valeurs par défaut : il n'est jamais écrasé sans copie.
    fn load(&self) -> Result<Stored, StoreError> {
        let stored = self.parsed()?;
        self.report(&stored.discarded());
        Ok(stored)
    }

    /// Dit au journal chaque préférence isolée écartée qu'il n'a pas encore dite : elle vaut sa
    /// valeur par défaut, et le prochain enregistrement du même objet l'oubliera.
    fn report(&self, discarded: &[&'static str]) {
        let mut reported = self.reported.lock().unwrap_or_else(PoisonError::into_inner);
        for setting in discarded {
            if !reported.contains(setting) {
                reported.push(setting);
                tracing::warn!(
                    operation = "read-preferences",
                    result = "value-discarded",
                    cause = *setting,
                    "préférence illisible : sa valeur par défaut la remplace"
                );
            }
        }
    }

    /// Le fichier tel qu'il est écrit ; voir [`Self::load`].
    fn parsed(&self) -> Result<Stored, StoreError> {
        match fs::read(&self.file) {
            // Des préférences abîmées ne doivent pas empêcher le lancement : on repart de zéro.
            Ok(bytes) => Ok(serde_json::from_slice(&bytes).unwrap_or_else(|error| {
                // Jamais le message de serde : il peut citer une valeur du fichier.
                tracing::warn!(
                    operation = "read-preferences",
                    result = "set-aside",
                    cause = %damage(&error),
                    "préférences illisibles, mises de côté"
                );
                self.set_aside();
                Stored::default()
            })),
            Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(Stored::default()),
            Err(error) => {
                tracing::warn!(
                    operation = "read-preferences",
                    result = "failed",
                    cause = %error,
                    "préférences impossibles à lire"
                );
                Err(unavailable(&error))
            }
        }
    }

    /// Met le fichier illisible de côté, sous un nom qui n'écrase aucune copie : `….abime`, sinon
    /// `….abime-AAAA-MM-JJ-HHMMSS` (la date, en UTC, de sa dernière modification), et un numéro
    /// (`-2`, `-3`…) si ce nom est pris aussi. Il quitte sa place : les lectures suivantes
    /// trouvent l'absence de fichier, donc les valeurs par défaut, sans empiler de copies.
    fn set_aside(&self) {
        self.set_aside.store(true, Ordering::SeqCst);
        let mut base = self.file.clone().into_os_string();
        base.push(".abime");
        let base = PathBuf::from(base);
        let dated = self.dated(&base);
        // La base, la base datée, puis ses numéros (numéro libre borné, fiche 0184).
        let free = std::iter::once(base)
            .chain(dated.clone())
            .find(|candidate| !candidate.exists())
            .or_else(|| numbered_free(&dated?));
        let Some(free) = free else {
            return;
        };
        if let Err(error) = fs::rename(&self.file, &free) {
            tracing::warn!(
                operation = "set-aside-preferences",
                result = "failed",
                cause = %error,
                "préférences illisibles, copie impossible"
            );
        }
    }

    /// `base` suivi de la date de dernière modification du fichier ; rien si elle est inconnue.
    fn dated(&self, base: &Path) -> Option<PathBuf> {
        let modified = fs::metadata(&self.file).and_then(|m| m.modified()).ok()?;
        let moment = jiff::Timestamp::try_from(modified).ok()?;
        let mut name = base.as_os_str().to_owned();
        name.push(moment.strftime("-%Y-%m-%d-%H%M%S").to_string());
        Some(PathBuf::from(name))
    }

    /// Écrit le fichier : un fichier temporaire à nom unique dans le même dossier, puis le
    /// renommage.
    fn save(&self, stored: &Stored) -> Result<(), StoreError> {
        let parent = self.file.parent().unwrap_or_else(|| Path::new("."));
        fs::create_dir_all(parent).map_err(|e| unavailable(&e))?;
        let text = serde_json::to_string_pretty(stored).map_err(|e| unavailable(&e))?;
        let mut temporary = tempfile::NamedTempFile::new_in(parent).map_err(|e| unavailable(&e))?;
        temporary
            .write_all(text.as_bytes())
            .map_err(|e| unavailable(&e))?;
        temporary
            .persist(&self.file)
            .map(drop)
            .map_err(|e| unavailable(&e.error))
    }

    /// Lit une valeur du fichier, sans qu'un enregistrement ne s'y glisse.
    fn read<T>(&self, get: impl FnOnce(Stored) -> T) -> Result<T, StoreError> {
        let _guard = self.lock.lock().unwrap_or_else(PoisonError::into_inner);
        self.load().map(get)
    }

    /// Relit le fichier, change ce qu'il garde, l'écrit : une seule fois à la fois, pour que
    /// deux réglages enregistrés en même temps y soient tous les deux.
    fn update(&self, change: impl FnOnce(Stored) -> Stored) -> Result<(), StoreError> {
        let _guard = self.lock.lock().unwrap_or_else(PoisonError::into_inner);
        let kept = self.load()?;
        self.save(&change(kept)).inspect_err(|error| {
            if let StoreError::Unavailable(cause) = error {
                tracing::warn!(
                    operation = "save-preferences",
                    result = "failed",
                    cause = %cause,
                    "préférences impossibles à écrire"
                );
            }
        })
    }
}

/// `dated` suivi du premier numéro libre, `-2`, `-3`… ; aucun quand tous sont pris.
fn numbered_free(dated: &Path) -> Option<PathBuf> {
    let numbered = |number| {
        let mut name = dated.as_os_str().to_owned();
        name.push(format!("-{number}"));
        PathBuf::from(name)
    };
    first_free(&dated.to_string_lossy(), numbered, |path| path.exists()).ok()
}

impl Preferences for JsonPreferences {
    fn workspaces(&self) -> Result<Workspaces, StoreError> {
        self.read(|stored| stored.workspaces())
    }

    fn save_workspaces(&self, workspaces: &Workspaces) -> Result<(), StoreError> {
        self.update(|kept| kept.replacing_workspaces(workspaces))
    }

    fn meaning_model(&self) -> Result<MeaningModel, StoreError> {
        self.read(|stored| {
            stored
                .meaning_model
                .and_then(|name| MeaningModel::from_name(&name))
                .unwrap_or(MeaningModel::DEFAULT)
        })
    }

    fn save_meaning_model(&self, model: MeaningModel) -> Result<(), StoreError> {
        // Un fichier d'avant les espaces de travail les garde sous sa forme actuelle : on ne
        // réécrit pas l'ancienne clé.
        self.update(|mut kept| {
            kept.meaning_model = Some(model.name().to_owned());
            kept.rewritten()
        })
    }

    fn voice_language(&self) -> Result<Option<String>, StoreError> {
        self.read(|stored| stored.voice_language)
    }

    fn save_voice_language(&self, language: Option<&str>) -> Result<(), StoreError> {
        self.update(|mut kept| {
            kept.voice_language = language.map(str::to_owned);
            kept.rewritten()
        })
    }

    fn interface_language(&self) -> Result<Option<String>, StoreError> {
        self.read(|stored| stored.interface_language)
    }

    fn save_interface_language(&self, language: Option<&str>) -> Result<(), StoreError> {
        self.update(|mut kept| {
            kept.interface_language = language.map(str::to_owned);
            kept.rewritten()
        })
    }

    fn voice_shortcut(&self) -> Result<VoiceShortcut, StoreError> {
        self.read(|stored| {
            stored
                .voice_shortcut
                .and_then(|written| written.parse().ok())
                .unwrap_or_default()
        })
    }

    fn save_voice_shortcut(&self, shortcut: &VoiceShortcut) -> Result<(), StoreError> {
        self.update(|mut kept| {
            kept.voice_shortcut = (!shortcut.is_default()).then(|| shortcut.to_string());
            kept.rewritten()
        })
    }

    fn voice_beeps(&self) -> Result<bool, StoreError> {
        self.read(|stored| stored.voice_beeps)
    }

    fn save_voice_beeps(&self, beeps: bool) -> Result<(), StoreError> {
        self.update(|mut kept| {
            kept.voice_beeps = beeps;
            kept.rewritten()
        })
    }

    fn annotations_panel(&self) -> Result<AnnotationsPanel, StoreError> {
        self.read(|stored| {
            stored
                .annotations_panel_shown
                .map_or_else(AnnotationsPanel::default, AnnotationsPanel::of_shown)
        })
    }

    fn save_annotations_panel(&self, panel: AnnotationsPanel) -> Result<(), StoreError> {
        self.update(|mut kept| {
            kept.annotations_panel_shown = (!panel.is_default()).then_some(panel.is_shown());
            kept.rewritten()
        })
    }

    fn allowed_servers(&self, assistant: Assistant) -> Result<Vec<ServerName>, StoreError> {
        self.read(|stored| {
            stored
                .servers_of(assistant)
                .iter()
                .filter_map(|name| ServerName::new(name))
                .collect()
        })
    }

    fn was_set_aside(&self) -> bool {
        self.set_aside.load(Ordering::SeqCst)
    }

    fn save_allowed_servers(
        &self,
        assistant: Assistant,
        servers: &[ServerName],
    ) -> Result<(), StoreError> {
        self.update(|mut kept| {
            *kept.servers_of_mut(assistant) = servers
                .iter()
                .map(|name| name.as_str().to_owned())
                .collect();
            kept.rewritten()
        })
    }
}

/// Ce que le journal dit d'un fichier illisible : la sorte d'erreur et sa place, sans une
/// valeur du fichier.
fn damage(error: &serde_json::Error) -> String {
    format!(
        "JSON {:?}, ligne {} colonne {}",
        error.classify(),
        error.line(),
        error.column()
    )
}

fn unavailable(error: &dyn std::error::Error) -> StoreError {
    StoreError::Unavailable(error.to_string())
}
