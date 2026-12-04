//! Le nom d'un fichier Markdown : son extension se reconnaît sans tenir compte de la casse
//! (`Clients.MD` est un fichier Markdown comme `Clients.md`), et l'application ne l'écrit qu'en
//! minuscules (fiche 0174). Une seule règle pour tous : la correspondance entre un fichier et le
//! dossier qui porte son nom (fiches d'un CRM, événements d'un agenda 12) la construit par
//! [`FileName::markdown_named`], la remise en minuscules par [`FileName::canonical_markdown`].

use crate::{FileName, InvalidFileName};

/// L'extension d'un fichier Markdown telle que l'application l'écrit.
const CANONICAL: &str = ".md";

impl FileName {
    /// Le nom du fichier Markdown de ce nom principal : `clients` donne `clients.md`.
    ///
    /// # Errors
    ///
    /// [`InvalidFileName`] si le nom obtenu est refusé (vide, caché, séparateur).
    pub fn markdown_named(stem: &str) -> Result<Self, InvalidFileName> {
        Self::parse(&format!("{stem}{CANONICAL}"))
    }

    /// Le nom sans son extension quand c'est un fichier Markdown, quelle que soit la casse de
    /// l'extension (`Clients.MD` donne `Clients`) ; rien pour un canvas.
    #[must_use]
    pub fn markdown_stem(&self) -> Option<&str> {
        (!self.is_canvas()).then(|| self.stem())
    }

    /// Ce nom écrit avec l'extension `.md` en minuscules, quand c'est un fichier Markdown dont
    /// l'extension est écrite autrement (`Clients.MD` donne `Clients.md`) : seule l'extension
    /// change, le nom principal reste tel qu'il est. Rien quand le nom est déjà canonique, ni pour
    /// un canvas.
    #[must_use]
    pub fn canonical_markdown(&self) -> Option<Self> {
        let stem = self.markdown_stem()?;
        (self.as_str() != format!("{stem}{CANONICAL}")).then(|| Self::markdown_named(stem).ok())?
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(text: &str) -> FileName {
        FileName::parse(text).unwrap()
    }

    fn canonical(text: &str) -> Option<String> {
        name(text)
            .canonical_markdown()
            .map(|canonical| canonical.as_str().to_owned())
    }

    #[test]
    fn the_extension_is_known_whatever_its_case() {
        for written in ["Clients.md", "Clients.MD", "Clients.Md", "Clients.mD"] {
            assert_eq!(name(written).markdown_stem(), Some("Clients"), "{written}");
        }
    }

    #[test]
    fn a_canvas_is_not_a_markdown_file() {
        assert_eq!(name("carte.canvas").markdown_stem(), None);
        assert_eq!(name("carte.CANVAS").markdown_stem(), None);
        assert_eq!(canonical("carte.CANVAS"), None);
    }

    #[test]
    fn a_name_without_a_markdown_extension_is_refused_before_it_gets_here() {
        for refused in ["Clients", "Clients.txt", "Clients.md.txt", ".MD", ""] {
            assert!(FileName::parse(refused).is_err(), "{refused}");
        }
    }

    #[test]
    fn only_the_extension_changes_when_it_is_put_back_in_lowercase() {
        assert_eq!(canonical("Clients.MD"), Some("Clients.md".to_owned()));
        assert_eq!(canonical("Clients.Md"), Some("Clients.md".to_owned()));
        assert_eq!(canonical("Clients.mD"), Some("Clients.md".to_owned()));
        assert_eq!(canonical("Ma note.Md"), Some("Ma note.md".to_owned()));
    }

    #[test]
    fn a_canonical_name_stays_as_it_is() {
        assert_eq!(canonical("Clients.md"), None);
        assert_eq!(canonical("clients.md"), None);
    }

    #[test]
    fn dots_spaces_and_unicode_in_the_stem_are_kept_untouched() {
        assert_eq!(
            canonical("Ma.note v1.2.MD"),
            Some("Ma.note v1.2.md".to_owned())
        );
        assert_eq!(canonical("été.MD"), Some("été.md".to_owned()));
        assert_eq!(
            canonical("E\u{301}te\u{301}.Md"),
            Some("E\u{301}te\u{301}.md".to_owned())
        );
        assert_eq!(canonical("A.MD.MD"), Some("A.MD.md".to_owned()));
        assert_eq!(canonical("ÉTÉ.MD"), Some("ÉTÉ.md".to_owned()));
    }

    #[test]
    fn the_file_of_a_stem_is_named_with_the_lowercase_extension() {
        assert_eq!(
            FileName::markdown_named("Clients").unwrap().as_str(),
            "Clients.md"
        );
        assert!(FileName::markdown_named("").is_err());
        assert!(FileName::markdown_named("a/b").is_err());
    }
}
