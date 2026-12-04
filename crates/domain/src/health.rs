//! L'état des composants de l'application (fiche 0169) : pour chacun, un état et la raison de cet
//! état, décidés ici d'après ce que la vérification a vu. Rien ici ne lit le disque ni ne mesure :
//! l'application observe, le domaine tranche.
//!
//! Règle : « opérationnel » n'est jamais dit sans preuve. Chaque raison porte son état (un seul),
//! et seules les raisons d'une observation positive sont opérationnelles ; une vérification qui n'a
//! pas pu être faite donne « inconnu ». Une raison est un identifiant fixe (jamais un texte, jamais
//! une valeur de l'utilisateur) : l'interface le traduit par son catalogue.

/// Un composant de l'application dont on peut dire l'état.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Component {
    /// L'espace de travail ouvert : son dossier se lit.
    Workspace,
    /// L'index des notes (mots), qui suit les fichiers.
    NotesIndex,
    /// La recherche par le sens : modèle téléchargé, vecteurs calculés.
    MeaningSearch,
    /// Le serveur des outils des IA : la prise locale où les relais se branchent.
    AppTools,
    /// Le journal technique lui-même : son dossier reçoit les lignes.
    TechnicalLog,
    /// Les préférences de l'application.
    Preferences,
}

impl Component {
    /// Tous les composants, dans l'ordre où ils se montrent.
    pub const ALL: [Self; 6] = [
        Self::Workspace,
        Self::NotesIndex,
        Self::MeaningSearch,
        Self::AppTools,
        Self::TechnicalLog,
        Self::Preferences,
    ];

    /// Son identifiant fixe, le même dans toutes les langues (le diagnostic et l'interface s'en servent).
    #[must_use]
    pub const fn id(self) -> &'static str {
        match self {
            Self::Workspace => "workspace",
            Self::NotesIndex => "notes-index",
            Self::MeaningSearch => "meaning-search",
            Self::AppTools => "app-tools",
            Self::TechnicalLog => "technical-log",
            Self::Preferences => "preferences",
        }
    }
}

/// L'état d'un composant.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HealthStatus {
    /// La vérification a vu le composant faire son travail.
    Operational,
    /// Il fonctionne, mais pas entièrement.
    Degraded,
    /// La vérification a vu qu'il ne fonctionne pas.
    Unavailable,
    /// Rien n'a pu être vérifié : ni preuve qu'il va bien, ni preuve qu'il va mal.
    Unknown,
}

impl HealthStatus {
    /// Son identifiant fixe.
    #[must_use]
    pub const fn id(self) -> &'static str {
        match self {
            Self::Operational => "operational",
            Self::Degraded => "degraded",
            Self::Unavailable => "unavailable",
            Self::Unknown => "unknown",
        }
    }
}

/// La raison d'un état : une phrase fixe, choisie parmi une liste fermée. Elle ne porte aucune
/// valeur : ni titre de note, ni nom, ni chemin, ni secret.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HealthReason {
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
    /// La prise des outils répond.
    ToolsListening,
    /// La prise des outils ne répond pas.
    ToolsClosed,
    /// Le dossier du journal existe et peut être écrit.
    LogWritable,
    /// Le journal n'a pas de dossier : il est muet.
    LogMute,
    /// Le dossier du journal a disparu ou n'est plus écrivable.
    LogFolderUnusable,
    /// Les préférences se lisent.
    PreferencesReadable,
    /// Les préférences étaient illisibles : elles ont été mises de côté, les réglages sont ceux par défaut.
    PreferencesSetAside,
    /// Les préférences ne se lisent pas.
    PreferencesUnreadable,
    /// Cette vérification n'est pas disponible dans cette application.
    NotCheckable,
}

