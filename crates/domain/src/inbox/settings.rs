//! Les réglages de l'Inbox d'un espace de travail (spécification § 4) : activée ou non. Gardés dans
//! les préférences de l'application, jamais dans l'espace de travail.

use super::error::InboxError;

/// Les réglages de l'Inbox d'un espace de travail ; par défaut, elle n'est pas activée (la seule
/// valeur par défaut, celle de Rust).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct InboxSettings {
    /// L'Inbox est activée.
    pub active: bool,
}

impl InboxSettings {
    /// Les mêmes réglages si l'Inbox est activée.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si elle ne l'est pas.
    pub fn activated(self) -> Result<Self, InboxError> {
        if self.active {
            Ok(self)
        } else {
            Err(InboxError::Inactive)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_inbox_is_off_by_default_and_refused_while_off() {
        assert!(!InboxSettings::default().active);
        assert_eq!(
            InboxSettings::default().activated(),
            Err(InboxError::Inactive)
        );
        let on = InboxSettings { active: true };
        assert_eq!(on.activated(), Ok(on));
    }
}
