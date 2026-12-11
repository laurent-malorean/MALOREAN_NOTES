//! L'Inbox (spécification `doc/specs/inbox.md`, format `doc/format/inbox.md`) : ajouter un élément,
//! lire la liste rangée par semaine et le nombre d'éléments, lire un élément, modifier le texte d'un
//! texte, mettre un élément à la corbeille, coller un élément dans une note. Les mêmes règles pour
//! l'écran et pour les IA : l'Inbox doit être activée. Chaque cas d'usage lit le fichier le plus
//! récent, décide avec les règles pures du domaine, puis écrit.

use domain::inbox::{
    InboxContent, InboxError, InboxItem, InboxSettings, InboxUnreadable, InboxWeek, IsoWeek,
    Pasted, WebPage, by_week, clean_text, inbox_folder, is_inbox_place, item_name, may_be_read,
    new_content, pasted, preview_image_name, read_page, web_address_only, with_text,
};
use domain::{AttachmentName, ContentType, NotePath, RefusedAttachment, WebAddress};

use super::folders::EnsureFolder;
use super::unique_titles::arrive;
use super::{AttachFile, AttachmentSource, MAX_ATTACHMENT_MEGABYTES, Trash};
use crate::{AppError, Clock, NoteEdit, NoteStore, StoreError, WebPages};

/// Les extensions d'un fichier dont le contenu devient un élément texte.
const TEXT_EXTENSIONS: [&str; 2] = ["txt", "md"];
const BYTES_PER_MEGABYTE: usize = 1024 * 1024;

/// Ce qu'on jette dans l'Inbox.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InboxAddition<'a> {
    /// Un texte écrit dans le champ de l'Inbox : toujours un élément texte.
    Written(&'a str),
    /// Un texte collé : une adresse web s'il n'est qu'une adresse `http` ou `https`, sinon un
    /// texte.
    Pasted(&'a str),
    /// Un fichier : une image ou un PDF collé (seul son type est connu) ou glissé (son nom).
    File {
        /// D'où il vient : son nom en dépend.
        source: AttachmentSource<'a>,
        /// Son contenu.
        bytes: &'a [u8],
    },
}

/// Un élément lu, avec le chemin de sa note.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InboxItemRead {
    /// Le chemin de sa note.
    pub path: NotePath,
    /// Ce qu'il porte.
    pub item: InboxItem,
}

/// L'Inbox lue.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InboxView {
    /// Le nombre d'éléments (les illisibles ne comptent pas).
    pub count: usize,
    /// Les éléments par semaine, la plus récente d'abord.
    pub weeks: Vec<InboxWeek<InboxItemRead>>,
    /// Les éléments illisibles, avec leur raison, par chemin.
    pub unreadable: Unreadable,
    /// La semaine en cours : celle d'aujourd'hui, lue à l'horloge.
    pub current: IsoWeek,
}

/// Les éléments illisibles, avec leur raison, par chemin.
type Unreadable = Vec<(NotePath, InboxUnreadable)>;

/// Les éléments lus du dossier, et les illisibles ; un dossier absent n'en a aucun.
fn read_all(store: &dyn NoteStore) -> Result<(Vec<InboxItemRead>, Unreadable), AppError> {
    let notes = match store.list(&inbox_folder()) {
        Ok(notes) => notes,
        Err(StoreError::FolderNotFound(_)) => return Ok((Vec::new(), Vec::new())),
        Err(error) => return Err(error.into()),
    };
    let mut items = Vec::new();
    let mut unreadable = Vec::new();
    for note in notes {
        if note.path.name().is_canvas() {
            continue;
        }
        match InboxItem::read(&note.content) {
            Some(Ok(item)) => items.push(InboxItemRead {
                path: note.path,
                item,
            }),
            Some(Err(reason)) => unreadable.push((note.path, reason)),
            None => {}
        }
    }
    unreadable.sort_by_key(|(path, _)| path.to_path());
    Ok((items, unreadable))
}