impl HealthReason {
    /// L'état que cette raison justifie.
    #[must_use]
    pub const fn status(self) -> HealthStatus {
        match self {
            Self::WorkspaceReadable
            | Self::IndexAnswers
            | Self::MeaningReady
            | Self::ToolsListening
            | Self::LogWritable
            | Self::PreferencesReadable => HealthStatus::Operational,
            Self::IndexToRebuild | Self::MeaningVectorsIncomplete | Self::PreferencesSetAside => {
                HealthStatus::Degraded
            }
            Self::WorkspaceUnreadable
            | Self::IndexUnreadable
            | Self::MeaningModelMissing
            | Self::MeaningUnreadable
            | Self::ToolsClosed
            | Self::LogMute
            | Self::LogFolderUnusable
            | Self::PreferencesUnreadable => HealthStatus::Unavailable,
            Self::NoWorkspaceOpen | Self::NotCheckable => HealthStatus::Unknown,
        }
    }

    /// Son identifiant fixe.
    #[must_use]
    pub const fn id(self) -> &'static str {
        match self {
            Self::NoWorkspaceOpen => "no-workspace-open",
            Self::WorkspaceReadable => "workspace-readable",
            Self::WorkspaceUnreadable => "workspace-unreadable",
            Self::IndexAnswers => "index-answers",
            Self::IndexToRebuild => "index-to-rebuild",
            Self::IndexUnreadable => "index-unreadable",
            Self::MeaningModelMissing => "meaning-model-missing",
            Self::MeaningReady => "meaning-ready",
            Self::MeaningVectorsIncomplete => "meaning-vectors-incomplete",
            Self::MeaningUnreadable => "meaning-unreadable",
            Self::ToolsListening => "tools-listening",
            Self::ToolsClosed => "tools-closed",
            Self::LogWritable => "log-writable",
            Self::LogMute => "log-mute",
            Self::LogFolderUnusable => "log-folder-unusable",
            Self::PreferencesReadable => "preferences-readable",
            Self::PreferencesSetAside => "preferences-set-aside",
            Self::PreferencesUnreadable => "preferences-unreadable",
            Self::NotCheckable => "not-checkable",
        }
    }
}

/// L'état d'un composant avec sa raison.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ComponentHealth {
    /// Le composant.
    pub component: Component,
    /// La raison de son état.
    pub reason: HealthReason,
}

impl ComponentHealth {
    /// Son état : celui que sa raison justifie.
    #[must_use]
    pub const fn status(&self) -> HealthStatus {
        self.reason.status()
    }
}

const fn health(component: Component, reason: HealthReason) -> ComponentHealth {
    ComponentHealth { component, reason }
}

/// L'espace de travail ouvert : `None` quand aucun n'est ouvert, sinon si son dossier s'est lu.
#[must_use]
pub const fn workspace_health(readable: Option<bool>) -> ComponentHealth {
    let reason = match readable {
        None => HealthReason::NoWorkspaceOpen,
        Some(true) => HealthReason::WorkspaceReadable,
        Some(false) => HealthReason::WorkspaceUnreadable,
    };
    health(Component::Workspace, reason)
}

/// Ce que la vérification de l'index a vu quand il a répondu.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct IndexReading {
    /// L'index n'a pas pu suivre un changement de fichier.
    pub to_rebuild: bool,
}

/// L'index des notes : `None` quand aucun espace n'est ouvert, `Some(Err(()))` quand il ne répond
/// pas, sinon ce qu'il a dit.
#[must_use]
pub const fn index_health(reading: Option<Result<IndexReading, ()>>) -> ComponentHealth {
    let reason = match reading {
        None => HealthReason::NoWorkspaceOpen,
        Some(Err(())) => HealthReason::IndexUnreadable,
        Some(Ok(IndexReading { to_rebuild: true })) => HealthReason::IndexToRebuild,
        Some(Ok(IndexReading { to_rebuild: false })) => HealthReason::IndexAnswers,
    };
    health(Component::NotesIndex, reason)
}

/// L'avancement de l'index de sens de l'espace ouvert.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct MeaningProgress {
    /// Les segments gardés.
    pub segments: usize,
    /// Parmi eux, ceux qui ont leur vecteur pour le modèle choisi.
    pub with_vector: usize,
}

