//! Les exports d'une note de l'espace de travail ouvert, vus depuis l'interface.

use std::path::{Path, PathBuf};
use std::sync::{Arc, PoisonError};

use application::use_cases::ExportMarkdown;
use application::{AppError, Clipboard, ExportStore};
use domain::NotePath;
use domain::export::{ExportDestination, export_file_name};

use super::Session;
use crate::{ApiError, ExportFile, ExportFormatItem};

/// Combien d'emplacements choisis, pas encore utilisés, la session retient : les plus anciens sont
/// oubliés au-delà.
const MAX_CHOSEN_EXPORTS: usize = 16;

/// Les emplacements que l'utilisateur a choisis dans la fenêtre d'enregistrement du Mac et qu'aucun
/// export n'a encore utilisés (fiche 0147). Un export n'écrit qu'à un emplacement de cette liste,
/// une seule fois : l'interface ne peut pas faire écrire où l'utilisateur n'a pas choisi.
#[derive(Debug, Default)]
pub(super) struct ChosenExports(Vec<String>);

impl ChosenExports {
    fn allow(&mut self, location: &str) {
        if self.0.iter().any(|chosen| chosen == location) {
            return;
        }
        self.0.push(location.to_owned());
        if self.0.len() > MAX_CHOSEN_EXPORTS {
            self.0.remove(0);
        }
    }

    fn take(&mut self, location: &str) -> bool {
        let Some(position) = self.0.iter().position(|chosen| chosen == location) else {
            return false;
        };
        self.0.remove(position);
        true
    }
}

/// Ce que la fenêtre d'enregistrement d'un export propose : où elle s'ouvre, et le nom du fichier.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct ExportProposal {
    /// Le dossier où la fenêtre s'ouvre ; aucun si le Mac n'en donne pas (la fenêtre choisit seule).
    pub(crate) folder: Option<PathBuf>,
    /// Le nom du fichier proposé.
    pub(crate) file_name: String,
}

impl Session {
    /// La même session, qui peut écrire les exports.
    #[must_use]
    pub fn with_exports(mut self, exports: Arc<dyn ExportStore>) -> Self {
        self.exports = Some(exports);
        self
    }

    /// Le nom proposé dans la fenêtre d'enregistrement pour exporter la note titrée `title`.
    #[must_use]
    pub fn export_file_name(&self, title: &str, format: ExportFormatItem) -> String {
        export_file_name(title, format.into())
    }

    /// Le dossier, dans l'espace de travail ouvert, où se trouve la note `path` : celui que la
    /// fenêtre d'enregistrement propose en premier.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si le chemin est invalide ou si aucun espace de travail n'est ouvert.
    pub fn note_folder_location(&self, path: &str) -> Result<String, ApiError> {
        let note = NotePath::parse(path)?;
        let root = self.opened()?.location;
        let folder = note.folder().to_path();
        Ok(if folder.is_empty() {
            root.as_str().to_owned()
        } else {
            format!("{}/{folder}", root.as_str().trim_end_matches('/'))
        })
    }

    /// Ce que propose la fenêtre d'enregistrement pour exporter la note titrée `title` : le dossier
    /// de la note `near` si elle est donnée (l'image d'une carte mentale va à côté de la carte), sinon
    /// `last_folder` (le dossier du dernier export), sinon `documents` (le dossier Documents du Mac) ;
    /// le nom tiré du titre et du format.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si `near` n'est pas un chemin valide ou si aucun espace de travail n'est ouvert.
    pub(crate) fn export_proposal(
        &self,
        title: &str,
        format: ExportFormatItem,
        last_folder: Option<String>,
        near: Option<&str>,
        documents: Option<PathBuf>,
    ) -> Result<ExportProposal, ApiError> {
        let folder = match near {
            Some(note) => Some(self.note_folder_location(note)?),
            None => last_folder,
        };
        Ok(ExportProposal {
            folder: folder.map(PathBuf::from).or(documents),
            file_name: self.export_file_name(title, format),
        })
    }

    /// Le fichier exporté choisi dans la fenêtre d'enregistrement, et son dossier ; rien si
    /// l'utilisateur a annulé.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si l'emplacement choisi n'est pas un texte lisible ou pas un fichier.
    /// L'emplacement choisi devient le seul où un export peut écrire, une fois.
    pub fn chosen_export(&self, file: Option<&Path>) -> Result<Option<ExportFile>, ApiError> {
        let Some(file) = file else {
            return Ok(None);
        };
        let path = file
            .to_str()
            .ok_or_else(|| ApiError::unreadable_folder_name(file))?;
        let destination = ExportDestination::parse(path)?;
        self.chosen_exports
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .allow(destination.location());
        Ok(Some(ExportFile {
            path: destination.location().to_owned(),
            folder: destination.folder().to_owned(),
        }))
    }

