//! Écrire un élément (format `doc/format/inbox.md` § 3) et dire ce qu'il devient, collé dans une
//! note (format § 7).

use super::item::{
    ADDED_KEY, ADDRESS_KEY, FILE_KEY, IMAGE_KEY, InboxContent, InboxItem, KIND_KEY, SITE_KEY,
    SUMMARY_KEY, TITLE_KEY, TYPE, WebPage, clean_text,
};
use crate::crm::header::{Style, scalar_line};
use crate::front_matter::split_exact;
use crate::{AttachmentName, FileName, WebAddress};

/// La clé du type, que tout en-tête de contenu porte.
const TYPE_KEY: &str = "type";
/// Les caractères encodés dans l'adresse d'un lien collé, pour qu'il reste un seul lien.
const ENCODED_IN_ADDRESS: [(char, &str); 2] = [('(', "%28"), (')', "%29")];
/// Les caractères échappés dans le texte d'un lien collé.
const ESCAPED_IN_TITLE: [char; 3] = ['\\', '[', ']'];

/// Le texte de l'élément neuf `item`, dont la note s'appelle `name` : l'en-tête (type, sorte,
/// moment d'ajout, puis ce que la sorte porte), puis son texte (un texte), son adresse (une adresse
/// web) ou le lien vers son fichier (une image, un PDF).
#[must_use]
pub fn new_content(item: &InboxItem, name: &FileName) -> String {
    let mut head = format!(
        "---\n{TYPE_KEY}: {TYPE}\n{KIND_KEY}: {}\n{ADDED_KEY}: {}\n",
        item.kind().name(),
        item.added.label(),
    );
    let mut line = |key: &str, value: &str| {
        head.push_str(&scalar_line(key, value, Style::Line));
        head.push('\n');
    };
    let body = match &item.content {
        InboxContent::Text(text) => clean_text(text),
        InboxContent::WebAddress { address, page } => {
            line(ADDRESS_KEY, address.as_str());
            page_lines(page, &mut line);
            format!("<{}>", address.as_str())
        }
        InboxContent::File(file) => {
            line(FILE_KEY, &file.to_name());
            file.markdown_link(name)
        }
    };
    format!("{head}---\n{}", with_end(&body))
}

/// Les lignes de ce qui a été lu de la page, chacune seulement si elle existe.
fn page_lines(page: &WebPage, line: &mut impl FnMut(&str, &str)) {
    let image = page.image.as_ref().map(AttachmentName::to_name);
    for (key, value) in [
        (TITLE_KEY, page.title.as_deref()),
        (SUMMARY_KEY, page.summary.as_deref()),
        (SITE_KEY, page.site.as_deref()),
        (IMAGE_KEY, image.as_deref()),
    ] {
        if let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) {
            line(key, value);
        }
    }
}

/// Le texte suivi d'un retour à la ligne, rien s'il est vide.
fn with_end(text: &str) -> String {
    if text.is_empty() {
        String::new()
    } else {
        format!("{text}\n")
    }
}

/// Le texte `content` d'un élément texte dont le texte devient `text` : l'en-tête reste identique.
#[must_use]
pub fn with_text(content: &str, text: &str) -> String {
    let (head, _) = split_exact(content);
    format!("{head}{}", with_end(&clean_text(text)))
}

/// Ce qu'un élément devient, collé dans une note.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Pasted<'a> {
    /// Du Markdown à insérer : le texte tel quel, ou le lien `[titre](adresse)` (l'adresse seule
    /// `<adresse>` sans titre lu).
    Markdown(String),
    /// Un fichier à copier dans les pièces jointes de la note, dont le lien sera inséré.
    File(&'a AttachmentName),
}

/// Ce que l'élément qui porte `content` devient, collé dans une note.
#[must_use]
pub fn pasted(content: &InboxContent) -> Pasted<'_> {
    match content {
        InboxContent::Text(text) => Pasted::Markdown(text.clone()),
        InboxContent::WebAddress { address, page } => Pasted::Markdown(web_link(address, page)),
        InboxContent::File(file) => Pasted::File(file),
    }
}

/// Le lien d'une adresse web, titré par le titre de sa page s'il a été lu.
fn web_link(address: &WebAddress, page: &WebPage) -> String {
    let title = page
        .title
        .as_deref()
        .map(str::trim)
        .filter(|title| !title.is_empty());
    match title {
        Some(title) => {
            let mut escaped = String::new();
            for c in title.chars() {
                if ESCAPED_IN_TITLE.contains(&c) {
                    escaped.push('\\');
                }
                escaped.push(c);
            }
            let mut target = address.as_str().to_owned();
            for (c, code) in ENCODED_IN_ADDRESS {
                target = target.replace(c, code);
            }
            format!("[{escaped}]({target})")
        }
        None => format!("<{}>", address.as_str()),
    }
}

#[cfg(test)]
#[path = "item_write_tests.rs"]
mod tests;
