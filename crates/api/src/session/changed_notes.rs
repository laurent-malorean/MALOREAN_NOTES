//! Les notes qu'un assistant a écrites pendant un tour, déduites de ses événements, par le même
//! code pour Claude Code et pour Codex (fiche 0176).

use std::collections::HashMap;
use std::path::Path;

use application::WorkspaceLocation;
use domain::NotePath;
use domain::claude::{ActionId, ActionKind, ActionOutcome, ClaudeEvent};

/// Suit les créations et modifications de fichiers d'un tour, pour annoncer chaque note de
/// l'espace de travail que l'assistant a réussi à écrire.
pub(super) struct ChangedNotes<'a> {
    workspace: &'a Path,
    /// Les écritures lancées sur une note, en attente de leur issue.
    writing: HashMap<ActionId, NotePath>,
}

impl<'a> ChangedNotes<'a> {
    pub(super) fn new(workspace: &'a WorkspaceLocation) -> Self {
        Self {
            workspace: Path::new(workspace.as_str()),
            writing: HashMap::new(),
        }
    }

    /// Le chemin depuis l'espace de travail de la note que l'événement dit écrite, s'il y en a une.
    pub(super) fn follow(&mut self, event: &ClaudeEvent) -> Option<String> {
        match event {
            ClaudeEvent::ActionStarted { action, .. }
                if matches!(action.kind, ActionKind::Write | ActionKind::Edit) =>
            {
                if let Some(note) = action.target.as_deref().and_then(|t| self.note_at(t)) {
                    self.writing.insert(action.id.clone(), note);
                }
                None
            }
            ClaudeEvent::ActionFinished { id, outcome } => self
                .writing
                .remove(id)
                .filter(|_| *outcome == ActionOutcome::Succeeded)
                .map(|note| note.to_path()),
            _ => None,
        }
    }

    /// La note que désigne le fichier `target` (absolu, ou relatif à l'espace de travail), s'il
    /// est une note de l'espace de travail.
    fn note_at(&self, target: &str) -> Option<NotePath> {
        let file = self.workspace.join(target);
        let relative = file.strip_prefix(self.workspace).ok()?.to_str()?;
        NotePath::parse(relative).ok()
    }
}
