//! Nom d'une pièce jointe collée ou glissée dans une note, et lien Markdown vers elle.

use std::fmt;

use crate::FileName;
use crate::file_name::comparison_key_of;
use crate::free_number::{NoFreeNumber, first_free};

/// Nom donné à un fichier glissé dont il ne reste rien de lisible.
const FALLBACK_STEM: &str = "piece-jointe";
const PASTED_IMAGE_STEM: &str = "image";
const PASTED_DOCUMENT_STEM: &str = "document";
/// Au-delà, le nom est coupé : un nom trop long dépasse ce que le disque accepte.
const MAX_STEM_CHARS: usize = 100;
/// Caractères remplacés dans un nom : ils couperaient le chemin, le lien Markdown ou l'adresse.
const UNSAFE_CHARS: [char; 9] = ['/', '\\', '#', '?', '%', '[', ']', '<', '>'];
/// Caractères encodés dans la cible d'un lien, pour qu'il reste un seul lien valide.
const ENCODED_IN_LINK: [char; 3] = [' ', '(', ')'];

/// Ce que l'on peut joindre à une note.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AttachmentKind {
    /// Une image, affichée dans la note.
    Image,
    /// Un document PDF, ouvert par l'application du Mac.
    Pdf,
}

/// Extensions acceptées, avec leur sorte et le type de fichier d'un contenu collé.
const KNOWN_TYPES: [(&str, AttachmentKind, &str); 9] = [
    ("png", AttachmentKind::Image, "image/png"),
    ("jpg", AttachmentKind::Image, "image/jpeg"),
    ("jpeg", AttachmentKind::Image, "image/jpeg"),
    ("gif", AttachmentKind::Image, "image/gif"),
    ("webp", AttachmentKind::Image, "image/webp"),
    ("heic", AttachmentKind::Image, "image/heic"),
    ("tiff", AttachmentKind::Image, "image/tiff"),
    ("svg", AttachmentKind::Image, "image/svg+xml"),
    ("pdf", AttachmentKind::Pdf, "application/pdf"),
];

/// Les mois, en français, pour la date en toutes lettres.
pub(crate) const MONTHS: [&str; 12] = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
];

/// Date et heure locales à la minute, telles que les donne l'horloge ; les moments se rangent
/// du plus ancien au plus récent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Moment {
    year: i32,
    month: u32,
    day: u32,
    hour: u32,
    minute: u32,
}

/// Moment refusé : un mois, un jour, une heure ou une minute hors de ses bornes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvalidMoment;

impl fmt::Display for InvalidMoment {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("moment invalide")
    }
}

impl std::error::Error for InvalidMoment {}

impl Moment {
    /// Le moment donné par une horloge.
    ///
    /// # Errors
    ///
    /// [`InvalidMoment`] si le mois n'est pas entre 1 et 12, le jour entre 1 et 31,
    /// l'heure entre 0 et 23 ou la minute entre 0 et 59.
    pub fn new(
        year: i32,
        month: u32,
        day: u32,
        hour: u32,
        minute: u32,
    ) -> Result<Self, InvalidMoment> {
        let valid =
            (1..=12).contains(&month) && (1..=31).contains(&day) && hour < 24 && minute < 60;
        if valid {
            Ok(Self {
                year,
                month,
                day,
                hour,
                minute,
            })
        } else {
            Err(InvalidMoment)
        }
    }

    /// La date en toutes lettres : `18 novembre 2026`, et `1er` pour le premier du mois.
    pub(crate) fn long_date(&self) -> String {
        let day = if self.day == 1 {
            "1er".to_owned()
        } else {
            self.day.to_string()
        };
        let month = MONTHS
            .get(self.month as usize - 1)
            .unwrap_or_else(|| unreachable!("le mois est entre 1 et 12"));
        format!("{day} {month} {}", self.year)
    }

    /// Ses parties : année, mois, jour, heure et minute.
    pub(crate) fn parts(&self) -> (i32, u32, u32, u32, u32) {
        (self.year, self.month, self.day, self.hour, self.minute)
    }

    /// L'heure : `09:05`.
    pub(crate) fn time(&self) -> String {
        format!("{:02}:{:02}", self.hour, self.minute)
    }

    /// Le jour d'une date ISO `2026-11-18`, à minuit ; rien si ce n'en est pas une.
    pub(crate) fn of_iso_date(text: &str) -> Option<Self> {
        let mut parts = text.split('-');
        let mut number = |digits: usize| {
            parts
                .next()
                .filter(|part| part.len() == digits && part.bytes().all(|b| b.is_ascii_digit()))
                .and_then(|part| part.parse::<u32>().ok())
        };
        let (year, month, day) = (number(4)?, number(2)?, number(2)?);
        if parts.next().is_some() {
            return None;
        }
        Self::new(i32::try_from(year).ok()?, month, day, 0, 0).ok()
    }

    /// La date ISO : `2026-11-18`.
    pub(crate) fn iso_date(&self) -> String {
        format!("{:04}-{:02}-{:02}", self.year, self.month, self.day)
    }

