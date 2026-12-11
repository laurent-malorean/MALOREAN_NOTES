//! L'Inbox, telle que l'interface la reçoit et la donne : ses réglages, ses éléments rangés par
//! semaine, un élément ouvert (spécification `doc/specs/inbox.md`).

use application::use_cases::{InboxItemRead, InboxView};
use domain::inbox::{InboxContent, InboxKind, InboxSettings};
use domain::{AttachmentName, NotePath};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Les réglages de l'Inbox de l'espace de travail ouvert.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InboxSettingsItem {
    /// L'Inbox est activée.
    pub active: bool,
}

impl From<InboxSettings> for InboxSettingsItem {
    fn from(settings: InboxSettings) -> Self {
        Self {
            active: settings.active,
        }
    }
}

impl From<InboxSettingsItem> for InboxSettings {
    fn from(item: InboxSettingsItem) -> Self {
        Self {
            active: item.active,
        }
    }
}

/// La sorte d'un élément.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum InboxKindItem {
    /// Un texte Markdown.
    Text,
    /// Une adresse web.
    WebAddress,
    /// Une image.
    Image,
    /// Un PDF.
    Pdf,
}

impl From<InboxKind> for InboxKindItem {
    fn from(kind: InboxKind) -> Self {
        match kind {
            InboxKind::Text => Self::Text,
            InboxKind::WebAddress => Self::WebAddress,
            InboxKind::Image => Self::Image,
            InboxKind::Pdf => Self::Pdf,
        }
    }
}

/// Un élément de l'Inbox : son aperçu dans la liste, et tout ce qu'il faut pour l'ouvrir en grand.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InboxItemItem {
    /// Le chemin de sa note dans l'espace de travail.
    pub path: String,
    /// Sa sorte.
    pub kind: InboxKindItem,
    /// Son moment d'ajout, ISO 8601 à la minute : `2026-12-10T18:30`.
    pub added: String,
    /// Un texte : son texte Markdown entier.
    pub text: Option<String>,
    /// Un texte : ses trois premières lignes non vides (son aperçu) ; vide pour une autre sorte.
    pub preview: Vec<String>,
    /// Une adresse web : l'adresse.
    pub address: Option<String>,
    /// Une adresse web : le titre de la page, s'il a été lu.
    pub title: Option<String>,
    /// Une adresse web : le résumé de la page, s'il a été lu.
    pub summary: Option<String>,
    /// Une adresse web : le nom du site, s'il a été lu.
    pub site: Option<String>,
    /// Une adresse web : le chemin, dans l'espace de travail, de la copie de l'image de la page.
    pub image: Option<String>,
    /// Une image ou un PDF : le chemin de son fichier dans l'espace de travail.
    pub file: Option<String>,
    /// Une image ou un PDF : le nom de son fichier.
    pub file_name: Option<String>,
}

/// Le chemin, dans l'espace de travail, de la pièce jointe `name` de la note `note`.
fn attachment_path(note: &NotePath, name: &AttachmentName) -> String {
    let folder = note.folder().to_path();
    let assets = note.name().attachment_folder();
    if folder.is_empty() {
        format!("{assets}/{}", name.to_name())
    } else {
        format!("{folder}/{assets}/{}", name.to_name())
    }
}

impl From<&InboxItemRead> for InboxItemItem {
    fn from(read: &InboxItemRead) -> Self {
        let item = &read.item;
        let mut shown = Self {
            path: read.path.to_path(),
            kind: item.kind().into(),
            added: item.added.iso(),
            text: None,
            preview: item.preview(),
            address: None,
            title: None,
            summary: None,
            site: None,
            image: None,
            file: None,
            file_name: None,
        };
        match &item.content {
            InboxContent::Text(text) => shown.text = Some(text.clone()),
            InboxContent::WebAddress { address, page } => {
                shown.address = Some(address.as_str().to_owned());
                shown.title.clone_from(&page.title);
                shown.summary.clone_from(&page.summary);
                shown.site.clone_from(&page.site);
                shown.image = page
                    .image
                    .as_ref()
                    .map(|image| attachment_path(&read.path, image));
            }
            InboxContent::File(file) => {
                shown.file = Some(attachment_path(&read.path, file));
                shown.file_name = Some(file.to_name());
            }
        }
        shown
    }
}

/// Une semaine de l'Inbox, du lundi au dimanche, et ses éléments, le plus récent en haut.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InboxWeekItem {
    /// L'année de la semaine : celle de son jeudi.
    pub year: i32,
    /// Son numéro dans l'année, de 1 à 53.
    pub number: u32,
    /// Son lundi, `2026-12-07`.
    pub monday: String,
    /// Son dimanche, `2026-12-13`.
    pub sunday: String,
    /// Vrai pour la semaine en cours (celle d'aujourd'hui, lue à l'horloge de Rust).
    pub current: bool,
    /// Ses éléments.
    pub items: Vec<InboxItemItem>,
}

/// Un élément illisible, laissé de côté.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InboxUnreadableItem {
    /// Le chemin de sa note.
    pub path: String,
    /// La raison : `kind`, `added`, `address` ou `file`.
    pub reason: String,
}

/// L'Inbox de l'espace de travail ouvert.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InboxViewItem {
    /// Le nombre d'éléments (les illisibles ne comptent pas).
    pub count: u32,
    /// Les semaines qui ont des éléments, la plus récente d'abord.
    pub weeks: Vec<InboxWeekItem>,
    /// Les éléments illisibles, par chemin.
    pub unreadable: Vec<InboxUnreadableItem>,
}

