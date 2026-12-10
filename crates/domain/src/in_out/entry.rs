//! Un IN ou un OUT (spécification `doc/specs/in-out.md` § 6, format `doc/format/in-out.md` § 3) :
//! une note dont l'en-tête déclare `type: in` ou `type: out`, avec un titre, une taille, un mois et
//! une année, un lien facultatif et un texte libre.

use std::fmt;

use super::month::YearMonth;
use crate::crm::header;
use crate::crm::under_title::{notes_of, text};
use crate::front_matter::declared_type;
use crate::title::Title;

/// La valeur de `type:` d'un IN.
pub const IN_TYPE: &str = "in";
/// La valeur de `type:` d'un OUT.
pub const OUT_TYPE: &str = "out";

/// Les clés de l'en-tête d'un IN ou d'un OUT, dans l'ordre où l'application les écrit.
pub(super) const SIZE_KEY: &str = "taille";
pub(super) const MONTH_KEY: &str = "mois";
pub(super) const YEAR_KEY: &str = "annee";
pub(super) const LINK_KEY: &str = "lien";

/// IN (ce qu'on apprend) ou OUT (ce qu'on produit).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum InOrOutKind {
    /// Ce qu'on apprend.
    In,
    /// Ce qu'on produit.
    Out,
}

impl InOrOutKind {
    /// Les deux, IN d'abord.
    pub const ALL: [Self; 2] = [Self::In, Self::Out];

    /// Son nom, tel que l'écrit `type:` : `in` ou `out`.
    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::In => IN_TYPE,
            Self::Out => OUT_TYPE,
        }
    }

    /// Celui qui porte ce nom (`in`, `out`), en minuscules seulement.
    #[must_use]
    pub fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|kind| kind.name() == name)
    }
}

/// La taille d'un IN ou d'un OUT.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Size {
    /// SMALL : un article.
    Small,
    /// MEDIUM : une partie d'un livre, une fonction.
    Medium,
    /// LARGE : un livre, une application.
    Large,
}

impl Size {
    /// Les trois, de la plus petite à la plus grande.
    pub const ALL: [Self; 3] = [Self::Small, Self::Medium, Self::Large];

    /// Son nom, tel que l'écrit `taille:` : `small`, `medium` ou `large`.
    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::Small => "small",
            Self::Medium => "medium",
            Self::Large => "large",
        }
    }

    /// Celle qui porte ce nom, en minuscules seulement.
    #[must_use]
    pub fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|size| size.name() == name)
    }

    /// Sa place dans [`Self::ALL`].
    #[must_use]
    pub fn index(self) -> usize {
        match self {
            Self::Small => 0,
            Self::Medium => 1,
            Self::Large => 2,
        }
    }
}

/// Pourquoi un IN ou un OUT est laissé de côté : jamais modifié ni effacé, seulement signalé.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InOrOutUnreadable {
    /// Il n'a pas de titre `#`.
    NoTitle,
    /// Sa taille est absente ou invalide.
    Size,
    /// Son mois est absent ou invalide.
    Month,
    /// Son année est absente ou invalide.
    Year,
    /// Son mois est après le mois courant.
    Future,
}

impl InOrOutUnreadable {
    /// Le nom de la raison, que l'interface et les IA reçoivent.
    #[must_use]
    pub fn key(self) -> &'static str {
        match self {
            Self::NoTitle => "title",
            Self::Size => "size",
            Self::Month => "month",
            Self::Year => "year",
            Self::Future => "future",
        }
    }
}

impl fmt::Display for InOrOutUnreadable {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::NoTitle => "Ce fichier n'a pas de titre.",
            Self::Size => "La taille est absente ou invalide.",
            Self::Month => "Le mois est absent ou invalide.",
            Self::Year => "L'année est absente ou invalide.",
            Self::Future => "Le mois est dans le futur.",
        })
    }
}

/// Un IN ou un OUT lu.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InOrOut {
    /// Son titre : le premier titre `#` de la note.
    pub title: String,
    /// IN ou OUT.
    pub kind: InOrOutKind,
    /// Sa taille.
    pub size: Size,
    /// Son mois et son année.
    pub month: YearMonth,
    /// La note liée, par son titre (`[[titre]]` dans le fichier).
    pub link: Option<String>,
    /// Le texte libre sous le titre, sans les lignes vides autour.
    pub text: String,
}

/// Le type que déclare `content`, s'il est celui d'un IN ou d'un OUT.
#[must_use]
pub(super) fn kind_of(content: &str) -> Option<InOrOutKind> {
    declared_type(content).and_then(InOrOutKind::from_name)
}

impl InOrOut {
    /// L'IN ou l'OUT que dit `content`, quand `now` est le mois courant. Rien si la note n'en est
    /// pas un (son en-tête ne déclare ni `type: in` ni `type: out`).
    ///
    /// # Errors
    ///
    /// [`InOrOutUnreadable`] s'il n'a pas de titre, ou si sa taille, son mois ou son année est
    /// absent, invalide ou dans le futur.
    pub fn read(content: &str, now: YearMonth) -> Option<Result<Self, InOrOutUnreadable>> {
        let kind = kind_of(content)?;
        Some(Self::read_as(content, kind, now))
    }

    fn read_as(
        content: &str,
        kind: InOrOutKind,
        now: YearMonth,
    ) -> Result<Self, InOrOutUnreadable> {
        let title = Title::of(content).ok_or(InOrOutUnreadable::NoTitle)?;
        let size = header::scalar(content, SIZE_KEY)
            .and_then(|name| Size::from_name(&name))
            .ok_or(InOrOutUnreadable::Size)?;
        let month = number(content, MONTH_KEY)
            .filter(|month| (1..=12).contains(month))
            .ok_or(InOrOutUnreadable::Month)?;
        let year = header::scalar(content, YEAR_KEY)
            .filter(|year| year.len() == 4)
            .and_then(|_| number(content, YEAR_KEY))
            .and_then(|year| i32::try_from(year).ok())
            .filter(|year| YearMonth::is_year(*year))
            .ok_or(InOrOutUnreadable::Year)?;
        let month = YearMonth::new(year, month).ok_or(InOrOutUnreadable::Month)?;
        if month > now {
            return Err(InOrOutUnreadable::Future);
        }
        Ok(Self {
            title: title.as_str().to_owned(),
            kind,
            size,
            month,
            link: link_of(content),
            text: notes_of(text(content)),
        })
    }
}

/// La note liée que dit la clé `lien` : le titre entre `[[` et `]]`, ou la valeur telle quelle.
fn link_of(content: &str) -> Option<String> {
    let value = header::scalar(content, LINK_KEY)?;
    let inner = value
        .strip_prefix("[[")
        .and_then(|rest| rest.strip_suffix("]]"))
        .unwrap_or(&value)
        .trim();
    (!inner.is_empty()).then(|| inner.to_owned())
}

/// Un nombre écrit en chiffres, sans signe ni décimale ; les zéros de tête sont permis.
fn number(content: &str, key: &str) -> Option<u32> {
    let written = header::scalar(content, key)?;
    if written.is_empty() || !written.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    written.parse().ok()
}

#[cfg(test)]
#[path = "entry_tests.rs"]
mod tests;
