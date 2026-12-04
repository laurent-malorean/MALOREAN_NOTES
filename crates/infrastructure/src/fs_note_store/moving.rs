//! Les déplacements de fichiers de note : une note ne change jamais de place sans ses pièces
//! jointes.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// Renomme le dossier de pièces jointes `(from, to)` d'une note qui vient de changer de place ; s'il
/// ne peut pas suivre, la note revient à sa place d'avant (`(current, original)`) : jamais une note
/// d'un côté et ses pièces jointes de l'autre, et l'utilisateur peut recommencer. L'erreur rendue
/// est celle des pièces jointes ; si la note ne peut pas revenir non plus, le journal technique le
/// dit.
pub(super) fn rename_attachments(
    (from, to): (&Path, &Path),
    (current, original): (&Path, &Path),
) -> io::Result<()> {
    let Err(error) = fs::rename(from, to) else {
        return Ok(());
    };
    if let Err(undo) = fs::rename(current, original) {
        tracing::warn!(
            operation = "move-note",
            result = "rollback-failed",
            cause = %undo,
            "la note déplacée n'a pas pu revenir à sa place après l'échec de ses pièces jointes"
        );
    }
    Err(error)
}

/// Déplace un fichier de note et, s'il existe, son dossier de pièces jointes (voir
/// [`rename_attachments`]).
pub(super) fn move_with_attachments(
    (note, attachments): (PathBuf, PathBuf),
    (to_note, to_attachments): (PathBuf, PathBuf),
) -> io::Result<()> {
    fs::rename(&note, &to_note)?;
    if attachments.is_dir() {
        rename_attachments((&attachments, &to_attachments), (&to_note, &note))?;
    }
    Ok(())
}

/// Déplace un dossier à `target`, en créant les dossiers qui manquent au-dessus.
pub(super) fn move_into_place(folder: &Path, target: &Path) -> io::Result<()> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::rename(folder, target)
}
