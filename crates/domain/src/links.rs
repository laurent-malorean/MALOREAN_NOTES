//! Liens entre notes, à la Obsidian, par le nom seul : `[[titre]]` écrit dans une note désigne la
//! note qui porte ce titre, sans tenir compte des majuscules, des accents ni des espaces en trop.
//!
//! - `[[nom.canvas]]` désigne le canvas dont le nom de fichier est `nom.canvas` ; un titre seul ne
//!   désigne jamais un canvas.
//! - `[[Dossier/titre]]` précise le dossier quand plusieurs contenus portent le même nom.
//! - Un nom porté par plusieurs contenus, sans dossier pour les départager, est un lien ambigu :
//!   il n'ouvre aucun des contenus au hasard ([`Resolution::Ambiguous`]) ; sauf quand l'un d'eux est
//!   le contenu qui porte le lien : il vise alors ce contenu lui-même ([`LinkIndex::resolve_from`]).
//! - `[[Cahier#0007]]` désigne l'entrée numéro 7 d'un cahier de recherche, comme un lien HTML avec
//!   une ancre ([`Resolution::Entry`]) ; le texte entier est d'abord pris pour un titre.

use std::collections::HashMap;

use crate::NotePath;

/// Ce que désigne un lien écrit.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Resolution {
    /// Un seul contenu porte ce nom : le lien l'ouvre.
    Found(NotePath),
    /// Le lien vise l'entrée `number` (à partir de 1) d'un cahier de recherche : `[[Cahier#0007]]`.
    /// Le domaine ne compte pas les entrées : un numéro `0` ou au-delà de la dernière entrée est
    /// donné tel quel, c'est à l'écran de dire que l'entrée est introuvable.
    Entry {
        /// Le cahier de recherche.
        notebook: NotePath,
        /// Le numéro d'entrée écrit.
        number: usize,
    },
    /// Plusieurs contenus portent ce nom : le lien n'en ouvre aucun ; ils sont donnés dans
    /// l'ordre reçu, pour que l'utilisateur précise le dossier.
    Ambiguous(Vec<NotePath>),
    /// Aucun contenu ne porte ce nom.
    Missing,
}

impl Resolution {
    /// Le contenu que le lien désigne pour les liens entrants : celui trouvé, ou le cahier d'une
    /// entrée. Un lien ambigu ou sans contenu n'en désigne aucun.
    #[must_use]
    pub fn designated(&self) -> Option<&NotePath> {
        match self {
            Self::Found(path) | Self::Entry { notebook: path, .. } => Some(path),
            Self::Ambiguous(_) | Self::Missing => None,
        }
    }
}

/// Un contenu qu'un lien peut désigner, tel que le nom, le dossier et le type le rendent.
#[derive(Debug, Clone)]
struct Linkable {
    path: NotePath,
    /// Le nom tel qu'on l'écrit dans un lien : le titre, ou `nom.canvas` pour un canvas.
    written: String,
    /// Le nom, ramené à des mots sans majuscule ni accent.
    name: Vec<String>,
    /// Les dossiers du chemin, de la même façon.
    folder: Vec<String>,
    canvas: bool,
    /// Vrai pour un cahier de recherche : seul lui a des entrées.
    notebook: bool,
}

/// Les contenus que les liens peuvent désigner : retrouve celui que désigne un lien écrit, et
/// donne le lien à écrire pour en désigner un.
#[derive(Debug, Clone, Default)]
pub struct LinkIndex {
    entries: Vec<Linkable>,
    /// Les contenus qui portent un nom, dans l'ordre de `entries` : retrouver un nom ne parcourt
    /// pas tous les contenus (fiche 0160). La clé est le nom ramené à ses mots, précédé de son
    /// genre (canvas ou non).
    by_name: HashMap<NameKey, Vec<usize>>,
    /// La place de chaque chemin dans `entries` (la première, si un chemin était donné deux fois).
    by_path: HashMap<NotePath, usize>,
}

/// Un nom de contenu ramené à ses mots, et si c'est un canvas : deux contenus de même clé portent
/// le même nom.
type NameKey = (bool, String);

fn name_key(words: &[String], canvas: bool) -> NameKey {
    (canvas, words.join(" "))
}

impl LinkIndex {
    /// Les contenus d'un espace de travail, chacun avec son titre affiché. Le nom d'un canvas est
    /// celui de son fichier, sans autre titre.
    #[must_use]
    pub fn new(contents: impl IntoIterator<Item = (NotePath, String)>) -> Self {
        let mut by_name = HashMap::<NameKey, Vec<usize>>::new();
        let mut by_path = HashMap::new();
        let entries: Vec<Linkable> = contents
            .into_iter()
            .enumerate()
            .map(|(place, (path, title))| {
                let canvas = path.name().is_canvas();
                let written = if canvas {
                    format!("{}{CANVAS_EXTENSION}", path.name().stem())
                } else {
                    title
                };
                let name = if canvas {
                    folded(path.name().stem())
                } else {
                    folded(&written)
                };
                let folder = path
                    .folder()
                    .names()
                    .iter()
                    .map(|name| folded(name.as_str()).join(" "))
                    .collect();
                by_name
                    .entry(name_key(&name, canvas))
                    .or_default()
                    .push(place);
                by_path.entry(path.clone()).or_insert(place);
                Linkable {
                    path,
                    written,
                    name,
                    folder,
                    canvas,
                    notebook: false,
                }
            })
            .collect();
        Self {
            entries,
            by_name,
            by_path,
        }
    }