impl From<InboxView> for InboxViewItem {
    fn from(view: InboxView) -> Self {
        Self {
            count: u32::try_from(view.count).unwrap_or(u32::MAX),
            weeks: view
                .weeks
                .iter()
                .map(|week| InboxWeekItem {
                    year: week.week.year,
                    number: week.week.number,
                    monday: week.week.monday().to_string(),
                    sunday: week.week.sunday().to_string(),
                    current: week.week == view.current,
                    items: week.items.iter().map(InboxItemItem::from).collect(),
                })
                .collect(),
            unreadable: view
                .unreadable
                .iter()
                .map(|(path, reason)| InboxUnreadableItem {
                    path: path.to_path(),
                    reason: reason.key().to_owned(),
                })
                .collect(),
        }
    }
}

#[cfg(test)]
mod tests {
    use domain::Moment;
    use domain::inbox::{InboxItem, InboxWeek, IsoWeek, WebPage};

    use super::*;

    fn read(path: &str, content: InboxContent) -> InboxItemRead {
        InboxItemRead {
            path: NotePath::parse(path).unwrap(),
            item: InboxItem::new(Moment::new(2026, 12, 10, 18, 30).unwrap(), content).unwrap(),
        }
    }

    #[test]
    fn the_settings_go_both_ways() {
        let item: InboxSettingsItem = InboxSettings { active: true }.into();
        assert!(item.active);
        assert_eq!(InboxSettings::from(item), InboxSettings { active: true });
    }

    #[test]
    fn a_text_gives_its_text_and_its_preview() {
        let shown = InboxItemItem::from(&read(
            "inbox/a.md",
            InboxContent::Text("un\n\ndeux".to_owned()),
        ));
        assert_eq!(shown.kind, InboxKindItem::Text);
        assert_eq!(shown.added, "2026-12-10T18:30");
        assert_eq!(shown.text.as_deref(), Some("un\n\ndeux"));
        assert_eq!(shown.preview, ["un", "deux"]);
        assert_eq!(shown.address, None);
        assert_eq!(shown.file, None);
    }

    #[test]
    fn a_web_address_gives_what_was_read_of_its_page_and_the_path_of_its_image() {
        let shown = InboxItemItem::from(&read(
            "inbox/2026-12-10-1830.md",
            InboxContent::WebAddress {
                address: domain::WebAddress::in_link("https://a.org").unwrap(),
                page: WebPage {
                    title: Some("T".to_owned()),
                    summary: Some("R".to_owned()),
                    site: Some("S".to_owned()),
                    image: AttachmentName::existing("apercu.png"),
                },
            },
        ));
        assert_eq!(shown.kind, InboxKindItem::WebAddress);
        assert_eq!(shown.address.as_deref(), Some("https://a.org"));
        assert_eq!(shown.title.as_deref(), Some("T"));
        assert_eq!(shown.summary.as_deref(), Some("R"));
        assert_eq!(shown.site.as_deref(), Some("S"));
        assert_eq!(
            shown.image.as_deref(),
            Some("inbox/2026-12-10-1830.assets/apercu.png")
        );
        assert_eq!(shown.text, None);
    }

    #[test]
    fn an_image_or_a_pdf_gives_the_path_and_the_name_of_its_file() {
        let pdf = InboxItemItem::from(&read(
            "inbox/b.md",
            InboxContent::File(AttachmentName::existing("f.pdf").unwrap()),
        ));
        assert_eq!(pdf.kind, InboxKindItem::Pdf);
        assert_eq!(pdf.file.as_deref(), Some("inbox/b.assets/f.pdf"));
        assert_eq!(pdf.file_name.as_deref(), Some("f.pdf"));
        let image = InboxItemItem::from(&read(
            "c.md",
            InboxContent::File(AttachmentName::existing("i.png").unwrap()),
        ));
        assert_eq!(image.kind, InboxKindItem::Image);
        assert_eq!(image.file.as_deref(), Some("c.assets/i.png"));
    }

    #[test]
    fn the_view_keeps_its_weeks_its_count_and_its_unreadable_items() {
        let view = InboxView {
            count: 1,
            weeks: vec![
                InboxWeek {
                    week: IsoWeek {
                        year: 2026,
                        number: 50,
                    },
                    items: vec![read("inbox/a.md", InboxContent::Text("a".to_owned()))],
                },
                InboxWeek {
                    week: IsoWeek {
                        year: 2026,
                        number: 49,
                    },
                    items: vec![read("inbox/b.md", InboxContent::Text("b".to_owned()))],
                },
            ],
            unreadable: vec![(
                NotePath::parse("inbox/z.md").unwrap(),
                domain::inbox::InboxUnreadable::File,
            )],
            current: IsoWeek {
                year: 2026,
                number: 50,
            },
        };
        let shown = InboxViewItem::from(view);
        assert_eq!(shown.count, 1);
        assert_eq!((shown.weeks[0].year, shown.weeks[0].number), (2026, 50));
        assert_eq!(
            (
                shown.weeks[0].monday.as_str(),
                shown.weeks[0].sunday.as_str()
            ),
            ("2026-12-07", "2026-12-13")
        );
        assert!(shown.weeks[0].current);
        assert!(!shown.weeks[1].current);
        assert_eq!(shown.weeks[1].monday, "2026-11-30");
        assert_eq!(shown.weeks[0].items[0].path, "inbox/a.md");
        assert_eq!(
            shown.unreadable,
            [InboxUnreadableItem {
                path: "inbox/z.md".to_owned(),
                reason: "file".to_owned()
            }]
        );
    }
}
