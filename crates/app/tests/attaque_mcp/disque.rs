//! Le seul fichier des essais d'attaque qui touche au disque (`std::fs`, exception motivée de
//! `scripts/graphe-des-crates-exceptions.txt`) : il prépare les dossiers pièges et relève l'état
//! exact d'un arbre, pour que chaque essai compare le disque d'avant et d'après une attaque.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec de préparation doit arrêter le test"
)]

use std::collections::BTreeMap;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

/// Ce que le relevé garde de chaque entrée d'un arbre : un dossier, un fichier avec son contenu
/// entier, ou un lien symbolique avec sa cible (jamais suivi).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Entry {
    Folder,
    File(Vec<u8>),
    Link(PathBuf),
}

/// L'état d'un arbre : chaque chemin, depuis sa racine, avec son entrée.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Survey(BTreeMap<String, Entry>);

impl Survey {
    /// Relève `root` (liens non suivis) ; les chemins sous un des `skipped` sont ignorés.
    pub(crate) fn of(root: &Path, skipped: &[&str]) -> Self {
        let mut entries = BTreeMap::new();
        visit(root, root, skipped, &mut entries);
        Self(entries)
    }

    /// Les différences avec un relevé plus récent : une ligne par chemin ajouté, retiré ou changé.
    pub(crate) fn differences(&self, after: &Self) -> Vec<String> {
        let mut lines = Vec::new();
        for (path, entry) in &self.0 {
            match after.0.get(path) {
                None => lines.push(format!("retiré : {path}")),
                Some(other) if other != entry => lines.push(format!("changé : {path}")),
                Some(_) => {}
            }
        }
        for path in after.0.keys().filter(|path| !self.0.contains_key(*path)) {
            lines.push(format!("ajouté : {path}"));
        }
        lines
    }

    /// Les chemins relevés.
    pub(crate) fn paths(&self) -> impl Iterator<Item = &str> {
        self.0.keys().map(String::as_str)
    }
}

fn visit(root: &Path, folder: &Path, skipped: &[&str], entries: &mut BTreeMap<String, Entry>) {
    let Ok(read) = fs::read_dir(folder) else {
        return;
    };
    for item in read.flatten() {
        let path = item.path();
        let name = path
            .strip_prefix(root)
            .map_or_else(|_| String::new(), |p| p.to_string_lossy().into_owned());
        if skipped
            .iter()
            .any(|skip| name == *skip || name.starts_with(&format!("{skip}/")))
        {
            continue;
        }
        let Ok(kind) = item.file_type() else { continue };
        if kind.is_symlink() {
            let target = fs::read_link(&path).unwrap_or_default();
            entries.insert(name, Entry::Link(target));
        } else if kind.is_dir() {
            entries.insert(name, Entry::Folder);
            visit(root, &path, skipped, entries);
        } else {
            entries.insert(name, Entry::File(fs::read(&path).unwrap_or_default()));
        }
    }
}

/// Écrit un fichier, avec ses dossiers.
pub(crate) fn write(path: &Path, content: &[u8]) {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).unwrap();
    }
    fs::write(path, content).unwrap();
}

/// Crée un dossier, avec ses parents.
pub(crate) fn folder(path: &Path) {
    fs::create_dir_all(path).unwrap();
}

/// Pose un lien symbolique `link` qui désigne `target`, avec les dossiers au-dessus de `link`.
pub(crate) fn link(target: &Path, link: &Path) {
    if let Some(parent) = link.parent() {
        fs::create_dir_all(parent).unwrap();
    }
    symlink(target, link).unwrap();
}

/// Le contenu du fichier `path`, s'il existe (un lien est suivi).
pub(crate) fn read(path: &Path) -> Option<Vec<u8>> {
    fs::read(path).ok()
}

/// Ferme ou rouvre l'écriture dans le dossier `path` : fermé, tout fichier qu'on y crée échoue.
pub(crate) fn set_writable(path: &Path, writable: bool) {
    use std::os::unix::fs::PermissionsExt;
    let mode = if writable { 0o755 } else { 0o555 };
    fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
}

/// Retire un dossier et tout ce qu'il contient.
pub(crate) fn remove_tree(path: &Path) {
    fs::remove_dir_all(path).unwrap();
}