/// Lire l'Inbox : ses éléments par semaine, leur nombre, les illisibles.
#[derive(Debug)]
pub struct ReadInbox<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> ReadInbox<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge (la semaine en cours).
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// L'Inbox, rangée par semaine (format § 4), avec la semaine en cours.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si l'Inbox n'est pas activée ; [`AppError::StorageUnavailable`] si
    /// le stockage ne répond pas ; [`AppError::CrmDay`] si l'horloge donne un jour qui n'existe pas.
    pub fn execute(&self, settings: InboxSettings) -> Result<InboxView, AppError> {
        settings.activated()?;
        let current = IsoWeek::of(self.clock.now())?;
        let (items, unreadable) = read_all(self.store)?;
        Ok(InboxView {
            current,
            count: items.len(),
            weeks: by_week(items, |read| {
                (read.item.week, read.item.added, read.path.name())
            }),
            unreadable,
        })
    }

    /// Le nombre d'éléments seul : le compteur de la barre latérale.
    ///
    /// # Errors
    ///
    /// Celles de [`Self::execute`].
    pub fn count(&self, settings: InboxSettings) -> Result<usize, AppError> {
        settings.activated()?;
        Ok(read_all(self.store)?.0.len())
    }
}

/// L'élément `path`, tel qu'il est maintenant sur le disque, avec son texte ; `Ok(Err(…))` s'il
/// est illisible.
fn read_item(
    store: &dyn NoteStore,
    path: &NotePath,
) -> Result<(String, Result<InboxItem, InboxUnreadable>), AppError> {
    if !is_inbox_place(path) || path.name().is_canvas() {
        return Err(InboxError::NotAnItem.into());
    }
    let content = match store.read(path) {
        Ok(note) => note.content,
        Err(StoreError::NotFound(_) | StoreError::FolderNotFound(_)) => {
            return Err(InboxError::Gone.into());
        }
        Err(error) => return Err(error.into()),
    };
    let item = InboxItem::read(&content).ok_or(InboxError::NotAnItem)?;
    Ok((content, item))
}

/// L'élément lisible `path`.
fn readable_item(store: &dyn NoteStore, path: &NotePath) -> Result<InboxItem, AppError> {
    read_item(store, path)?
        .1
        .map_err(|_| InboxError::NotAnItem.into())
}

/// La copie locale de l'image d'une page, à écrire dans les pièces jointes de l'élément.
type PreviewImage = (AttachmentName, Vec<u8>);

/// Ajouter un élément à l'Inbox.
#[derive(Debug)]
pub struct AddToInbox<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
    web: Option<&'a dyn WebPages>,
}

impl<'a> AddToInbox<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge ; sans [`Self::reading`], une
    /// adresse web garde l'adresse seule.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self {
            store,
            clock,
            web: None,
        }
    }

    /// La page d'une adresse web collée est lue une fois par `web` (fiche 0186).
    #[must_use]
    pub fn reading(mut self, web: &'a dyn WebPages) -> Self {
        self.web = Some(web);
        self
    }

    /// Ce que dit la page de `address` (titre, résumé, site) et la copie de son image ; rien
    /// pour une adresse du Mac ou du réseau local, ou une page qui ne se lit pas.
    fn read_page(&self, address: &WebAddress) -> (WebPage, Option<PreviewImage>) {
        let Some(web) = self.web.filter(|_| may_be_read(address.as_str())) else {
            return (WebPage::default(), None);
        };
        let Some(html) = web.page(address) else {
            return (WebPage::default(), None);
        };
        let reading = read_page(&html, address);
        let image = reading
            .image
            .filter(|image| may_be_read(image.as_str()))
            .and_then(|image| web.image(&image))
            .and_then(|image| Some((preview_image_name(&image.media_type)?, image.bytes)));
        let mut page = reading.page;
        page.image = image.as_ref().map(|(name, _)| name.clone());
        (page, image)
    }

    /// Écrit l'élément que donne `addition` dans le dossier `inbox/` (créé avec le premier), sous
    /// le nom tiré du moment présent (`-2`, `-3`… s'il est pris) ; une image ou un PDF est copié
    /// dans ses pièces jointes. Rend le chemin de sa note.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si l'Inbox n'est pas activée ; [`InboxError::EmptyText`] pour un
    /// texte vide ; [`InboxError::RefusedFile`] pour un fichier qui n'est ni une image, ni un PDF,
    /// ni un texte `.txt` ou `.md` lisible ; [`AppError::AttachmentTooLarge`] au-delà de
    /// [`MAX_ATTACHMENT_MEGABYTES`] ; [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(
        &self,
        settings: InboxSettings,
        addition: InboxAddition<'_>,
    ) -> Result<NotePath, AppError> {
        settings.activated()?;
        let added = self.clock.now();
        let mut preview = None;
        let (content, file) = match addition {
            InboxAddition::Written(text) => (text_content(text)?, None),
            InboxAddition::Pasted(text) => match web_address_only(text) {
                Some(address) => {
                    let (page, image) = self.read_page(&address);
                    preview = image;
                    (InboxContent::WebAddress { address, page }, None)
                }
                None => (text_content(text)?, None),
            },
            InboxAddition::File { source, bytes } => {
                if bytes.len() > MAX_ATTACHMENT_MEGABYTES * BYTES_PER_MEGABYTE {
                    return Err(AppError::AttachmentTooLarge {
                        limit_megabytes: MAX_ATTACHMENT_MEGABYTES,
                    });
                }
                file_content(source, bytes, added)?
            }
        };
        let item = InboxItem::new(added, content)?;
        let folder = EnsureFolder::new(self.store).execute(&inbox_folder())?;
        let wanted = item_name(added);
        let name = arrive(self.store, &folder, "", &wanted, false)?.name;
        let note = NotePath::new(folder, name);
        let mut item = item;
        if let InboxContent::File(file) = &mut item.content {
            let existing = self.store.attachment_names(&note)?;
            *file = file.clone().deduplicated(|candidate| {
                existing.iter().any(|taken| taken.same_file_as(candidate))
            })?;
        }
        NoteEdit::new(self.store).create(&note, &new_content(&item, note.name()))?;
        if let (InboxContent::File(name), Some(bytes)) = (&item.content, file)
            && let Err(error) = self.store.write_attachment(&note, name, bytes)
        {
            // L'élément sans son fichier serait trompeur : il part à la corbeille.
            Trash::new(self.store).put_note(&note)?;
            return Err(error.into());
        }
        if let Some((name, bytes)) = preview
            && let Err(error) = self.store.write_attachment(&note, &name, &bytes)
        {
            // L'aperçu reste sans sa copie : la carte montre alors l'icône de la sorte.
            tracing::warn!(
                operation = "inbox_preview",
                result = "failed",
                cause = %error.technical_cause(),
                "image d'aperçu non gardée"
            );
        }
        Ok(note)
    }
}

