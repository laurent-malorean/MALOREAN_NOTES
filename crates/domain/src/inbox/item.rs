//! Un élément de l'Inbox (spécification `doc/specs/inbox.md`, format `doc/format/inbox.md` § 3) :
//! une note du dossier `inbox/` dont l'en-tête déclare `type: inbox`, avec sa sorte et son moment
//! d'ajout ; un texte, une adresse web (et ce qui a été lu de sa page), ou le fichier d'une image
//! ou d'un PDF rangé dans ses pièces jointes.

use std::fmt;

use super::week::IsoWeek;
use crate::crm::header;
use crate::front_matter::{declared_type, split};
use crate::{AttachmentKind, AttachmentName, Moment, WebAddress};

/// La valeur de `type:` d'un élément.
pub const TYPE: &str = "inbox";

/// Les clés de l'en-tête d'un élément.
pub(super) const KIND_KEY: &str = "sorte";
pub(super) const ADDED_KEY: &str = "ajout";
pub(super) const ADDRESS_KEY: &str = "adresse";
pub(super) const TITLE_KEY: &str = "titre";
pub(super) const SUMMARY_KEY: &str = "resume";
pub(super) const SITE_KEY: &str = "site";
pub(super) const IMAGE_KEY: &str = "image";
pub(super) const FILE_KEY: &str = "fichier";

/// Le nombre de lignes de l'aperçu d'un texte.
pub const PREVIEW_LINES: usize = 3;

/// La sorte d'un élément.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum InboxKind {
    /// Un texte Markdown.
    Text,
    /// Une adresse web.
    WebAddress,
    /// Une image.
    Image,
    /// Un PDF.
    Pdf,
}

impl InboxKind {
    /// Les quatre sortes.
    pub const ALL: [Self; 4] = [Self::Text, Self::WebAddress, Self::Image, Self::Pdf];

    /// Son nom, tel que l'écrit `sorte:`.
    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::Text => "texte",
            Self::WebAddress => "adresse-web",
            Self::Image => "image",
            Self::Pdf => "pdf",
        }
    }

    /// Celle qui porte ce nom, en minuscules seulement.
    #[must_use]
    pub fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|kind| kind.name() == name)
    }
}

/// Ce qui a été lu de la page d'une adresse web, une seule fois, à l'ajout ; tout est facultatif.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct WebPage {
    /// Le titre de la page.
    pub title: Option<String>,
    /// Son résumé, à défaut le début de l'article.
    pub summary: Option<String>,
    /// Le nom du site.
    pub site: Option<String>,
    /// La copie locale de son image, rangée dans les pièces jointes de l'élément.
    pub image: Option<AttachmentName>,
}

/// Ce que porte un élément, selon sa sorte.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum InboxContent {
    /// Un texte Markdown, sans lignes vides au début ni espaces à la fin.
    Text(String),
    /// Une adresse web, et ce qui a été lu de sa page.
    WebAddress {
        /// L'adresse `http` ou `https`.
        address: WebAddress,
        /// Ce qui a été lu de la page.
        page: WebPage,
    },
    /// Le fichier d'une image ou d'un PDF, dans les pièces jointes de l'élément.
    File(AttachmentName),
}

/// Un élément lu ou à écrire.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InboxItem {
    /// Son moment d'ajout.
    pub added: Moment,
    /// La semaine de son moment d'ajout.
    pub week: IsoWeek,
    /// Ce qu'il porte.
    pub content: InboxContent,
}

/// Pourquoi un élément est laissé de côté : jamais modifié ni effacé, seulement signalé.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InboxUnreadable {
    /// Sa sorte est absente ou inconnue.
    Kind,
    /// Son moment d'ajout est absent ou faux.
    Added,
    /// L'adresse d'une adresse web est absente ou n'est pas `http` ou `https`.
    Address,
    /// Le fichier d'une image ou d'un PDF est absent ou n'est pas de sa sorte.
    File,
}

impl InboxUnreadable {
    /// Le nom de la raison, que l'interface reçoit.
    #[must_use]
    pub fn key(self) -> &'static str {
        match self {
            Self::Kind => "kind",
            Self::Added => "added",
            Self::Address => "address",
            Self::File => "file",
        }
    }
}

impl fmt::Display for InboxUnreadable {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::Kind => "La sorte est absente ou inconnue.",
            Self::Added => "Le moment d'ajout est absent ou faux.",
            Self::Address => "L'adresse est absente ou n'est pas une adresse web.",
            Self::File => "Le fichier est absent ou n'est pas de sa sorte.",
        })
    }
}

