//! Ce que l'Inbox refuse, avec les mêmes mots pour l'écran et pour les IA.

use std::fmt;

/// Un geste de l'Inbox refusé.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum InboxError {
    /// L'Inbox n'est pas activée dans cet espace de travail.
    Inactive,
    /// Le texte à ajouter est vide ou fait seulement d'espaces.
    EmptyText,
    /// Le fichier n'est ni une image, ni un PDF, ni un texte (`.txt`, `.md`) ; porte son nom.
    RefusedFile(String),
    /// La note n'est pas un élément du dossier `inbox/`.
    NotAnItem,
    /// L'élément n'existe plus.
    Gone,
    /// L'élément n'est pas un texte : son texte ne se modifie pas.
    NotAText,
    /// Une image ou un PDF ne se colle pas à cet endroit (un cahier de recherche, un contenu qui
    /// n'est pas une note).
    NotPastableHere,
}

impl fmt::Display for InboxError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Inactive => f.write_str("L'Inbox n'est pas activée dans cet espace de travail."),
            Self::EmptyText => f.write_str("Le texte est vide."),
            Self::RefusedFile(name) => write!(
                f,
                "« {name} » est refusé : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), les PDF et les fichiers .txt et .md."
            ),
            Self::NotAnItem => f.write_str("Cette note n'est pas un élément de l'Inbox."),
            Self::Gone => f.write_str("Cet élément n'est plus dans l'Inbox."),
            Self::NotAText => f.write_str("Cet élément n'est pas un texte."),
            Self::NotPastableHere => f.write_str(
                "Cet élément ne se colle pas ici : il reste dans l'Inbox. Une image ou un PDF se colle dans une note.",
            ),
        }
    }
}

impl std::error::Error for InboxError {}

impl crate::HasErrorText for InboxError {
    fn error_text(&self) -> crate::ErrorText {
        use crate::ErrorText;
        match self {
            Self::Inactive => ErrorText::new("erreurs-inbox-pas-activee"),
            Self::EmptyText => ErrorText::new("erreurs-inbox-texte-vide"),
            Self::RefusedFile(name) => {
                ErrorText::new("erreurs-inbox-fichier-refuse").with("nom", name)
            }
            Self::NotAnItem => ErrorText::new("erreurs-inbox-pas-un-element"),
            Self::Gone => ErrorText::new("erreurs-inbox-disparu"),
            Self::NotAText => ErrorText::new("erreurs-inbox-pas-un-texte"),
            Self::NotPastableHere => ErrorText::new("erreurs-inbox-collage-refuse"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::HasErrorText;

    fn all() -> [InboxError; 7] {
        [
            InboxError::Inactive,
            InboxError::EmptyText,
            InboxError::RefusedFile("a.zip".to_owned()),
            InboxError::NotAnItem,
            InboxError::Gone,
            InboxError::NotAText,
            InboxError::NotPastableHere,
        ]
    }

    #[test]
    fn each_refusal_is_said_in_french() {
        let said: Vec<String> = all().iter().map(ToString::to_string).collect();
        assert_eq!(
            said,
            [
                "L'Inbox n'est pas activée dans cet espace de travail.",
                "Le texte est vide.",
                "« a.zip » est refusé : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG), les PDF et les fichiers .txt et .md.",
                "Cette note n'est pas un élément de l'Inbox.",
                "Cet élément n'est plus dans l'Inbox.",
                "Cet élément n'est pas un texte.",
                "Cet élément ne se colle pas ici : il reste dans l'Inbox. Une image ou un PDF se colle dans une note.",
            ]
        );
    }

    #[test]
    fn each_refusal_has_its_key_and_a_refused_file_names_it() {
        let keys: Vec<&str> = all().iter().map(|e| e.error_text().key()).collect();
        assert_eq!(
            keys,
            [
                "erreurs-inbox-pas-activee",
                "erreurs-inbox-texte-vide",
                "erreurs-inbox-fichier-refuse",
                "erreurs-inbox-pas-un-element",
                "erreurs-inbox-disparu",
                "erreurs-inbox-pas-un-texte",
                "erreurs-inbox-collage-refuse",
            ]
        );
        assert_eq!(
            InboxError::RefusedFile("a.zip".to_owned())
                .error_text()
                .params(),
            [("nom", "a.zip".to_owned())]
        );
    }
}