/// Le texte d'un élément texte : refusé s'il est vide.
fn text_content(text: &str) -> Result<InboxContent, AppError> {
    let text = clean_text(text);
    if text.is_empty() {
        return Err(InboxError::EmptyText.into());
    }
    Ok(InboxContent::Text(text))
}

/// Ce que devient un fichier jeté dans l'Inbox : un texte (`.txt`, `.md`), ou une image ou un PDF
/// avec son contenu à copier.
fn file_content<'b>(
    source: AttachmentSource<'_>,
    bytes: &'b [u8],
    added: domain::Moment,
) -> Result<(InboxContent, Option<&'b [u8]>), AppError> {
    let refused = |name: &str| AppError::from(InboxError::RefusedFile(name.to_owned()));
    let name = match source {
        AttachmentSource::Pasted { media_type } => AttachmentName::pasted(media_type, &added)
            .map_err(|RefusedAttachment::UnsupportedType(kind)| refused(&kind))?,
        AttachmentSource::Dropped { file_name } => {
            let file = file_name.rsplit(['/', '\\']).next().unwrap_or(file_name);
            let is_text = file.rsplit_once('.').is_some_and(|(_, extension)| {
                TEXT_EXTENSIONS.contains(&extension.to_ascii_lowercase().as_str())
            });
            if is_text {
                let text = std::str::from_utf8(bytes).map_err(|_| refused(file))?;
                return Ok((text_content(text)?, None));
            }
            AttachmentName::dropped(file_name).map_err(|_| refused(file))?
        }
    };
    Ok((InboxContent::File(name), Some(bytes)))
}

/// Lire un élément, pour l'ouvrir en grand.
#[derive(Debug)]
pub struct ReadInboxItem<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> ReadInboxItem<'a> {
    /// Le cas d'usage, branché sur l'espace de travail.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// L'élément `path`.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si l'Inbox n'est pas activée ; [`InboxError::Gone`] s'il n'existe
    /// plus ; [`InboxError::NotAnItem`] si la note n'est pas un élément lisible ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(
        &self,
        settings: InboxSettings,
        path: &NotePath,
    ) -> Result<InboxItemRead, AppError> {
        settings.activated()?;
        Ok(InboxItemRead {
            path: path.clone(),
            item: readable_item(self.store, path)?,
        })
    }
}

