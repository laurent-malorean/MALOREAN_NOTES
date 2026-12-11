//! L'IN/OUT (spécification `doc/specs/in-out.md`) : lire ses IN et ses OUT et les chiffres d'une
//! période, ajouter, modifier ou mettre à la corbeille un IN ou un OUT. Les mêmes règles pour
//! l'écran et pour les IA : l'IN/OUT doit être activé, un mois futur ou d'avant 1900 est refusé.
//! Chaque cas d'usage lit le fichier le plus récent, décide avec les règles pures du domaine, puis
//! écrit.

use domain::agenda_12::clean_title;
use domain::crm::Day;
use domain::in_out::{
    InOrOut, InOrOutKind, InOrOutUnreadable, InOutError, InOutFigures, InOutPeriod, InOutSettings,
    Size, Weights, YearMonth, changed_content, in_out_folder, is_in_or_out_place, new_content,
    years,
};
use domain::{ContentType, NotePath};

use crate::use_cases::crm_fiches::ensure_folder;
use crate::use_cases::{CreateNote, Trash};
use crate::{AppError, Clock, NoteEdit, NoteStore, StoreError};

/// Le mois courant : celui de l'horloge du Mac au moment du geste.
fn current_month(clock: &dyn Clock) -> Result<YearMonth, AppError> {
    Ok(YearMonth::of_day(Day::from_moment(clock.now())?))
}

/// Ce que l'utilisateur ou une IA donne pour ajouter ou modifier un IN ou un OUT : tout ce qu'il
/// porte.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InOrOutDraft {
    /// Son titre, obligatoire.
    pub title: String,
    /// IN ou OUT.
    pub kind: InOrOutKind,
    /// Sa taille.
    pub size: Size,
    /// Son mois et son année.
    pub month: YearMonth,
    /// La note liée, par son titre.
    pub link: Option<String>,
    /// Son texte libre.
    pub text: String,
}

impl InOrOutDraft {
    /// L'IN ou l'OUT que décrit le brouillon, quand `now` est le mois courant et que l'IN ou l'OUT
    /// porte déjà le mois `kept` (aucun pour un nouveau).
    fn entry(&self, now: YearMonth, kept: Option<YearMonth>) -> Result<InOrOut, AppError> {
        let title = clean_title(&self.title)?;
        if self.month > now {
            return Err(InOutError::FutureMonth.into());
        }
        if !self.month.may_be_given(kept) {
            return Err(InOutError::TooOldMonth.into());
        }
        Ok(InOrOut {
            title,
            kind: self.kind,
            size: self.size,
            month: self.month,
            link: self
                .link
                .as_deref()
                .map(str::trim)
                .filter(|link| !link.is_empty())
                .map(str::to_owned),
            text: self.text.trim().to_owned(),
        })
    }
}

/// Un IN ou un OUT lu, avec son chemin.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InOrOutRead {
    /// Le chemin de sa note.
    pub path: NotePath,
    /// Ce qu'il porte.
    pub entry: InOrOut,
}

/// L'IN/OUT lu pour une période.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InOutView {
    /// Le mois courant.
    pub now: YearMonth,
    /// Les poids en vigueur.
    pub weights: Weights,
    /// Les chiffres de la période.
    pub figures: InOutFigures,
    /// Les IN et les OUT de la période, du mois le plus récent au plus ancien.
    pub entries: Vec<InOrOutRead>,
    /// Les fichiers illisibles, laissés de côté dans les chiffres, avec leur raison.
    pub unreadable: Vec<(NotePath, InOrOutUnreadable)>,
    /// Les années à choisir : l'année en cours et celles qui ont au moins un IN ou un OUT.
    pub years: Vec<i32>,
}

/// Les fichiers illisibles du dossier, chacun avec sa raison.
type Unreadable = Vec<(NotePath, InOrOutUnreadable)>;

/// Les IN et les OUT du dossier, et les fichiers illisibles ; un dossier absent n'en a aucun.
fn read_all(
    store: &dyn NoteStore,
    now: YearMonth,
) -> Result<(Vec<InOrOutRead>, Unreadable), AppError> {
    let notes = match store.list(&in_out_folder()) {
        Ok(notes) => notes,
        Err(StoreError::FolderNotFound(_)) => return Ok((Vec::new(), Vec::new())),
        Err(error) => return Err(error.into()),
    };
    let mut entries = Vec::new();
    let mut unreadable = Vec::new();
    for note in notes {
        if note.path.name().is_canvas() {
            continue;
        }
        match InOrOut::read(&note.content, now) {
            Some(Ok(entry)) => entries.push(InOrOutRead {
                path: note.path,
                entry,
            }),
            Some(Err(reason)) => unreadable.push((note.path, reason)),
            None => {}
        }
    }
    unreadable.sort_by_key(|(path, _)| path.to_path());
    Ok((entries, unreadable))
}

