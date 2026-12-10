//! Des préférences qui se lisent mais ne s'écrivent plus (doublure des tests des espaces de travail).

use domain::assistant::Assistant;
use domain::external_servers::ServerName;
use domain::voice_shortcut::VoiceShortcut;

use crate::testing::FakePreferences;
use crate::{Preferences, StoreError, Workspaces};

#[derive(Debug)]
pub(super) struct Unwritable(pub(super) FakePreferences);

impl Preferences for Unwritable {
    fn workspaces(&self) -> Result<Workspaces, StoreError> {
        self.0.workspaces()
    }
    fn save_workspaces(&self, _: &Workspaces) -> Result<(), StoreError> {
        Err(StoreError::Unavailable("lecture seule".into()))
    }
    fn meaning_model(&self) -> Result<domain::MeaningModel, StoreError> {
        self.0.meaning_model()
    }
    fn save_meaning_model(&self, model: domain::MeaningModel) -> Result<(), StoreError> {
        self.0.save_meaning_model(model)
    }
    fn voice_language(&self) -> Result<Option<String>, StoreError> {
        self.0.voice_language()
    }
    fn save_voice_language(&self, language: Option<&str>) -> Result<(), StoreError> {
        self.0.save_voice_language(language)
    }
    fn interface_language(&self) -> Result<Option<String>, StoreError> {
        self.0.interface_language()
    }
    fn save_interface_language(&self, language: Option<&str>) -> Result<(), StoreError> {
        self.0.save_interface_language(language)
    }
    fn voice_shortcut(&self) -> Result<VoiceShortcut, StoreError> {
        self.0.voice_shortcut()
    }
    fn save_voice_shortcut(&self, shortcut: &VoiceShortcut) -> Result<(), StoreError> {
        self.0.save_voice_shortcut(shortcut)
    }
    fn voice_beeps(&self) -> Result<bool, StoreError> {
        self.0.voice_beeps()
    }
    fn save_voice_beeps(&self, beeps: bool) -> Result<(), StoreError> {
        self.0.save_voice_beeps(beeps)
    }
    fn annotations_panel(&self) -> Result<domain::annotations::AnnotationsPanel, StoreError> {
        self.0.annotations_panel()
    }
    fn save_annotations_panel(
        &self,
        panel: domain::annotations::AnnotationsPanel,
    ) -> Result<(), StoreError> {
        self.0.save_annotations_panel(panel)
    }
    fn allowed_servers(&self, assistant: Assistant) -> Result<Vec<ServerName>, StoreError> {
        self.0.allowed_servers(assistant)
    }
    fn save_allowed_servers(
        &self,
        assistant: Assistant,
        servers: &[ServerName],
    ) -> Result<(), StoreError> {
        self.0.save_allowed_servers(assistant, servers)
    }
    fn was_set_aside(&self) -> bool {
        self.0.was_set_aside()
    }
}