/// Modifier le texte d'un élément texte.
#[derive(Debug)]
pub struct ChangeInboxText<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> ChangeInboxText<'a> {
    /// Le cas d'usage, branché sur l'espace de travail.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Le texte de l'élément `path` devient `text` (vide permis, pendant la frappe) ; l'en-tête et
    /// le nom du fichier ne changent pas. Rien n'est écrit si rien ne change.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si l'Inbox n'est pas activée ; [`InboxError::Gone`] s'il n'existe
    /// plus ; [`InboxError::NotAnItem`] si la note n'est pas un élément lisible ;
    /// [`InboxError::NotAText`] si l'élément n'est pas un texte ; [`AppError::StorageUnavailable`]
    /// si le stockage ne répond pas.
    pub fn execute(
        &self,
        settings: InboxSettings,
        path: &NotePath,
        text: &str,
    ) -> Result<(), AppError> {
        settings.activated()?;
        let edit = NoteEdit::new(self.store);
        edit.hold(&[path]);
        let (content, item) = read_item(self.store, path)?;
        let item = item.map_err(|_| InboxError::NotAnItem)?;
        if !matches!(item.content, InboxContent::Text(_)) {
            return Err(InboxError::NotAText.into());
        }
        let written = with_text(&content, text);
        if written != content {
            edit.overwrite(&edit.open(path)?, &written)?;
        }
        Ok(())
    }
}

/// Mettre un élément à la corbeille.
#[derive(Debug)]
pub struct DeleteInboxItem<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> DeleteInboxItem<'a> {
    /// Le cas d'usage, branché sur l'espace de travail.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Met l'élément `path` (même illisible) et ses pièces jointes à la corbeille, d'où il se
    /// restaure comme toute note ; rend son chemin dans la corbeille.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si l'Inbox n'est pas activée ; [`InboxError::Gone`] s'il n'existe
    /// plus ; [`InboxError::NotAnItem`] si la note n'est pas un élément ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, settings: InboxSettings, path: &NotePath) -> Result<NotePath, AppError> {
        settings.activated()?;
        read_item(self.store, path).map(drop)?;
        Ok(Trash::new(self.store).put_note(path)?.at)
    }
}

/// Coller un élément dans une note, puis le retirer de l'Inbox.
#[derive(Debug)]
pub struct PasteInboxItem<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> PasteInboxItem<'a> {
    /// Le cas d'usage, branché sur l'espace de travail et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// Le Markdown à insérer dans la note `into` pour l'élément `path` : son texte, le lien titré
    /// de son adresse, ou le lien vers la copie de son fichier, écrite dans les pièces jointes de
    /// `into` ; l'élément part ensuite à la corbeille. Un texte ou une adresse web se colle dans
    /// une note ou un cahier de recherche ; une image ou un PDF dans une note seulement.
    ///
    /// # Errors
    ///
    /// [`InboxError::Inactive`] si l'Inbox n'est pas activée ; [`InboxError::Gone`],
    /// [`InboxError::NotAnItem`] comme [`ReadInboxItem::execute`] ; [`InboxError::NotPastableHere`]
    /// si `into` ne reçoit pas cette sorte ; [`AppError::NoteNotFound`] si `into` n'existe pas ;
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas. Rien ne quitte l'Inbox tant
    /// que le collage n'a pas réussi.
    pub fn execute(
        &self,
        settings: InboxSettings,
        path: &NotePath,
        into: &NotePath,
    ) -> Result<String, AppError> {
        settings.activated()?;
        let item = readable_item(self.store, path)?;
        let target = self.store.read(into)?;
        let kind = ContentType::of_file(into.name(), &target.content);
        let pasted = pasted(&item.content);
        let accepted = matches!(
            kind,
            ContentType::Note
                | ContentType::Agenda12Event
                | ContentType::Reporting
                | ContentType::In
                | ContentType::Out
        ) || (matches!(pasted, Pasted::Markdown(_))
            && kind == ContentType::ResearchNotebook);
        if !accepted {
            return Err(InboxError::NotPastableHere.into());
        }
        let markdown = match pasted {
            Pasted::Markdown(markdown) => markdown,
            Pasted::File(file) => {
                let bytes = self.store.read_attachment(path, file)?;
                AttachFile::new(self.store, self.clock).execute(
                    into,
                    AttachmentSource::Dropped {
                        file_name: &file.to_name(),
                    },
                    &bytes,
                )?
            }
        };
        Trash::new(self.store).put_note(path)?;
        Ok(markdown)
    }
}

#[cfg(test)]
#[path = "inbox_tests.rs"]
mod tests;

#[cfg(test)]
#[path = "inbox_web_tests.rs"]
mod web_tests;
