//! L'état des composants vu de l'interface (fiche 0169) : pour chaque composant, un état et la
//! raison de cet état, en identifiants fixes. Rust n'envoie aucun texte : l'interface les traduit
//! par son catalogue, et ses types sont générés (une raison de plus côté Rust est une erreur de
//! compilation côté interface tant qu'elle n'a pas son texte).

use domain::health::{Component, ComponentHealth, HealthReason, HealthStatus};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Un composant de l'application.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum ComponentItem {
    /// L'espace de travail ouvert.
    Workspace,
    /// L'index des notes.
    NotesIndex,
    /// La recherche par le sens.
    MeaningSearch,
    /// Le serveur des outils des IA.
    AppTools,
    /// Le journal technique.
    TechnicalLog,
    /// Les préférences.
    Preferences,
}

impl From<Component> for ComponentItem {
    fn from(component: Component) -> Self {
        match component {
            Component::Workspace => Self::Workspace,
            Component::NotesIndex => Self::NotesIndex,
            Component::MeaningSearch => Self::MeaningSearch,
            Component::AppTools => Self::AppTools,
            Component::TechnicalLog => Self::TechnicalLog,
            Component::Preferences => Self::Preferences,
        }
    }
}

/// L'état d'un composant.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum HealthStatusItem {
    /// La vérification l'a vu faire son travail.
    Operational,
    /// Il fonctionne, mais pas entièrement.
    Degraded,
    /// La vérification a vu qu'il ne fonctionne pas.
    Unavailable,
    /// Rien n'a pu être vérifié.
    Unknown,
}

impl From<HealthStatus> for HealthStatusItem {
    fn from(status: HealthStatus) -> Self {
        match status {
            HealthStatus::Operational => Self::Operational,
            HealthStatus::Degraded => Self::Degraded,
            HealthStatus::Unavailable => Self::Unavailable,
            HealthStatus::Unknown => Self::Unknown,
        }
    }
}

/// La raison d'un état : une phrase fixe de l'interface, jamais une valeur de l'utilisateur.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum HealthReasonItem {
    /// Aucun espace de travail n'est ouvert : rien à vérifier.
    NoWorkspaceOpen,
    /// Le dossier de l'espace de travail se lit.
    WorkspaceReadable,
    /// Le dossier de l'espace de travail ne se lit pas.
    WorkspaceUnreadable,
    /// L'index répond et n'est pas en retard sur les notes.
    IndexAnswers,
    /// L'index n'a pas pu suivre un changement : il est à reconstruire.
    IndexToRebuild,
    /// L'index ne répond pas.
    IndexUnreadable,
    /// Le modèle de sens choisi n'est pas (entièrement) téléchargé.
    MeaningModelMissing,
    /// Le modèle est téléchargé en entier et chaque segment a son vecteur.
    MeaningReady,
    /// Des segments n'ont pas encore leur vecteur.
    MeaningVectorsIncomplete,
    /// Le modèle choisi ou l'index de sens ne se lisent pas.
    MeaningUnreadable,
    /// La prise des outils des IA répond.
    ToolsListening,
    /// La prise des outils des IA ne répond pas.
    ToolsClosed,
    /// Le dossier du journal existe et peut être écrit.
    LogWritable,
    /// Le journal n'a pas de dossier : il est muet.
    LogMute,
    /// Le dossier du journal a disparu ou n'est plus écrivable.
    LogFolderUnusable,
    /// Les préférences se lisent.
    PreferencesReadable,
    /// Des préférences illisibles ont été mises de côté.
    PreferencesSetAside,
    /// Les préférences ne se lisent pas.
    PreferencesUnreadable,
    /// Cette vérification n'est pas disponible dans cette application.
    NotCheckable,
}