    /// Le moment à la norme ISO 8601, à la minute : `2026-11-16T18:30` (ce que l'interface reçoit).
    #[must_use]
    pub fn iso(&self) -> String {
        format!("{}T{}", self.iso_date(), self.time())
    }

    /// Le moment tel qu'on le lit : `2026-11-16 18h30`.
    pub(crate) fn label(&self) -> String {
        format!(
            "{:04}-{:02}-{:02} {:02}h{:02}",
            self.year, self.month, self.day, self.hour, self.minute
        )
    }

    /// Le moment lu dans `2026-11-16 18h30` ; rien si ce n'en est pas un.
    pub(crate) fn of_label(text: &str) -> Option<Self> {
        let (date, time) = text.split_once(' ')?;
        let (hour, minute) = time.split_once('h')?;
        let two_digits = |part: &str| {
            (part.len() == 2 && part.bytes().all(|b| b.is_ascii_digit()))
                .then(|| part.parse::<u32>().ok())
                .flatten()
        };
        let day = Self::of_iso_date(date)?;
        Self::new(
            day.year,
            day.month,
            day.day,
            two_digits(hour)?,
            two_digits(minute)?,
        )
        .ok()
    }

    /// Le nombre de jours depuis le 1er janvier 1970 (négatif avant).
    #[must_use]
    pub fn days_since_epoch(&self) -> i64 {
        // Calendrier grégorien, l'année commençant en mars (algorithme de H. Hinnant).
        let year = i64::from(self.year) - i64::from(self.month <= 2);
        let era = year.div_euclid(400);
        let year_of_era = year - era * 400;
        let day_of_year =
            (153 * ((i64::from(self.month) + 9) % 12) + 2) / 5 + i64::from(self.day) - 1;
        let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
        era * 146_097 + day_of_era - 719_468
    }

    /// Le numéro de la semaine (du lundi au dimanche) depuis celle du 1er janvier 1970.
    #[must_use]
    pub fn weeks_since_epoch(&self) -> i64 {
        // Le 1er janvier 1970 était un jeudi : trois jours après le lundi de sa semaine.
        (self.days_since_epoch() + 3).div_euclid(7)
    }

    /// Le nombre de minutes depuis le 1er janvier 1970 à minuit.
    #[must_use]
    pub fn minutes_since_epoch(&self) -> i64 {
        self.days_since_epoch() * 1440 + i64::from(self.hour * 60 + self.minute)
    }
}

/// Fichier refusé comme pièce jointe.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RefusedAttachment {
    /// Ni une image ni un PDF ; porte l'extension ou le type reçu.
    UnsupportedType(String),
}

impl fmt::Display for RefusedAttachment {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let Self::UnsupportedType(kind) = self;
        write!(
            f,
            "« {kind} » ne peut pas être joint à une note : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) et les PDF"
        )
    }
}

impl std::error::Error for RefusedAttachment {}

/// Nom du fichier d'une pièce jointe : un seul élément de chemin, image ou PDF.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AttachmentName {
    stem: String,
    extension: String,
    kind: AttachmentKind,
}

impl AttachmentName {
    /// Le nom d'un fichier glissé : son propre nom, rendu sûr.
    ///
    /// # Errors
    ///
    /// [`RefusedAttachment::UnsupportedType`] si ce n'est ni une image ni un PDF.
    pub fn dropped(original: &str) -> Result<Self, RefusedAttachment> {
        let file = original.rsplit(['/', '\\']).next().unwrap_or(original);
        let (stem, extension) = file.rsplit_once('.').unwrap_or((file, ""));
        let (extension, kind) = known_extension(extension)
            .ok_or_else(|| RefusedAttachment::UnsupportedType(file.to_owned()))?;
        Ok(Self {
            stem: safe_stem(stem),
            extension,
            kind,
        })
    }

    /// Le nom d'un contenu collé, d'après son type et le moment : `image-2026-11-16-1830.png`.
    ///
    /// # Errors
    ///
    /// [`RefusedAttachment::UnsupportedType`] si ce n'est ni une image ni un PDF.
    pub fn pasted(media_type: &str, at: &Moment) -> Result<Self, RefusedAttachment> {
        let (extension, kind) = KNOWN_TYPES
            .iter()
            .find(|(_, _, media)| media.eq_ignore_ascii_case(media_type))
            .map(|(extension, kind, _)| ((*extension).to_owned(), *kind))
            .ok_or_else(|| RefusedAttachment::UnsupportedType(media_type.to_owned()))?;
        let prefix = match kind {
            AttachmentKind::Image => PASTED_IMAGE_STEM,
            AttachmentKind::Pdf => PASTED_DOCUMENT_STEM,
        };
        let stem = format!(
            "{prefix}-{:04}-{:02}-{:02}-{:02}{:02}",
            at.year, at.month, at.day, at.hour, at.minute
        );
        Ok(Self {
            stem,
            extension,
            kind,
        })
    }

