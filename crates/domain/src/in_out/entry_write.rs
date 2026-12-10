//! Écrire un IN ou un OUT (format `doc/format/in-out.md` § 3) : un geste ne change que la clé
//! touchée, à sa place ; les clés inconnues et ce qui n'a pas changé restent identiques.

use super::entry::{InOrOut, LINK_KEY, MONTH_KEY, SIZE_KEY, YEAR_KEY, kind_of};
use crate::crm::header::{self, Style};
use crate::crm::under_title::{notes_of, text, with_text, written_notes};
use crate::title::{Title, retitled};

/// La clé du type, que tout en-tête de contenu porte.
const TYPE_KEY: &str = "type";

/// Le texte d'un IN ou d'un OUT neuf : l'en-tête (type, taille, mois, année, lien), le titre,
/// puis le texte, s'il y en a un.
#[must_use]
pub fn new_content(entry: &InOrOut) -> String {
    let mut head = format!(
        "---\n{TYPE_KEY}: {}\n{SIZE_KEY}: {}\n{MONTH_KEY}: {}\n{YEAR_KEY}: {}\n",
        entry.kind.name(),
        entry.size.name(),
        entry.month.month(),
        entry.month.year(),
    );
    if let Some(link) = &entry.link {
        head.push_str(&header::scalar_line(LINK_KEY, &wiki(link), Style::Line));
        head.push('\n');
    }
    format!(
        "{head}---\n# {}\n{}",
        entry.title,
        written_notes(&entry.text)
    )
}

/// Le texte `content` d'un IN ou d'un OUT devenu `entry` : seules les clés, le titre et le texte
/// qui diffèrent sont réécrits ; le nom du fichier ne change jamais.
#[must_use]
pub fn changed_content(content: &str, entry: &InOrOut) -> String {
    let mut written = content.to_owned();
    if kind_of(&written) != Some(entry.kind) {
        written = header::with_scalar(&written, TYPE_KEY, Some(entry.kind.name()), Style::Line);
    }
    written = changed_scalar(&written, SIZE_KEY, Some(entry.size.name()), Style::Line);
    written = changed_number(&written, MONTH_KEY, i64::from(entry.month.month()));
    written = changed_number(&written, YEAR_KEY, i64::from(entry.month.year()));
    let link = entry.link.as_deref().map(wiki);
    written = changed_scalar(&written, LINK_KEY, link.as_deref(), Style::Line);
    if Title::of(&written).is_none_or(|title| title.as_str() != entry.title) {
        written = retitled(&written, &entry.title);
    }
    if notes_of(text(&written)) != entry.text.trim() {
        written = with_text(&written, &written_notes(&entry.text));
    }
    written
}

/// `[[titre]]`.
fn wiki(title: &str) -> String {
    format!("[[{title}]]")
}

/// Le texte avec cette valeur pour `key`, réécrit seulement si la valeur lue diffère.
fn changed_scalar(content: &str, key: &str, value: Option<&str>, style: Style) -> String {
    let read = header::scalar(content, key).filter(|read| !read.is_empty());
    if read.as_deref() == value {
        content.to_owned()
    } else {
        header::with_scalar(content, key, value, style)
    }
}

/// Le texte avec ce nombre nu pour `key`, réécrit seulement si le nombre lu diffère.
fn changed_number(content: &str, key: &str, value: i64) -> String {
    let read = header::scalar(content, key).and_then(|read| read.parse::<i64>().ok());
    if read == Some(value) {
        content.to_owned()
    } else {
        header::with_scalar(content, key, Some(&value.to_string()), Style::Bare)
    }
}

#[cfg(test)]
#[path = "entry_write_tests.rs"]
mod tests;