/// Lire l'IN/OUT d'une période.
#[derive(Debug)]
pub struct ReadInOut<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> ReadInOut<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// Les chiffres, les IN et les OUT de `period` (l'année civile en cours sans période), avec
    /// les réglages `settings`.
    ///
    /// # Errors
    ///
    /// [`InOutError::Inactive`] si l'IN/OUT n'est pas activé ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(
        &self,
        settings: InOutSettings,
        period: Option<InOutPeriod>,
    ) -> Result<InOutView, AppError> {
        let weights = settings.activated()?.weights;
        let now = current_month(self.clock)?;
        let period = period.unwrap_or(InOutPeriod::Year(now.year()));
        let (all, unreadable) = read_all(self.store, now)?;
        let read: Vec<InOrOut> = all.iter().map(|read| read.entry.clone()).collect();
        let figures = InOutFigures::of(&read, weights, period, now);
        let mut entries: Vec<InOrOutRead> = all
            .into_iter()
            .filter(|read| figures.contains(read.entry.month))
            .collect();
        entries.sort_by(|a, b| {
            b.entry
                .month
                .cmp(&a.entry.month)
                .then_with(|| a.entry.title.cmp(&b.entry.title))
                .then_with(|| a.path.to_path().cmp(&b.path.to_path()))
        });
        Ok(InOutView {
            now,
            weights,
            years: years(&read, now),
            figures,
            entries,
            unreadable,
        })
    }
}

/// Ajouter un IN ou un OUT.
#[derive(Debug)]
pub struct AddInOrOut<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> AddInOrOut<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// Écrit l'IN ou l'OUT décrit par `draft` dans le dossier `in-out/` (créé avec le premier), sous
    /// le nom tiré de son titre (`-2`, `-3`… si le nom est pris), et rend son chemin.
    ///
    /// # Errors
    ///
    /// [`InOutError::Inactive`] si l'IN/OUT n'est pas activé ; [`AppError::EventTitle`] si le titre
    /// est vide ou sur plusieurs lignes ; [`InOutError::FutureMonth`] pour un mois futur ;
    /// [`InOutError::TooOldMonth`] pour un mois d'avant 1900 ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(
        &self,
        settings: InOutSettings,
        draft: &InOrOutDraft,
    ) -> Result<NotePath, AppError> {
        settings.activated()?;
        let entry = draft.entry(current_month(self.clock)?, None)?;
        let folder = in_out_folder();
        ensure_folder(self.store, &folder)?;
        CreateNote::new(self.store).with_content(&folder, &new_content(&entry))
    }
}

/// Le texte de l'IN ou de l'OUT `path`, tel qu'il est maintenant sur le disque.
fn read_in_or_out(store: &dyn NoteStore, path: &NotePath) -> Result<String, AppError> {
    if !is_in_or_out_place(path) {
        return Err(InOutError::NotAnInOrOut.into());
    }
    let content = match store.read(path) {
        Ok(note) => note.content,
        Err(StoreError::NotFound(_) | StoreError::FolderNotFound(_)) => {
            return Err(InOutError::Gone.into());
        }
        Err(error) => return Err(error.into()),
    };
    if matches!(
        ContentType::of_file(path.name(), &content),
        ContentType::In | ContentType::Out
    ) {
        Ok(content)
    } else {
        Err(InOutError::NotAnInOrOut.into())
    }
}

/// Modifier un IN ou un OUT.
#[derive(Debug)]
pub struct ChangeInOrOut<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> ChangeInOrOut<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// Donne à l'IN ou à l'OUT `path` tout ce que porte `draft` ; son texte est relu juste avant, et
    /// seul ce qui change est réécrit. Rien n'est écrit si rien ne change. Le nom du fichier ne
    /// change jamais.
    ///
    /// # Errors
    ///
    /// [`InOutError::Inactive`] si l'IN/OUT n'est pas activé ; [`InOutError::Gone`] s'il n'existe
    /// plus ; [`InOutError::NotAnInOrOut`] si la note n'en est pas un ; [`AppError::EventTitle`] si
    /// le titre est refusé ; [`InOutError::FutureMonth`] pour un mois futur ;
    /// [`InOutError::TooOldMonth`] pour un mois d'avant 1900 et d'avant celui qu'il porte ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(
        &self,
        settings: InOutSettings,
        path: &NotePath,
        draft: &InOrOutDraft,
    ) -> Result<(), AppError> {
        settings.activated()?;
        let now = current_month(self.clock)?;
        let edit = NoteEdit::new(self.store);
        edit.hold(&[path]);
        let content = read_in_or_out(self.store, path)?;
        let kept = InOrOut::read(&content, now)
            .and_then(Result::ok)
            .map(|carried| carried.month);
        let entry = draft.entry(now, kept)?;
        let written = changed_content(&content, &entry);
        if written != content {
            edit.overwrite(&edit.open(path)?, &written)?;
        }
        Ok(())
    }
}

/// Mettre un IN ou un OUT à la corbeille.
#[derive(Debug)]
pub struct DeleteInOrOut<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> DeleteInOrOut<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Met l'IN ou l'OUT `path` à la corbeille, d'où il se restaure comme toute note ; rend son
    /// chemin dans la corbeille.
    ///
    /// # Errors
    ///
    /// [`InOutError::Inactive`] si l'IN/OUT n'est pas activé ; [`InOutError::Gone`] s'il n'existe
    /// plus ; [`InOutError::NotAnInOrOut`] si la note n'en est pas un ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, settings: InOutSettings, path: &NotePath) -> Result<NotePath, AppError> {
        settings.activated()?;
        read_in_or_out(self.store, path)?;
        Ok(Trash::new(self.store).put_note(path)?.at)
    }
}

#[cfg(test)]
#[path = "in_out_tests.rs"]
mod tests;