    /// L'emplacement `location` d'un export, si l'utilisateur l'a choisi dans la fenêtre
    /// d'enregistrement ([`Session::chosen_export`]) : il ne vaut qu'une fois.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] si l'emplacement n'est pas un chemin complet vers un fichier, ou si
    /// l'utilisateur ne l'a pas choisi (ou l'a déjà utilisé).
    pub fn chosen_destination(&self, location: &str) -> Result<ExportDestination, ApiError> {
        let destination = ExportDestination::parse(location)?;
        let chosen = self
            .chosen_exports
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .take(destination.location());
        if chosen {
            Ok(destination)
        } else {
            Err(ApiError::export_not_chosen(destination.location()))
        }
    }

    /// Exporte la note `path` en Markdown au fichier `destination`, avec ses pièces jointes.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; chemin ou emplacement invalide,
    /// emplacement que l'utilisateur n'a pas choisi, note absente ou illisible, fichier impossible
    /// à écrire, aucun espace de travail ouvert.
    pub fn export_markdown(&self, path: &str, destination: &str) -> Result<(), ApiError> {
        let store = self.store()?;
        let exports = self
            .exports
            .as_deref()
            .ok_or_else(ApiError::exports_unavailable)?;
        let destination = self.chosen_destination(destination)?;
        ExportMarkdown::new(&*store, exports).execute(&NotePath::parse(path)?, &destination)?;
        Ok(())
    }

    /// Écrit l'image d'une carte mentale (octets PNG) au fichier `destination`.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : emplacement invalide ou que
    /// l'utilisateur n'a pas choisi, fichier impossible à écrire, export indisponible.
    pub fn export_image(&self, destination: &str, bytes: &[u8]) -> Result<(), ApiError> {
        let exports = self
            .exports
            .as_deref()
            .ok_or_else(ApiError::exports_unavailable)?;
        let destination = self.chosen_destination(destination)?;
        exports
            .write_image(&destination, bytes)
            .map_err(AppError::from)?;
        Ok(())
    }

    /// La même session, qui peut copier dans le presse-papiers.
    #[must_use]
    pub fn with_clipboard(mut self, clipboard: Arc<dyn Clipboard>) -> Self {
        self.clipboard = Some(clipboard);
        self
    }

    /// Pose une note copiée dans le presse-papiers, en texte mis en forme `html` et en texte
    /// brut `text` à la fois.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : presse-papiers absent ou qui refuse.
    pub fn copy_rich_text(&self, html: &str, text: &str) -> Result<(), ApiError> {
        self.clipboard()?
            .copy_rich_text(html, text)
            .map_err(AppError::from)?;
        Ok(())
    }

    /// Pose le texte Markdown `text` d'une note dans le presse-papiers, en texte brut seul.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : presse-papiers absent ou qui refuse.
    pub fn copy_plain_text(&self, text: &str) -> Result<(), ApiError> {
        self.clipboard()?
            .copy_plain_text(text)
            .map_err(AppError::from)?;
        Ok(())
    }

    /// Le texte brut du presse-papiers du Mac en ce moment, `None` s'il n'en a pas.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : presse-papiers absent.
    pub fn clipboard_plain_text(&self) -> Result<Option<String>, ApiError> {
        Ok(self.clipboard()?.plain_text())
    }

