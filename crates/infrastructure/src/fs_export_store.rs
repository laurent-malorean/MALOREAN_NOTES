//! Écriture des exports sur le disque du Mac, hors de l'espace de travail.

use std::fs;
use std::path::Path;

use application::{ExportStore, ExportedAttachment, StoreError};
use domain::export::ExportDestination;

use crate::fs_temporary::{discard, write_temporary};

/// Écrit les fichiers exportés à l'emplacement choisi dans la fenêtre d'enregistrement.
#[derive(Debug, Clone, Copy, Default)]
pub struct FsExportStore;

fn unavailable(error: &std::io::Error) -> StoreError {
    StoreError::Unavailable(error.to_string())
}

/// Écrit `bytes` à `target`, dans le dossier `folder` : un fichier temporaire à nom unique à côté,
/// puis le renommage. Un fichier remplacé l'est d'un coup, jamais à moitié réécrit ; un renommage
/// refusé ne laisse pas le fichier temporaire derrière lui.
fn write_at_once(folder: &Path, target: &Path, bytes: &[u8]) -> Result<(), StoreError> {
    let temporary = write_temporary(folder, bytes, None).map_err(|e| unavailable(&e))?;
    fs::rename(&temporary, target).map_err(|error| {
        discard(&temporary);
        unavailable(&error)
    })
}

impl ExportStore for FsExportStore {
    fn write_markdown(
        &self,
        destination: &ExportDestination,
        text: &str,
        attachments: &[ExportedAttachment],
    ) -> Result<(), StoreError> {
        let folder = Path::new(destination.folder());
        write_at_once(folder, Path::new(destination.location()), text.as_bytes())?;
        if attachments.is_empty() {
            return Ok(());
        }
        let attachments_folder = folder.join(destination.attachment_folder());
        fs::create_dir_all(&attachments_folder).map_err(|e| unavailable(&e))?;
        for attachment in attachments {
            let target = attachments_folder.join(attachment.name.to_name());
            write_at_once(&attachments_folder, &target, &attachment.bytes)?;
        }
        Ok(())
    }

    fn write_text(&self, destination: &ExportDestination, text: &str) -> Result<(), StoreError> {
        let folder = Path::new(destination.folder());
        write_at_once(folder, Path::new(destination.location()), text.as_bytes())
    }

    fn write_image(&self, destination: &ExportDestination, bytes: &[u8]) -> Result<(), StoreError> {
        let folder = Path::new(destination.folder());
        write_at_once(folder, Path::new(destination.location()), bytes)
    }
}
