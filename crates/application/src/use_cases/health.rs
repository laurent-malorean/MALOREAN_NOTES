//! La vérification de l'état des composants (fiche 0169) et le diagnostic local. Elles se font à la
//! demande, jamais en arrière-plan ; elles lisent (une liste de noms, un relevé, un état), sans
//! rien écrire dans les notes ni ailleurs. Ce qui est vu est confié au domaine, qui décide de
//! l'état et de sa raison.

use domain::Folder;
use domain::diagnostic::{
    DiagnosticInput, DiagnosticSettings, LOG_EXCERPT_LINES, render_diagnostic,
};
use domain::health::{
    ComponentHealth, IndexReading, MeaningModelReading, MeaningProgress, PreferencesReading,
    index_health, log_health, meaning_health, preferences_health, tools_health, workspace_health,
};

use crate::{
    HealthProbes, MeaningModels, MeaningSearch, ModelState, NoteIndex, NoteStore, Preferences,
};

/// Ce que la vérification lit dans l'espace de travail ouvert.
#[derive(Debug, Clone, Copy)]
pub struct OpenSources<'a> {
    /// Ses notes.
    pub store: &'a dyn NoteStore,
    /// L'index de mots.
    pub index: &'a dyn NoteIndex,
    /// L'index n'a pas pu suivre un changement de fichier (`IndexedStore::index_to_rebuild`).
    pub index_to_rebuild: bool,
    /// L'index de sens.
    pub meaning: &'a dyn MeaningSearch,
}

/// Vérifie l'état de chaque composant, au moment de l'appel.
#[derive(Debug, Clone, Copy)]
pub struct CheckComponents<'a> {
    preferences: &'a dyn Preferences,
    models: &'a dyn MeaningModels,
    probes: Option<&'a dyn HealthProbes>,
    workspace: Option<OpenSources<'a>>,
}

impl<'a> CheckComponents<'a> {
    /// La vérification, branchée sur les préférences, les modèles de sens, ce que le Mac dit
    /// (`probes`, rien s'il ne sait rien dire) et l'espace de travail ouvert (rien s'il n'y en a pas).
    #[must_use]
    pub fn new(
        preferences: &'a dyn Preferences,
        models: &'a dyn MeaningModels,
        probes: Option<&'a dyn HealthProbes>,
        workspace: Option<OpenSources<'a>>,
    ) -> Self {
        Self {
            preferences,
            models,
            probes,
            workspace,
        }
    }

    /// L'état de chaque composant, dans l'ordre de `Component::ALL`.
    #[must_use]
    pub fn execute(&self) -> Vec<ComponentHealth> {
        vec![
            workspace_health(
                self.workspace
                    .map(|open| open.store.names(&Folder::root()).is_ok()),
            ),
            index_health(self.workspace.map(|open| {
                open.index
                    .stamps()
                    .map(|_| IndexReading {
                        to_rebuild: open.index_to_rebuild,
                    })
                    .map_err(|_| ())
            })),
            self.meaning(),
            tools_health(self.probes.map(HealthProbes::tools_server)),
            log_health(self.probes.map(HealthProbes::technical_log)),
            preferences_health(self.preferences_reading()),
        ]
    }

    fn meaning(&self) -> ComponentHealth {
        let Ok(chosen) = self.preferences.meaning_model() else {
            return meaning_health(MeaningModelReading::Unreadable, None);
        };
        if self.models.state(chosen) == ModelState::NotDownloaded {
            return meaning_health(MeaningModelReading::NotDownloaded, None);
        }
        let progress = self.workspace.map(|open| {
            open.meaning
                .status(chosen)
                .map(|status| MeaningProgress {
                    segments: status.segments,
                    with_vector: status.with_vector,
                })
                .map_err(|_| ())
        });
        meaning_health(MeaningModelReading::Downloaded, progress)
    }

    fn preferences_reading(&self) -> PreferencesReading {
        if self.preferences.workspaces().is_err() {
            PreferencesReading::Unreadable
        } else if self.preferences.was_set_aside() {
            PreferencesReading::SetAside
        } else {
            PreferencesReading::Readable
        }
    }
}

/// Ce que l'application dit d'elle-même dans le diagnostic.
#[derive(Debug, Clone, Copy)]
pub struct BuildFacts<'a> {
    /// Son numéro de version.
    pub version: &'a str,
    /// Le commit dont elle est construite, s'il est su.
    pub commit: Option<&'a str>,
    /// Le commit avait des modifications non commitées à la compilation.
    pub modified: bool,
}

/// Produit le diagnostic local : un texte, pour que l'utilisateur le lise avant de l'enregistrer.
#[derive(Debug, Clone, Copy)]
pub struct BuildDiagnostic<'a> {
    check: CheckComponents<'a>,
    preferences: &'a dyn Preferences,
    probes: Option<&'a dyn HealthProbes>,
}

impl<'a> BuildDiagnostic<'a> {
    /// Le diagnostic, branché sur la vérification des composants et ce qu'elle lit.
    #[must_use]
    pub fn new(
        preferences: &'a dyn Preferences,
        models: &'a dyn MeaningModels,
        probes: Option<&'a dyn HealthProbes>,
        workspace: Option<OpenSources<'a>>,
    ) -> Self {
        Self {
            check: CheckComponents::new(preferences, models, probes, workspace),
            preferences,
            probes,
        }
    }

    /// Le texte du diagnostic : version et commit, état des composants (vérifiés maintenant), réglages
    /// non sensibles, extraits récents du journal technique, expurgés.
    #[must_use]
    pub fn execute(&self, build: BuildFacts<'_>) -> String {
        let components = self.check.execute();
        let settings = self.settings();
        let log_lines = self
            .probes
            .map(|probes| probes.recent_log_lines(LOG_EXCERPT_LINES))
            .unwrap_or_default();
        render_diagnostic(&DiagnosticInput {
            version: build.version,
            commit: build.commit,
            modified: build.modified,
            components: &components,
            settings: settings.as_ref(),
            log_lines: &log_lines,
        })
    }

    /// Les réglages non sensibles ; rien si l'un d'eux ne se lit pas.
    fn settings(&self) -> Option<DiagnosticSettings> {
        Some(DiagnosticSettings {
            interface_language: self.preferences.interface_language().ok()?,
            voice_language: self.preferences.voice_language().ok()?,
            meaning_model: self.preferences.meaning_model().ok()?,
            workspaces: self.preferences.workspaces().ok()?.list().len(),
        })
    }
}
