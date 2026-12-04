//! Les pièces jointes des notes de l'espace de travail ouvert, vues depuis l'interface.

use application::use_cases::{AttachFile, AttachmentSource, LinkDestination, OpenLinkTarget};
use domain::NotePath;

use super::Session;
use crate::{ApiError, AttachedFile};

impl Session {
    /// Joint un fichier collé ou glissé à la note ; rend le lien Markdown à insérer.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; chemin invalide, fichier trop
    /// gros, ni image ni PDF, note absente, stockage indisponible, aucun espace de travail ouvert.
    pub fn attach_file(
        &self,
        path: &str,
        source: AttachmentSource<'_>,
        bytes: &[u8],
    ) -> Result<AttachedFile, ApiError> {
        let store = self.store()?;
        let markdown = AttachFile::new(&*store, &*self.clock).execute(
            &NotePath::parse(path)?,
            source,
            bytes,
        )?;
        Ok(AttachedFile { markdown })
    }

    /// Ce que vise la cible d'un lien Markdown de la note, pour l'ouvrir : une adresse web ou
    /// une pièce jointe de la note.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; chemin invalide, lien qui ne vise
    /// ni une adresse web ni une pièce jointe de la note, pièce jointe absente, aucun espace de
    /// travail ouvert.
    pub fn link_destination(&self, path: &str, target: &str) -> Result<LinkDestination, ApiError> {
        let store = self.store()?;
        Ok(OpenLinkTarget::new(&*store).execute(&NotePath::parse(path)?, target)?)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use application::testing::{FakeOpener, FakePreferences, FixedClock, InMemoryNoteStore};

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
    fn a_pasted_image_is_linked_with_the_moment_of_the_clock() {
        let session = opened(&[("voyage.md", "# Voyage")]);
        let pasted = AttachmentSource::Pasted {
            media_type: "image/png",
        };
        let attached = session.attach_file("voyage.md", pasted, b"x").unwrap();
        assert_eq!(
            attached.markdown,
            "![](voyage.assets/image-2026-11-16-1830.png)"
        );
    }

    #[test]
    fn a_dropped_name_the_mac_confuses_with_an_attached_one_gets_a_suffix() {
        let session = opened(&[("voyage.md", "# Voyage")]);
        let drop = |name| {
            let source = AttachmentSource::Dropped { file_name: name };
            session
                .attach_file("voyage.md", source, b"x")
                .unwrap()
                .markdown
        };
        assert_eq!(
            drop("\u{e9}t\u{e9}.png"),
            "![](voyage.assets/\u{e9}t\u{e9}.png)"
        );
        assert_eq!(
            drop("\u{c9}T\u{c9}.PNG"),
            "![](voyage.assets/\u{c9}T\u{c9}-2.png)"
        );
        assert_eq!(
            drop("e\u{301}te\u{301}.png"),
            "![](voyage.assets/e\u{301}te\u{301}-3.png)"
        );
    }

    #[test]
    fn an_attached_pdf_can_be_located_from_its_link() {
        let session = opened(&[("voyage.md", "# Voyage")]);
        let dropped = AttachmentSource::Dropped {
            file_name: "billet.pdf",
        };
        session.attach_file("voyage.md", dropped, b"x").unwrap();
        let destination = session
            .link_destination("voyage.md", "voyage.assets/billet.pdf")
            .unwrap();
        let LinkDestination::Attachment(location) = destination else {
            panic!("pas une pièce jointe : {destination:?}");
        };
        assert_eq!(location.as_str(), "mémoire://voyage.md/billet.pdf");
    }

    #[test]
    fn a_web_address_of_a_link_is_given_to_open() {
        let session = opened(&[("voyage.md", "# Voyage")]);
        let destination = session
            .link_destination("voyage.md", "https://example.com/a")
            .unwrap();
        let LinkDestination::Web(address) = destination else {
            panic!("pas une adresse web : {destination:?}");
        };
        assert_eq!(address.as_str(), "https://example.com/a");
    }

    #[test]
    fn refusals_reach_the_interface_as_messages() {
        let session = opened(&[("voyage.md", "# Voyage")]);
        let dropped = AttachmentSource::Dropped { file_name: "a.txt" };
        let refused = session.attach_file("voyage.md", dropped, b"x").unwrap_err();
        assert!(
            refused.message.contains("« a.txt » ne peut pas être joint"),
            "{refused:?}"
        );
        let invalid = session.attach_file("../x.md", dropped, b"x").unwrap_err();
        assert_eq!(invalid.message, "nom de note invalide : « ../x.md »");
        let elsewhere = session
            .link_destination("voyage.md", "../secret.pdf")
            .unwrap_err();
        assert_eq!(
            elsewhere.message,
            "« ../secret.pdf » n'est pas une pièce jointe de la note"
        );
    }
}