    fn clipboard(&self) -> Result<&dyn Clipboard, ApiError> {
        self.clipboard
            .as_deref()
            .ok_or_else(ApiError::clipboard_unavailable)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{
        FakeOpener, FakePreferences, FixedClock, InMemoryExportStore, InMemoryNoteStore,
    };

    use super::*;

    fn opened(notes: &[(&str, &str)]) -> Session {
        let opener = FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(notes)));
        let session = Session::new(
            Arc::new(opener),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::default()),
        );
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        session
    }

    #[test]
    fn the_dialog_opens_in_the_folder_of_the_note() {
        let session = opened(&[]);
        assert_eq!(
            session
                .note_folder_location("projets/2026/carte.md")
                .unwrap(),
            "/Users/moi/Notes/projets/2026"
        );
        assert_eq!(
            session.note_folder_location("carte.md").unwrap(),
            "/Users/moi/Notes"
        );
        assert!(session.note_folder_location("../x.md").is_err());
        assert!(
            Session::new(
                Arc::new(FakeOpener::new(Arc::new(
                    InMemoryNoteStore::with_notes(&[])
                ))),
                Arc::new(FakePreferences::default()),
                Arc::new(FixedClock::default()),
            )
            .note_folder_location("carte.md")
            .is_err()
        );
    }

    fn proposal(session: &Session, last: Option<&str>, near: Option<&str>) -> ExportProposal {
        session
            .export_proposal(
                "Lundi : bilan",
                ExportFormatItem::Pdf,
                last.map(str::to_owned),
                near,
                Some(PathBuf::from("/Users/moi/Documents")),
            )
            .unwrap()
    }

    #[test]
    fn the_dialog_starts_in_the_folder_of_the_note_then_the_last_export_then_documents() {
        let session = opened(&[]);
        let near = proposal(
            &session,
            Some("/Users/moi/Dernier"),
            Some("projets/carte.md"),
        );
        assert_eq!(near.folder, Some(PathBuf::from("/Users/moi/Notes/projets")));
        let last = proposal(&session, Some("/Users/moi/Dernier"), None);
        assert_eq!(last.folder, Some(PathBuf::from("/Users/moi/Dernier")));
        let documents = proposal(&session, None, None);
        assert_eq!(
            documents.folder,
            Some(PathBuf::from("/Users/moi/Documents"))
        );
        let nowhere = session
            .export_proposal("A", ExportFormatItem::Pdf, None, None, None)
            .unwrap();
        assert_eq!(nowhere.folder, None);
    }

    #[test]
    fn the_dialog_proposes_the_name_of_the_title_and_the_format_and_refuses_a_bad_note() {
        let session = opened(&[]);
        assert_eq!(
            proposal(&session, None, None).file_name,
            "Lundi - bilan.pdf"
        );
        assert!(
            session
                .export_proposal(
                    "A",
                    ExportFormatItem::Pdf,
                    Some("/Users/moi/Dernier".to_owned()),
                    Some("../x.md"),
                    None,
                )
                .is_err()
        );
    }

    #[test]
    fn the_proposed_name_follows_the_title_and_the_format() {
        let session = opened(&[]);
        assert_eq!(
            session.export_file_name("Lundi : bilan", ExportFormatItem::Pdf),
            "Lundi - bilan.pdf"
        );
    }

    #[test]
    fn the_chosen_file_comes_back_with_its_folder() {
        let session = opened(&[]);
        assert_eq!(session.chosen_export(None).unwrap(), None);
        assert_eq!(
            session
                .chosen_export(Some(Path::new("/Users/moi/Documents/Lundi.pdf")))
                .unwrap(),
            Some(ExportFile {
                path: "/Users/moi/Documents/Lundi.pdf".into(),
                folder: "/Users/moi/Documents".into(),
            })
        );
        assert_eq!(
            session
                .chosen_export(Some(Path::new("Lundi.pdf")))
                .unwrap_err()
                .message,
            "emplacement d'export invalide : « Lundi.pdf »"
        );
    }

    /// Fait comme la fenêtre d'enregistrement du Mac : l'utilisateur choisit `location`.
    fn choose(session: &Session, location: &str) {
        session.chosen_export(Some(Path::new(location))).unwrap();
    }

    #[test]
    fn a_note_is_exported_with_its_text_as_it_is() {
        let exports = Arc::new(InMemoryExportStore::default());
        let session = opened(&[("a.md", "# A\ntexte")]).with_exports(Arc::clone(&exports) as _);
        choose(&session, "/Users/moi/Documents/A.md");
        session
            .export_markdown("a.md", "/Users/moi/Documents/A.md")
            .unwrap();
        assert_eq!(
            exports.file("/Users/moi/Documents/A.md"),
            Some(b"# A\ntexte".to_vec())
        );
    }

    #[test]
    fn an_image_is_exported_as_it_is() {
        let exports = Arc::new(InMemoryExportStore::default());
        let session = opened(&[]).with_exports(Arc::clone(&exports) as _);
        choose(&session, "/Users/moi/Documents/Carte.png");
        session
            .export_image("/Users/moi/Documents/Carte.png", b"\x89PNG")
            .unwrap();
        assert_eq!(
            exports.file("/Users/moi/Documents/Carte.png"),
            Some(b"\x89PNG".to_vec())
        );
    }

    #[test]
    fn an_image_refusal_reaches_the_interface_as_a_message() {
        assert_eq!(
            opened(&[])
                .export_image("/Carte.png", b"x")
                .unwrap_err()
                .message,
            "l'export n'est pas disponible"
        );
        let session = opened(&[]).with_exports(Arc::new(InMemoryExportStore::default()) as _);
        assert_eq!(
            session.export_image("Carte.png", b"x").unwrap_err().message,
            "emplacement d'export invalide : « Carte.png »"
        );
    }

    #[test]
    fn refusals_reach_the_interface_as_messages() {
        let without_exports = opened(&[("a.md", "# A")]);
        assert_eq!(
            without_exports
                .export_markdown("a.md", "/A.md")
                .unwrap_err()
                .message,
            "l'export n'est pas disponible"
        );
        let session =
            opened(&[("a.md", "# A")]).with_exports(Arc::new(InMemoryExportStore::default()) as _);
        assert_eq!(
            session.export_markdown("a.md", "A.md").unwrap_err().message,
            "emplacement d'export invalide : « A.md »"
        );
        choose(&session, "/A.md");
        assert_eq!(
            session
                .export_markdown("x.md", "/A.md")
                .unwrap_err()
                .message,
            "la note « x.md » n'existe pas"
        );
    }

    const NOT_CHOSEN: &str = "l'emplacement « /Users/moi/.ssh/authorized_keys » n'a pas été \
choisi dans la fenêtre d'enregistrement : rien n'est écrit";

    #[test]
    fn a_destination_the_user_did_not_choose_is_refused_whatever_it_is_and_nothing_is_written() {
        let exports = Arc::new(InMemoryExportStore::default());
        let session = opened(&[("a.md", "# A")]).with_exports(Arc::clone(&exports) as _);
        choose(&session, "/Users/moi/Documents/A.md");
        let other = "/Users/moi/.ssh/authorized_keys";
        let markdown = session.export_markdown("a.md", other).unwrap_err();
        assert_eq!(markdown.message, NOT_CHOSEN);
        assert_eq!(markdown.key, "erreurs-export-non-choisi");
        assert_eq!(
            session.export_image(other, b"x").unwrap_err().message,
            NOT_CHOSEN
        );
        assert_eq!(
            session.chosen_destination(other).unwrap_err().message,
            NOT_CHOSEN
        );
        assert_eq!(exports.file(other), None);
    }

    #[test]
    fn a_chosen_destination_is_good_for_one_export_only() {
        let exports = Arc::new(InMemoryExportStore::default());
        let session = opened(&[("a.md", "# A")]).with_exports(Arc::clone(&exports) as _);
        choose(&session, "/Users/moi/Documents/A.md");
        session
            .export_markdown("a.md", "/Users/moi/Documents/A.md")
            .unwrap();
        assert_eq!(
            session
                .export_markdown("a.md", "/Users/moi/Documents/A.md")
                .unwrap_err()
                .key,
            "erreurs-export-non-choisi"
        );
        choose(&session, "/Users/moi/Documents/A.md");
        assert!(
            session
                .export_markdown("a.md", "/Users/moi/Documents/A.md")
                .is_ok()
        );
    }

    #[test]
    fn a_pdf_destination_is_taken_once_and_only_if_it_was_chosen() {
        let session = opened(&[]);
        choose(&session, "/Users/moi/Documents/A.pdf");
        assert_eq!(
            session
                .chosen_destination("/Users/moi/Documents/A.pdf")
                .unwrap()
                .location(),
            "/Users/moi/Documents/A.pdf"
        );
        assert!(
            session
                .chosen_destination("/Users/moi/Documents/A.pdf")
                .is_err()
        );
        assert_eq!(
            session.chosen_destination("A.pdf").unwrap_err().message,
            "emplacement d'export invalide : « A.pdf »"
        );
    }

    #[test]
    fn the_user_cancelling_the_dialog_chooses_nothing() {
        let session = opened(&[]);
        assert_eq!(session.chosen_export(None).unwrap(), None);
        assert!(session.chosen_destination("/A.md").is_err());
    }

    #[test]
    fn the_oldest_choices_are_forgotten_beyond_sixteen() {
        let session = opened(&[]);
        for number in 0..17 {
            choose(&session, &format!("/Documents/{number}.md"));
        }
        assert!(session.chosen_destination("/Documents/0.md").is_err());
        assert!(session.chosen_destination("/Documents/1.md").is_ok());
        assert!(session.chosen_destination("/Documents/16.md").is_ok());
    }
}
