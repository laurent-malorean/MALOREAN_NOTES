//! Écriture des exports sur le disque du Mac, hors de l'espace de travail.

use std::fs;
use std::io::Write as _;
use std::path::Path;

use application::{ExportStore, ExportedAttachment, StoreError};
use domain::export::ExportDestination;

use crate::fs_temporary::{AtOnce, write_at_once};

/// Écrit les fichiers exportés à l'emplacement choisi dans la fenêtre d'enregistrement.
#[derive(Debug, Clone, Copy, Default)]
pub struct FsExportStore;

fn unavailable(error: &std::io::Error) -> StoreError {
    StoreError::Unavailable(error.to_string())
}

/// Écrit `bytes` à `target` d'un coup : un fichier remplacé l'est entier, jamais à moitié réécrit.
fn write_whole(target: &Path, bytes: &[u8]) -> Result<(), StoreError> {
    write_at_once(target, AtOnce::default(), |file| file.write_all(bytes))
        .map_err(|e| unavailable(&e))
}

impl ExportStore for FsExportStore {
    fn write_markdown(
        &self,
        destination: &ExportDestination,
        text: &str,
        attachments: &[ExportedAttachment],
    ) -> Result<(), StoreError> {
        let folder = Path::new(destination.folder());
        write_whole(Path::new(destination.location()), text.as_bytes())?;
        if attachments.is_empty() {
            return Ok(());
        }
        let attachments_folder = folder.join(destination.attachment_folder());
        fs::create_dir_all(&attachments_folder).map_err(|e| unavailable(&e))?;
        for attachment in attachments {
            let target = attachments_folder.join(attachment.name.to_name());
            write_whole(&target, &attachment.bytes)?;
        }
        Ok(())
    }

    fn write_text(&self, destination: &ExportDestination, text: &str) -> Result<(), StoreError> {
        write_whole(Path::new(destination.location()), text.as_bytes())
    }

    fn write_image(&self, destination: &ExportDestination, bytes: &[u8]) -> Result<(), StoreError> {
        write_whole(Path::new(destination.location()), bytes)
    }
}
