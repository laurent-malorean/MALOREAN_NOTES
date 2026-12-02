//! Ce que le journal technique (fiche 0153) dit d'un échec du stockage : jamais le nom d'une note,
//! d'un dossier ou d'une pièce jointe, seulement la sorte d'échec ou la phrase du système.

use crate::StoreError;

impl StoreError {
    /// La cause technique, sans nom de note, de dossier ni de pièce jointe : la phrase du système
    /// pour un stockage qui ne répond pas, un mot fixe pour les autres.
    #[must_use]
    pub fn technical_cause(&self) -> String {
        match self {
            Self::Unavailable(system) => system.clone(),
            Self::NotFound(_) => "note not found".to_owned(),
            Self::AlreadyExists(_) => "note already exists".to_owned(),
            Self::Unreadable(_) => "note not readable as UTF-8".to_owned(),
            Self::FolderNotFound(_) => "folder not found".to_owned(),
            Self::AttachmentAlreadyExists(_) => "attachment already exists".to_owned(),
            Self::AttachmentNotFound(_) => "attachment not found".to_owned(),
            Self::FolderAlreadyExists(_) => "folder already exists".to_owned(),
            Self::VersionNotFound(_) => "version not found".to_owned(),
        }
    }
}

#[cfg(test)]
mod tests {
    use domain::NotePath;

    use super::*;

    #[test]
    fn the_system_phrase_is_kept_and_no_name_is_ever_told() {
        let note = NotePath::parse("Banque/mot-de-passe.md").unwrap();
        assert_eq!(
            StoreError::Unavailable("disque plein (os error 28)".into()).technical_cause(),
            "disque plein (os error 28)"
        );
        for error in [
            StoreError::NotFound(note.clone()),
            StoreError::AlreadyExists(note.clone()),
            StoreError::Unreadable(note),
            StoreError::AttachmentAlreadyExists("secret.pdf".into()),
            StoreError::AttachmentNotFound("secret.pdf".into()),
        ] {
            let cause = error.technical_cause();
            assert!(!cause.contains("mot-de-passe") && !cause.contains("secret"));
        }
    }

    #[test]
    fn each_kind_of_failure_has_its_own_word() {
        let folder = domain::Folder::parse("Banque").unwrap();
        let causes: Vec<String> = [
            StoreError::FolderNotFound(folder.clone()),
            StoreError::FolderAlreadyExists(folder),
            StoreError::VersionNotFound(
                domain::history::Version::parse("2026-11-18 14h30").unwrap(),
            ),
        ]
        .iter()
        .map(StoreError::technical_cause)
        .collect();
        assert_eq!(
            causes,
            [
                "folder not found",
                "folder already exists",
                "version not found"
            ]
        );
    }
}
