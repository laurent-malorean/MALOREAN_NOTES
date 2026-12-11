//! Le script exécutable d'un faux programme (faux Claude, faux Codex, faux assistant Swift) :
//! l'aide commune des tests qui remplacent un programme lancé par l'application.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;

/// Écrit le script `content` dans `path` et le rend exécutable.
pub(crate) fn executable_script(path: &Path, content: impl AsRef<[u8]>) {
    fs::write(path, content).unwrap();
    fs::set_permissions(path, fs::Permissions::from_mode(0o755)).unwrap();
}
