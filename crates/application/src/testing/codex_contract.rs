//! Contrat de Codex : joué à l'identique sur le faux et sur l'adaptateur qui lance le programme
//! `codex` (lui-même remplacé, dans les tests, par un faux Codex qui rejoue un flux enregistré).

use domain::claude::ClaudeEvent;
use domain::external_servers::ExternalServer;

use crate::testing::assistant_contract::{AssistantCases, assistant_turns_contract};
use crate::{Codex, CodexModelInfo, CodexStatus, WorkspaceLocation};

/// Deux Codex préparés pour le contrat, dans l'espace de travail `workspace`.
#[derive(Debug)]
pub struct Codexes<'a> {
    /// L'espace de travail où chaque tour est joué.
    pub workspace: WorkspaceLocation,
    /// Un Codex connecté, dont chaque tour annonce `replayed`, puis se termine.
    pub replaying: &'a dyn Codex,
    /// Les événements annoncés par chaque tour de `replaying`.
    pub replayed: Vec<ClaudeEvent>,
    /// Les modèles que donne `replaying`.
    pub models: Vec<CodexModelInfo>,
    /// Les serveurs MCP extérieurs que donne `replaying`.
    pub servers: Vec<ExternalServer>,
    /// Un Codex dont chaque tour annonce au moins un événement, puis attend d'être arrêté.
    pub hanging: &'a dyn Codex,
}

/// Joue tout le contrat : celui des tours, commun aux assistants, puis l'état, les modèles et les
/// serveurs d'un Codex connecté.
pub fn codex_contract(codexes: &Codexes<'_>) {
    assert!(matches!(codexes.replaying.status(), CodexStatus::Ready(_)));
    assert_eq!(codexes.replaying.models(), Ok(codexes.models.clone()));
    assert_eq!(
        codexes.replaying.external_servers(),
        Ok(codexes.servers.clone())
    );
    assistant_turns_contract(&AssistantCases {
        workspace: &codexes.workspace,
        replaying: &codexes.replaying,
        replayed: &codexes.replayed,
        hanging: &codexes.hanging,
    });
}
