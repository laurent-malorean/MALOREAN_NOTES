//! L'affichage du panneau des annotations (`doc/specs/annotations.md`, § 2.2) : un réglage de
//! toute l'application, qui vaut pour toutes les notes et se garde d'un lancement à l'autre. Sa
//! seule valeur par défaut est ici.

/// Le panneau des annotations est-il montré à côté du texte (ou en bande dessous) ?
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum AnnotationsPanel {
    /// Montré : la valeur par défaut, tant que rien n'est choisi.
    #[default]
    Shown,
    /// Masqué : le texte prend toute la largeur, les passages restent surlignés.
    Hidden,
}

impl AnnotationsPanel {
    /// Le choix qui dit « montré » (`true`) ou « masqué » (`false`).
    #[must_use]
    pub const fn of_shown(shown: bool) -> Self {
        if shown { Self::Shown } else { Self::Hidden }
    }

    /// Vrai si le panneau est montré.
    #[must_use]
    pub const fn is_shown(self) -> bool {
        matches!(self, Self::Shown)
    }

    /// Vrai pour la valeur par défaut : rien à garder.
    #[must_use]
    pub fn is_default(self) -> bool {
        self == Self::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_panel_is_shown_by_default() {
        assert_eq!(AnnotationsPanel::default(), AnnotationsPanel::Shown);
        assert!(AnnotationsPanel::default().is_shown());
        assert!(AnnotationsPanel::Shown.is_default());
        assert!(!AnnotationsPanel::Hidden.is_default());
    }

    #[test]
    fn shown_and_hidden_go_both_ways() {
        assert_eq!(AnnotationsPanel::of_shown(true), AnnotationsPanel::Shown);
        assert_eq!(AnnotationsPanel::of_shown(false), AnnotationsPanel::Hidden);
        assert!(AnnotationsPanel::Shown.is_shown());
        assert!(!AnnotationsPanel::Hidden.is_shown());
    }
}
