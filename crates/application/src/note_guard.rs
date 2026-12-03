//! La garde d'une note, que le port `NoteStore` donne le temps d'un enregistrement.

use std::fmt::Debug;

/// Ce que garde une note le temps d'un enregistrement : tant qu'il vit, aucune autre écriture,
/// aucun déplacement ni aucune mise à la corbeille de cette note n'a lieu dans le stockage. La
/// même tâche peut reprendre la garde d'une note qu'elle garde déjà (ses propres écritures).
#[must_use = "la garde ne protège la note que tant qu'elle est gardée"]
pub struct NoteGuard<'a> {
    release: Option<Box<dyn FnOnce() + 'a>>,
}

impl<'a> NoteGuard<'a> {
    /// Une garde qui exécute `release` quand elle est lâchée.
    pub fn new(release: impl FnOnce() + 'a) -> Self {
        Self {
            release: Some(Box::new(release)),
        }
    }
}

impl Debug for NoteGuard<'_> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("NoteGuard")
            .field("held", &self.release.is_some())
            .finish()
    }
}

impl Drop for NoteGuard<'_> {
    fn drop(&mut self) {
        if let Some(release) = self.release.take() {
            release();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::NoteGuard;

    #[test]
    fn a_guard_tells_that_it_holds_its_note() {
        let guard = NoteGuard::new(|| {});
        assert_eq!(format!("{guard:?}"), "NoteGuard { held: true }");
    }
}