    /// Accepte le nom d'un fichier déjà présent s'il est sûr tel quel : un seul élément,
    /// pas caché, image ou PDF.
    #[must_use]
    pub fn existing(name: &str) -> Option<Self> {
        let (stem, extension) = name.rsplit_once('.')?;
        let (_, kind) = known_extension(extension)?;
        let is_safe =
            !stem.is_empty() && !stem.starts_with('.') && !name.contains(['/', '\\', '\0']);
        is_safe.then(|| Self {
            stem: stem.to_owned(),
            extension: extension.to_owned(),
            kind,
        })
    }

    /// Ce nom, ou le premier `-2`, `-3`… qui n'est pas déjà pris.
    ///
    /// # Errors
    ///
    /// [`NoFreeNumber`] : les numéros de 2 à [`crate::free_number::LAST_NUMBER`] sont tous pris.
    pub fn deduplicated(
        self,
        mut is_taken: impl FnMut(&Self) -> bool,
    ) -> Result<Self, NoFreeNumber> {
        if !is_taken(&self) {
            return Ok(self);
        }
        first_free(
            &self.to_name(),
            |n| Self {
                stem: format!("{}-{n}", self.stem),
                ..self.clone()
            },
            is_taken,
        )
    }

    /// Vrai si les deux noms désignent le même fichier sur le Mac : sans tenir compte de la casse
    /// ni de la forme Unicode, par la clé de comparaison des notes (fiche 0173).
    #[must_use]
    pub fn same_file_as(&self, other: &Self) -> bool {
        self.comparison_key() == other.comparison_key()
    }

    /// La clé qui compare deux noms de pièce jointe : celle des noms de notes
    /// ([`FileName::comparison_key`]), appliquée au nom complet.
    #[must_use]
    pub fn comparison_key(&self) -> String {
        comparison_key_of(&self.to_name())
    }

    /// Image ou PDF.
    #[must_use]
    pub fn kind(&self) -> AttachmentKind {
        self.kind
    }

    /// Le nom complet, extension comprise.
    #[must_use]
    pub fn to_name(&self) -> String {
        format!("{}.{}", self.stem, self.extension)
    }

    /// Le lien Markdown à insérer dans la note `note` : une image s'affiche, un PDF se lit
    /// par son nom.
    #[must_use]
    pub fn markdown_link(&self, note: &FileName) -> String {
        let name = self.to_name();
        let target = format!("{}/{}", encoded(&note.attachment_folder()), encoded(&name));
        match self.kind {
            AttachmentKind::Image => format!("![]({target})"),
            AttachmentKind::Pdf => format!("[{name}]({target})"),
        }
    }

    /// La pièce jointe de la note `note` que vise la cible d'un lien, si c'en est une.
    #[must_use]
    pub fn in_link(note: &FileName, target: &str) -> Option<Self> {
        let target = target
            .strip_prefix('<')
            .and_then(|t| t.strip_suffix('>'))
            .unwrap_or(target);
        let decoded = decoded(target)?;
        let rest = decoded.strip_prefix(&format!("{}/", note.attachment_folder()))?;
        Self::existing(rest)
    }
}

fn known_extension(extension: &str) -> Option<(String, AttachmentKind)> {
    let lower = extension.to_ascii_lowercase();
    KNOWN_TYPES
        .iter()
        .find(|(known, _, _)| *known == lower)
        .map(|(_, kind, _)| (lower, *kind))
}

fn safe_stem(stem: &str) -> String {
    let replaced: String = stem
        .chars()
        .map(|c| {
            if c.is_control() || UNSAFE_CHARS.contains(&c) {
                '-'
            } else {
                c
            }
        })
        .take(MAX_STEM_CHARS)
        .collect();
    let trimmed = replaced.trim().trim_start_matches('.').trim();
    if trimmed.is_empty() {
        FALLBACK_STEM.to_owned()
    } else {
        trimmed.to_owned()
    }
}

pub(crate) fn encoded(text: &str) -> String {
    text.chars()
        .map(|c| {
            if ENCODED_IN_LINK.contains(&c) {
                format!("%{:02X}", u32::from(c))
            } else {
                c.to_string()
            }
        })
        .collect()
}

/// Le texte dont les `%XX` sont décodés ; rien si l'encodage est invalide.
fn decoded(text: &str) -> Option<String> {
    let mut bytes = Vec::with_capacity(text.len());
    let mut rest = text.as_bytes();
    while let Some((&first, tail)) = rest.split_first() {
        if first == b'%' {
            let hex = tail.get(..2)?;
            let value = std::str::from_utf8(hex).ok()?;
            bytes.push(u8::from_str_radix(value, 16).ok()?);
            rest = tail.get(2..)?;
        } else {
            bytes.push(first);
            rest = tail;
        }
    }
    String::from_utf8(bytes).ok()
}

#[cfg(test)]
#[path = "attachment_name_tests.rs"]
mod tests;
