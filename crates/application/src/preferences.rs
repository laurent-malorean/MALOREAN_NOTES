//! Port des préférences de l'application.

use std::fmt::Debug;

use domain::MeaningModel;
use domain::annotations::AnnotationsPanel;
use domain::assistant::Assistant;
use domain::external_servers::ServerName;
use domain::voice_shortcut::VoiceShortcut;

use crate::{StoreError, Workspaces};

/// Préférences gardées d'un lancement à l'autre.
pub trait Preferences: Send + Sync + Debug {
    /// Les espaces de travail connus, et celui ouvert en dernier ; aucun au premier lancement.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn workspaces(&self) -> Result<Workspaces, StoreError>;

    /// Garde cette liste d'espaces de travail, à la place de la précédente.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_workspaces(&self, workspaces: &Workspaces) -> Result<(), StoreError>;

    /// Le modèle de sens choisi pour toute l'application ; [`MeaningModel::DEFAULT`] tant que
    /// rien n'est choisi, ou si le nom gardé n'est plus celui d'un modèle connu.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn meaning_model(&self) -> Result<MeaningModel, StoreError>;

    /// Garde ce modèle de sens comme choisi, sans toucher au reste des préférences.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_meaning_model(&self, model: MeaningModel) -> Result<(), StoreError>;

    /// La langue de la saisie vocale choisie pour toute l'application (identifiant de langue,
    /// ex. `fr-FR`) ; rien tant qu'aucune n'est choisie : c'est alors la langue du Mac.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn voice_language(&self) -> Result<Option<String>, StoreError>;

    /// Garde cette langue pour la saisie vocale, ou, avec `None`, revient à la langue du Mac,
    /// sans toucher au reste des préférences.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_voice_language(&self, language: Option<&str>) -> Result<(), StoreError>;

    /// La langue de l'interface choisie pour toute l'application (code de langue du catalogue,
    /// ex. `en`) ; rien tant qu'aucune n'est choisie : c'est alors la langue automatique, celle
    /// du Mac.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn interface_language(&self) -> Result<Option<String>, StoreError>;

    /// Garde cette langue pour l'interface, ou, avec `None`, revient à la langue automatique,
    /// sans toucher au reste des préférences.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_interface_language(&self, language: Option<&str>) -> Result<(), StoreError>;

    /// Le raccourci qui démarre et arrête la saisie vocale (fiche 0109) ; Ctrl+Maj+D tant que rien
    /// n'est choisi, ou si le raccourci gardé n'est plus valide.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn voice_shortcut(&self) -> Result<VoiceShortcut, StoreError>;

    /// Garde ce raccourci pour la saisie vocale, sans toucher au reste des préférences.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_voice_shortcut(&self, shortcut: &VoiceShortcut) -> Result<(), StoreError>;

    /// Les bips au début et à la fin de la saisie vocale (fiche 0109) sont-ils voulus ? Non tant
    /// que rien n'est choisi.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn voice_beeps(&self) -> Result<bool, StoreError>;

    /// Garde le choix des bips de la saisie vocale, sans toucher au reste des préférences.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_voice_beeps(&self, beeps: bool) -> Result<(), StoreError>;

    /// L'affichage du panneau des annotations, pour toutes les notes (`doc/specs/annotations.md`,
    /// § 2.2) ; [`AnnotationsPanel::default`] (montré) tant que rien n'est choisi.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn annotations_panel(&self) -> Result<AnnotationsPanel, StoreError>;

    /// Garde l'affichage du panneau des annotations, sans toucher au reste des préférences.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_annotations_panel(&self, panel: AnnotationsPanel) -> Result<(), StoreError>;

    /// Les serveurs MCP extérieurs que l'utilisateur a permis à `assistant` dans sa colonne
    /// (fiches 0105 et 0176), par leur nom ; aucun tant qu'il n'en a pas coché. Chaque assistant a
    /// les siens ; ils valent pour tous les espaces de travail. Un nom illisible est oublié à la
    /// lecture.
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être lues.
    fn allowed_servers(&self, assistant: Assistant) -> Result<Vec<ServerName>, StoreError>;

    /// Garde ces serveurs comme les seuls permis à `assistant`, à la place des précédents, sans
    /// toucher au reste des préférences (ni aux serveurs de l'autre assistant).
    ///
    /// # Errors
    ///
    /// [`StoreError::Unavailable`] si les préférences ne peuvent pas être écrites.
    fn save_allowed_servers(
        &self,
        assistant: Assistant,
        servers: &[ServerName],
    ) -> Result<(), StoreError>;

    /// Vrai si, depuis le lancement, un fichier de préférences illisible a été mis de côté : les
    /// réglages sont repartis de leurs valeurs par défaut, et l'ancien fichier est gardé à côté
    /// (fiche 0147). L'interface le dit à l'utilisateur ; le fait ne s'efface qu'au relancement.
    fn was_set_aside(&self) -> bool;
}
