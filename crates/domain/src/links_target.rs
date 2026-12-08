//! La lecture d'une cible de lien écrite : son dossier, son nom ramené à des mots sans majuscule ni
//! accent, son extension `.canvas` et son numéro d'entrée `#0007`. Les règles de comparaison des
//! noms sont ici ; l'index des liens (`links.rs`) s'en sert pour désigner un contenu.

use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

/// Sépare le dossier du nom dans un lien : `[[Dossier/titre]]`.
pub(super) const FOLDER_SEPARATOR: char = '/';
/// L'extension qui fait d'un nom celui d'un canvas : `[[nom.canvas]]`.
pub(super) const CANVAS_EXTENSION: &str = ".canvas";
/// Sépare le cahier du numéro de son entrée : `[[Cahier#0007]]`.
const ENTRY_MARK: char = '#';

/// Vrai si les deux titres désignent la même note : mêmes mots, majuscules et accents ignorés.
#[must_use]
pub fn same_title(a: &str, b: &str) -> bool {
    folded(a) == folded(b)
}

/// Une cible de lien lue : son dossier s'il est écrit, son nom, et si c'est un canvas.
pub(super) struct Target {
    pub(super) folder: Option<Vec<String>>,
    pub(super) name: Vec<String>,
    /// Le texte entier, dossier compris, quand le titre d'un contenu contient lui-même un `/`.
    pub(super) whole: Vec<String>,
    pub(super) canvas: bool,
}

impl Target {
    pub(super) fn parse(text: &str) -> Self {
        let text = text.trim();
        let (without_extension, canvas) = strip_canvas(text);
        let (folder, name) = match without_extension.rsplit_once(FOLDER_SEPARATOR) {
            Some((folder, name)) => (Some(folded_path(folder)), name),
            None => (None, without_extension),
        };
        Self {
            folder,
            name: folded(name),
            whole: folded(without_extension),
            canvas,
        }
    }
}

/// Le texte sans l'extension `.canvas` (majuscules ignorées), et vrai s'il l'avait.
fn strip_canvas(text: &str) -> (&str, bool) {
    let cut = text.len().saturating_sub(CANVAS_EXTENSION.len());
    match text.get(cut..) {
        Some(end) if cut > 0 && end.eq_ignore_ascii_case(CANVAS_EXTENSION) => (&text[..cut], true),
        _ => (text, false),
    }
}

/// Les dossiers d'un chemin écrit, chacun ramené à des mots ; les noms vides sont ignorés.
fn folded_path(path: &str) -> Vec<String> {
    path.split(FOLDER_SEPARATOR)
        .map(|name| folded(name).join(" "))
        .filter(|name| !name.is_empty())
        .collect()
}

/// Le cahier et le numéro d'entrée d'une cible qui se termine par `#` et des chiffres seuls
/// (`Cahier#0007`) ; rien si `#` n'est pas suivi de chiffres seuls, ou d'un nombre trop grand.
pub(super) fn entry_number_in(target: &str) -> Option<(&str, usize)> {
    let (notebook, digits) = target.trim().rsplit_once(ENTRY_MARK)?;
    // Des chiffres seuls : `parse` refuse déjà le texte vide, et accepterait un `+` devant le nombre.
    if !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    Some((notebook, digits.parse().ok()?))
}

pub(super) fn folded(title: &str) -> Vec<String> {
    title
        .split_whitespace()
        .map(|word| {
            word.chars()
                .flat_map(char::to_lowercase)
                .nfd()
                .filter(|c| !is_combining_mark(*c))
                .collect()
        })
        .collect()
}

#[cfg(test)]
#[path = "links_target_tests.rs"]
mod tests;