/// Ce que la vérification de la recherche par le sens a vu du modèle choisi.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MeaningModelReading {
    /// Le choix du modèle ne s'est pas lu.
    Unreadable,
    /// Le modèle choisi n'est pas (entièrement) téléchargé.
    NotDownloaded,
    /// Le modèle choisi est téléchargé, tous ses fichiers de la bonne taille.
    Downloaded,
}

/// La recherche par le sens. Sans modèle téléchargé, elle est indisponible, avec ou sans espace
/// ouvert ; avec lui, il faut l'index de sens de l'espace ouvert pour en dire plus : `None` quand
/// aucun espace n'est ouvert, `Some(Err(()))` quand l'index de sens ne répond pas.
#[must_use]
pub const fn meaning_health(
    model: MeaningModelReading,
    index: Option<Result<MeaningProgress, ()>>,
) -> ComponentHealth {
    let reason = match (model, index) {
        (MeaningModelReading::Unreadable, _) | (_, Some(Err(()))) => {
            HealthReason::MeaningUnreadable
        }
        (MeaningModelReading::NotDownloaded, _) => HealthReason::MeaningModelMissing,
        (MeaningModelReading::Downloaded, None) => HealthReason::NoWorkspaceOpen,
        (MeaningModelReading::Downloaded, Some(Ok(progress))) => {
            if progress.with_vector < progress.segments {
                HealthReason::MeaningVectorsIncomplete
            } else {
                HealthReason::MeaningReady
            }
        }
    };
    health(Component::MeaningSearch, reason)
}

/// Ce que la vérification a vu de la prise des outils des IA.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ToolsServer {
    /// La prise n'est pas ouverte, ou ne répond pas.
    Closed,
    /// Une connexion à la prise est acceptée.
    Listening,
}

/// Le serveur des outils des IA : `None` quand l'application ne sait pas le vérifier.
#[must_use]
pub const fn tools_health(server: Option<ToolsServer>) -> ComponentHealth {
    let reason = match server {
        None => HealthReason::NotCheckable,
        Some(ToolsServer::Closed) => HealthReason::ToolsClosed,
        Some(ToolsServer::Listening) => HealthReason::ToolsListening,
    };
    health(Component::AppTools, reason)
}

/// Ce que la vérification a vu du dossier du journal technique.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LogFolder {
    /// Le journal n'a pas de dossier.
    Mute,
    /// Son dossier a disparu ou n'est plus écrivable.
    Unusable,
    /// Son dossier existe et peut être écrit.
    Writable,
}

/// Le journal technique : `None` quand l'application ne sait pas le vérifier.
#[must_use]
pub const fn log_health(folder: Option<LogFolder>) -> ComponentHealth {
    let reason = match folder {
        None => HealthReason::NotCheckable,
        Some(LogFolder::Mute) => HealthReason::LogMute,
        Some(LogFolder::Unusable) => HealthReason::LogFolderUnusable,
        Some(LogFolder::Writable) => HealthReason::LogWritable,
    };
    health(Component::TechnicalLog, reason)
}

/// Ce que la vérification a vu des préférences.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PreferencesReading {
    /// Elles ne se lisent pas.
    Unreadable,
    /// Elles se lisent, mais un fichier illisible a été mis de côté depuis le lancement.
    SetAside,
    /// Elles se lisent, rien n'a été mis de côté.
    Readable,
}

/// Les préférences.
#[must_use]
pub const fn preferences_health(reading: PreferencesReading) -> ComponentHealth {
    let reason = match reading {
        PreferencesReading::Unreadable => HealthReason::PreferencesUnreadable,
        PreferencesReading::SetAside => HealthReason::PreferencesSetAside,
        PreferencesReading::Readable => HealthReason::PreferencesReadable,
    };
    health(Component::Preferences, reason)
}

#[cfg(test)]
#[path = "health_tests.rs"]
mod tests;