/// Le texte sans ses lignes vides du début ni ses espaces de fin.
#[must_use]
pub fn clean_text(text: &str) -> String {
    let start = text
        .split_inclusive('\n')
        .take_while(|line| line.trim().is_empty())
        .map(str::len)
        .sum::<usize>();
    text[start..].trim_end().to_owned()
}

/// L'adresse web que dit `text`, s'il n'est rien d'autre qu'une adresse `http` ou `https`
/// (espaces autour permis).
#[must_use]
pub fn web_address_only(text: &str) -> Option<WebAddress> {
    let trimmed = text.trim();
    let lower = trimmed.to_ascii_lowercase();
    let web = lower.starts_with("http://") || lower.starts_with("https://");
    web.then(|| WebAddress::in_link(trimmed)).flatten()
}

impl InboxItem {
    /// L'élément ajouté à `added` qui porte `content`.
    ///
    /// # Errors
    ///
    /// [`crate::crm::InvalidDay`] si le jour du moment n'existe pas.
    pub fn new(added: Moment, content: InboxContent) -> Result<Self, crate::crm::InvalidDay> {
        Ok(Self {
            added,
            week: IsoWeek::of(added)?,
            content,
        })
    }

    /// Sa sorte.
    #[must_use]
    pub fn kind(&self) -> InboxKind {
        match &self.content {
            InboxContent::Text(_) => InboxKind::Text,
            InboxContent::WebAddress { .. } => InboxKind::WebAddress,
            InboxContent::File(file) => match file.kind() {
                AttachmentKind::Image => InboxKind::Image,
                AttachmentKind::Pdf => InboxKind::Pdf,
            },
        }
    }

    /// Les trois premières lignes non vides d'un texte (son aperçu) ; rien pour une autre sorte.
    #[must_use]
    pub fn preview(&self) -> Vec<String> {
        match &self.content {
            InboxContent::Text(text) => text
                .lines()
                .map(str::trim_end)
                .filter(|line| !line.trim().is_empty())
                .take(PREVIEW_LINES)
                .map(str::to_owned)
                .collect(),
            _ => Vec::new(),
        }
    }

    /// L'élément que dit `content`. Rien si la note n'en est pas un (son en-tête ne déclare pas
    /// `type: inbox`).
    ///
    /// # Errors
    ///
    /// [`InboxUnreadable`] si sa sorte, son moment d'ajout, son adresse ou son fichier est absent
    /// ou faux.
    pub fn read(content: &str) -> Option<Result<Self, InboxUnreadable>> {
        (declared_type(content) == Some(TYPE)).then(|| Self::read_item(content))
    }

    fn read_item(content: &str) -> Result<Self, InboxUnreadable> {
        let kind = header::scalar(content, KIND_KEY)
            .and_then(|name| InboxKind::from_name(&name))
            .ok_or(InboxUnreadable::Kind)?;
        let added = header::scalar(content, ADDED_KEY)
            .and_then(|label| Moment::of_label(&label))
            .ok_or(InboxUnreadable::Added)?;
        let read = match kind {
            InboxKind::Text => InboxContent::Text(clean_text(split(content).1)),
            InboxKind::WebAddress => InboxContent::WebAddress {
                address: header::scalar(content, ADDRESS_KEY)
                    .and_then(|address| web_address_only(&address))
                    .ok_or(InboxUnreadable::Address)?,
                page: WebPage {
                    title: header::scalar(content, TITLE_KEY),
                    summary: header::scalar(content, SUMMARY_KEY),
                    site: header::scalar(content, SITE_KEY),
                    image: header::scalar(content, IMAGE_KEY)
                        .and_then(|name| AttachmentName::existing(&name))
                        .filter(|name| name.kind() == AttachmentKind::Image),
                },
            },
            InboxKind::Image | InboxKind::Pdf => {
                let file = header::scalar(content, FILE_KEY)
                    .and_then(|name| AttachmentName::existing(&name))
                    .ok_or(InboxUnreadable::File)?;
                InboxContent::File(file)
            }
        };
        let item = Self::new(added, read).map_err(|_| InboxUnreadable::Added)?;
        if item.kind() == kind {
            Ok(item)
        } else {
            Err(InboxUnreadable::File)
        }
    }
}

#[cfg(test)]
#[path = "item_tests.rs"]
mod tests;
