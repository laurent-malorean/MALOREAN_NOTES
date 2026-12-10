//! Préférences en mémoire (voir `preferences_contract`).

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, PoisonError};

use domain::MeaningModel;
use domain::annotations::AnnotationsPanel;
use domain::assistant::Assistant;
use domain::external_servers::ServerName;
use domain::voice_shortcut::VoiceShortcut;

use crate::{Preferences, StoreError, Workspaces};

/// Préférences en mémoire.
#[derive(Debug)]
pub struct FakePreferences {
    workspaces: Mutex<Workspaces>,
    meaning_model: Mutex<MeaningModel>,
    voice_language: Mutex<Option<String>>,
    interface_language: Mutex<Option<String>>,
    voice_shortcut: Mutex<VoiceShortcut>,
    voice_beeps: Mutex<bool>,
    annotations_panel: Mutex<AnnotationsPanel>,
    allowed_servers: Mutex<Vec<ServerName>>,
    codex_allowed_servers: Mutex<Vec<ServerName>>,
    set_aside: AtomicBool,
    unreadable: AtomicBool,
}

impl Default for FakePreferences {
    fn default() -> Self {
        Self {
            workspaces: Mutex::default(),
            meaning_model: Mutex::new(MeaningModel::DEFAULT),
            voice_language: Mutex::new(None),
            interface_language: Mutex::new(None),
            voice_shortcut: Mutex::default(),
            voice_beeps: Mutex::new(false),
            annotations_panel: Mutex::default(),
            allowed_servers: Mutex::default(),
            codex_allowed_servers: Mutex::default(),
            set_aside: AtomicBool::new(false),
            unreadable: AtomicBool::new(false),
        }
    }
}

impl FakePreferences {
    /// Les serveurs permis à `assistant`.
    const fn servers_of(&self, assistant: Assistant) -> &Mutex<Vec<ServerName>> {
        match assistant {
            Assistant::ClaudeCode => &self.allowed_servers,
            Assistant::Codex => &self.codex_allowed_servers,
        }
    }

    /// Ces préférences, dont un fichier illisible vient d'être mis de côté.
    #[must_use]
    pub fn with_set_aside(self) -> Self {
        self.set_aside.store(true, Ordering::SeqCst);
        self
    }
}

impl FakePreferences {
    /// Ces préférences, dont la liste des espaces et le modèle de sens ne se lisent plus.
    #[must_use]
    pub fn with_unreadable(self) -> Self {
        self.unreadable.store(true, Ordering::SeqCst);
        self
    }

    fn readable(&self) -> Result<(), StoreError> {
        if self.unreadable.load(Ordering::SeqCst) {
            Err(StoreError::Unavailable("préférences illisibles".to_owned()))
        } else {
            Ok(())
        }
    }
}

impl Preferences for FakePreferences {
    fn workspaces(&self) -> Result<Workspaces, StoreError> {
        self.readable()?;
        Ok(self
            .workspaces
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone())
    }

    fn save_workspaces(&self, workspaces: &Workspaces) -> Result<(), StoreError> {
        *self
            .workspaces
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = workspaces.clone();
        Ok(())
    }

    fn meaning_model(&self) -> Result<MeaningModel, StoreError> {
        self.readable()?;
        Ok(*self
            .meaning_model
            .lock()
            .unwrap_or_else(PoisonError::into_inner))
    }

    fn save_meaning_model(&self, model: MeaningModel) -> Result<(), StoreError> {
        *self
            .meaning_model
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = model;
        Ok(())
    }

    fn voice_language(&self) -> Result<Option<String>, StoreError> {
        Ok(self
            .voice_language
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone())
    }

    fn save_voice_language(&self, language: Option<&str>) -> Result<(), StoreError> {
        *self
            .voice_language
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = language.map(str::to_owned);
        Ok(())
    }

    fn interface_language(&self) -> Result<Option<String>, StoreError> {
        Ok(self
            .interface_language
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone())
    }

    fn save_interface_language(&self, language: Option<&str>) -> Result<(), StoreError> {
        *self
            .interface_language
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = language.map(str::to_owned);
        Ok(())
    }

    fn voice_shortcut(&self) -> Result<VoiceShortcut, StoreError> {
        Ok(self
            .voice_shortcut
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone())
    }

    fn save_voice_shortcut(&self, shortcut: &VoiceShortcut) -> Result<(), StoreError> {
        *self
            .voice_shortcut
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = shortcut.clone();
        Ok(())
    }

    fn voice_beeps(&self) -> Result<bool, StoreError> {
        Ok(*self
            .voice_beeps
            .lock()
            .unwrap_or_else(PoisonError::into_inner))
    }

    fn save_voice_beeps(&self, beeps: bool) -> Result<(), StoreError> {
        *self
            .voice_beeps
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = beeps;
        Ok(())
    }

    fn annotations_panel(&self) -> Result<AnnotationsPanel, StoreError> {
        Ok(*self
            .annotations_panel
            .lock()
            .unwrap_or_else(PoisonError::into_inner))
    }

    fn save_annotations_panel(&self, panel: AnnotationsPanel) -> Result<(), StoreError> {
        *self
            .annotations_panel
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = panel;
        Ok(())
    }

    fn allowed_servers(&self, assistant: Assistant) -> Result<Vec<ServerName>, StoreError> {
        Ok(self
            .servers_of(assistant)
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone())
    }

    fn save_allowed_servers(
        &self,
        assistant: Assistant,
        servers: &[ServerName],
    ) -> Result<(), StoreError> {
        *self
            .servers_of(assistant)
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = servers.to_vec();
        Ok(())
    }

    fn was_set_aside(&self) -> bool {
        self.set_aside.load(Ordering::SeqCst)
    }
}