    /// Les contenus donnés sont des cahiers de recherche : un lien peut viser leurs entrées. Les
    /// chemins inconnus de l'index sont ignorés.
    #[must_use]
    pub fn with_notebooks(mut self, notebooks: impl IntoIterator<Item = NotePath>) -> Self {
        for notebook in notebooks {
            if let Some(&place) = self.by_path.get(&notebook) {
                self.entries[place].notebook = true;
            }
        }
        self
    }

    /// Ce que désigne la cible `target` d'un lien : le contenu, plusieurs contenus, ou aucun.
    #[must_use]
    pub fn resolve(&self, target: &str) -> Resolution {
        self.resolve_as(target, None)
    }

    /// Ce que désigne la cible `target` d'un lien écrit dans le contenu `source` : comme
    /// [`Self::resolve`], sauf que le nom que `source` partage avec d'autres contenus la désigne
    /// elle-même, avec ou sans numéro d'entrée (fiche 0107).
    #[must_use]
    pub fn resolve_from(&self, target: &str, source: &NotePath) -> Resolution {
        self.resolve_as(target, Some(source))
    }

    fn resolve_as(&self, target: &str, source: Option<&NotePath>) -> Resolution {
        let named = self.resolve_name(target, source);
        if named != Resolution::Missing {
            return named;
        }
        // Le texte entier n'est le titre de personne : `#` et des chiffres désignent peut-être
        // une entrée d'un cahier.
        let Some((notebook, number)) = entry_number_in(target) else {
            return Resolution::Missing;
        };
        match self.resolve_name(notebook, source) {
            Resolution::Found(path) if self.is_notebook(&path) => Resolution::Entry {
                notebook: path,
                number,
            },
            ambiguous @ Resolution::Ambiguous(_) => ambiguous,
            _ => Resolution::Missing,
        }
    }

    fn is_notebook(&self, path: &NotePath) -> bool {
        self.by_path
            .get(path)
            .is_some_and(|&place| self.entries[place].notebook)
    }

    /// Ce que désigne la cible lue comme un nom, `#` compris : un seul contenu, plusieurs, ou aucun.
    /// Parmi plusieurs, le contenu `source` qui porte le lien l'emporte s'il en fait partie.
    fn resolve_name(&self, target: &str, source: Option<&NotePath>) -> Resolution {
        let target = Target::parse(target);
        let mut found = self.matching(&target.name, target.folder.as_deref(), target.canvas);
        // Un titre qui contient un `/` n'est pas un dossier : le texte entier est alors le titre.
        if found.is_empty() && target.folder.is_some() {
            found = self.matching(&target.whole, None, target.canvas);
        }
        match found.as_slice() {
            [] => Resolution::Missing,
            [only] => Resolution::Found((*only).clone()),
            _ => match source.filter(|source| found.contains(source)) {
                Some(own) => Resolution::Found(own.clone()),
                None => Resolution::Ambiguous(found.into_iter().cloned().collect()),
            },
        }
    }

    /// Le lien à écrire pour désigner le contenu `path` : son nom seul quand il est unique ;
    /// précédé de son dossier quand un autre contenu porte le même nom. `None` si `path` n'est
    /// pas un contenu connu.
    #[must_use]
    pub fn written(&self, path: &NotePath) -> Option<String> {
        let entry = &self.entries[*self.by_path.get(path)?];
        let qualified = format!(
            "{}{FOLDER_SEPARATOR}{}",
            path.folder().to_path(),
            entry.written
        );
        let designates = |text: &str| self.resolve(text) == Resolution::Found(path.clone());
        Some(if designates(&entry.written) {
            entry.written.clone()
        } else {
            qualified
        })
    }

    fn matching(&self, name: &[String], folder: Option<&[String]>, canvas: bool) -> Vec<&NotePath> {
        self.by_name
            .get(&name_key(name, canvas))
            .into_iter()
            .flatten()
            .map(|&place| &self.entries[place])
            .filter(|entry| folder.is_none_or(|folder| entry.folder == folder))
            .map(|entry| &entry.path)
            .collect()
    }
}

#[path = "links_keys.rs"]
mod keys;
pub use keys::{indexed_links, link_keys, written_targets};

#[path = "links_spans.rs"]
mod spans;
pub(crate) use spans::link_spans;
pub use spans::linked_targets;

#[path = "links_target.rs"]
mod target;
pub use target::same_title;
use target::{CANVAS_EXTENSION, FOLDER_SEPARATOR, Target, entry_number_in, folded};

#[cfg(test)]
#[path = "links_entry_tests.rs"]
mod entry_tests;

#[cfg(test)]
#[path = "links_own_tests.rs"]
mod own_tests;

#[cfg(test)]
#[path = "links_edge_space_tests.rs"]
mod edge_space_tests;

#[cfg(test)]
#[path = "links_equivalence_tests.rs"]
mod equivalence_tests;

#[cfg(test)]
#[path = "links_tests.rs"]
mod tests;