impl From<HealthReason> for HealthReasonItem {
    fn from(reason: HealthReason) -> Self {
        match reason {
            domain::health::HealthReason::NoWorkspaceOpen => Self::NoWorkspaceOpen,
            domain::health::HealthReason::WorkspaceReadable => Self::WorkspaceReadable,
            domain::health::HealthReason::WorkspaceUnreadable => Self::WorkspaceUnreadable,
            domain::health::HealthReason::IndexAnswers => Self::IndexAnswers,
            domain::health::HealthReason::IndexToRebuild => Self::IndexToRebuild,
            domain::health::HealthReason::IndexUnreadable => Self::IndexUnreadable,
            domain::health::HealthReason::MeaningModelMissing => Self::MeaningModelMissing,
            domain::health::HealthReason::MeaningReady => Self::MeaningReady,
            domain::health::HealthReason::MeaningVectorsIncomplete => {
                Self::MeaningVectorsIncomplete
            }
            domain::health::HealthReason::MeaningUnreadable => Self::MeaningUnreadable,
            domain::health::HealthReason::ToolsListening => Self::ToolsListening,
            domain::health::HealthReason::ToolsClosed => Self::ToolsClosed,
            domain::health::HealthReason::LogWritable => Self::LogWritable,
            domain::health::HealthReason::LogMute => Self::LogMute,
            domain::health::HealthReason::LogFolderUnusable => Self::LogFolderUnusable,
            domain::health::HealthReason::PreferencesReadable => Self::PreferencesReadable,
            domain::health::HealthReason::PreferencesSetAside => Self::PreferencesSetAside,
            domain::health::HealthReason::PreferencesUnreadable => Self::PreferencesUnreadable,
            domain::health::HealthReason::NotCheckable => Self::NotCheckable,
        }
    }
}

/// L'état d'un composant, avec sa raison.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ComponentHealthItem {
    /// Le composant.
    pub component: ComponentItem,
    /// Son état.
    pub status: HealthStatusItem,
    /// La raison de son état.
    pub reason: HealthReasonItem,
}

impl From<ComponentHealth> for ComponentHealthItem {
    fn from(health: ComponentHealth) -> Self {
        Self {
            component: health.component.into(),
            status: health.status().into(),
            reason: health.reason.into(),
        }
    }
}

#[cfg(test)]
mod tests {
    use domain::health::{
        HealthReason, LogFolder, MeaningModelReading, PreferencesReading, ToolsServer,
        index_health, log_health, meaning_health, preferences_health, tools_health,
        workspace_health,
    };

    use super::*;

    /// L'identifiant écrit par serde, sans les guillemets.
    fn written<T: Serialize>(value: T) -> String {
        serde_json::to_string(&value)
            .unwrap()
            .trim_matches('"')
            .to_owned()
    }

    /// Chaque raison que le domaine peut donner, par les décisions qui la produisent.
    fn every_reason() -> Vec<HealthReason> {
        let mut all = vec![
            workspace_health(None).reason,
            workspace_health(Some(true)).reason,
            workspace_health(Some(false)).reason,
            index_health(Some(Ok(domain::health::IndexReading { to_rebuild: false }))).reason,
            index_health(Some(Ok(domain::health::IndexReading { to_rebuild: true }))).reason,
            index_health(Some(Err(()))).reason,
            meaning_health(MeaningModelReading::NotDownloaded, None).reason,
            meaning_health(MeaningModelReading::Unreadable, None).reason,
            tools_health(None).reason,
            tools_health(Some(ToolsServer::Closed)).reason,
            tools_health(Some(ToolsServer::Listening)).reason,
            log_health(Some(LogFolder::Mute)).reason,
            log_health(Some(LogFolder::Unusable)).reason,
            log_health(Some(LogFolder::Writable)).reason,
            preferences_health(PreferencesReading::Unreadable).reason,
            preferences_health(PreferencesReading::SetAside).reason,
            preferences_health(PreferencesReading::Readable).reason,
        ];
        let progress = |segments, with_vector| {
            Some(Ok(domain::health::MeaningProgress {
                segments,
                with_vector,
            }))
        };
        let downloaded = MeaningModelReading::Downloaded;
        all.push(meaning_health(downloaded, progress(1, 1)).reason);
        all.push(meaning_health(downloaded, progress(1, 0)).reason);
        all
    }

    #[test]
    fn every_reason_is_written_as_the_domain_identifier() {
        let all = every_reason();
        assert_eq!(all.len(), 19);
        for reason in all {
            assert_eq!(written(HealthReasonItem::from(reason)), reason.id());
        }
    }

    #[test]
    fn every_component_and_status_is_written_as_the_domain_identifier() {
        for component in Component::ALL {
            assert_eq!(written(ComponentItem::from(component)), component.id());
        }
        for status in [
            HealthStatus::Operational,
            HealthStatus::Degraded,
            HealthStatus::Unavailable,
            HealthStatus::Unknown,
        ] {
            assert_eq!(written(HealthStatusItem::from(status)), status.id());
        }
    }

    #[test]
    fn an_item_carries_the_component_its_status_and_its_reason() {
        let item = ComponentHealthItem::from(tools_health(Some(ToolsServer::Closed)));
        assert_eq!(
            serde_json::to_string(&item).unwrap(),
            r#"{"component":"app-tools","status":"unavailable","reason":"tools-closed"}"#
        );
    }
}
