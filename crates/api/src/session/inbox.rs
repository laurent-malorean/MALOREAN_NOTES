//! L'Inbox de l'espace de travail ouvert (ou, pour l'outil des IA, de l'espace visé) : ses
//! réglages, ses éléments, et les gestes sur un élément (spécification `doc/specs/inbox.md`). Les
//! mêmes méthodes servent à l'écran et à l'outil des IA.

use std::sync::Arc;

use application::use_cases::{
    AddToInbox, AttachmentSource, ChangeInboxText, DeleteInboxItem, InboxAddition, PasteInboxItem,
    ReadInbox, ReadInboxItem,
};
use application::{AppError, WebPages};
use domain::inbox::{InboxError, InboxSettings};
use domain::{AttachmentName, Folder, NotePath};

use super::Session;
use crate::{ApiError, InboxItemItem, InboxSettingsItem, InboxViewItem, SavedNote};

impl Session {
    /// La même session, qui lit la page d'une adresse web ajoutée à l'Inbox par `web_pages`.
    #[must_use]
    pub fn with_web_pages(mut self, web_pages: Arc<dyn WebPages>) -> Self {
        self.web_pages = web_pages;
        self
    }

    /// Les réglages de l'Inbox de l'espace de travail ouvert ; relus dans les préférences à chaque
    /// appel.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; préférences illisibles, aucun espace
    /// de travail ouvert.
    pub fn inbox_settings(&self) -> Result<InboxSettingsItem, ApiError> {
        Ok(self.inbox_settings_of_workspace()?.into())
    }

    /// Choisit les réglages de l'Inbox de l'espace de travail ouvert. Aucun élément n'est touché.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; préférences impossibles à écrire,
    /// aucun espace de travail ouvert.
    pub fn set_inbox_settings(&self, item: InboxSettingsItem) -> Result<(), ApiError> {
        let opened = self.opened()?;
        Ok(self
            .manage()
            .choose_inbox_settings(&opened.name, item.into())?)
    }

    /// L'Inbox : ses éléments par semaine, leur nombre, les illisibles.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, stockage
    /// indisponible, aucun espace de travail ouvert.
    pub fn read_inbox(&self) -> Result<InboxViewItem, ApiError> {
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        Ok(ReadInbox::new(&*store, &*self.clock)
            .execute(settings)?
            .into())
    }

    /// Le nombre d'éléments de l'Inbox : le compteur de la barre latérale.
    ///
    /// # Errors
    ///
    /// Celles de [`Self::read_inbox`].
    pub fn count_inbox(&self) -> Result<u32, ApiError> {
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        let count = ReadInbox::new(&*store, &*self.clock).count(settings)?;
        Ok(u32::try_from(count).unwrap_or(u32::MAX))
    }

    /// L'élément `path`, pour l'ouvrir en grand.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, chemin invalide,
    /// élément disparu, note qui n'est pas un élément, stockage indisponible.
    pub fn read_inbox_item(&self, path: &str) -> Result<InboxItemItem, ApiError> {
        let path = NotePath::parse(path)?;
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        let read = ReadInboxItem::new(&*store).execute(settings, &path)?;
        Ok(InboxItemItem::from(&read))
    }

    /// Ajoute un texte à l'Inbox : écrit (`pasted` faux), il est toujours un texte ; collé, il
    /// devient une adresse web s'il n'est qu'une adresse. Rend le chemin de la note de l'élément.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, texte vide,
    /// stockage indisponible, aucun espace de travail ouvert. Rien n'est écrit.
    pub fn add_text_to_inbox(&self, text: &str, pasted: bool) -> Result<SavedNote, ApiError> {
        let addition = if pasted {
            InboxAddition::Pasted(text)
        } else {
            InboxAddition::Written(text)
        };
        self.add_to_inbox(addition)
    }

    /// Ajoute un fichier à l'Inbox : une image ou un PDF (copié), ou un `.txt` ou un `.md` (son
    /// contenu devient un texte). Rend le chemin de la note de l'élément.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, fichier refusé
    /// (nommé), trop gros, stockage indisponible, aucun espace de travail ouvert.
    pub fn add_file_to_inbox(
        &self,
        source: AttachmentSource<'_>,
        bytes: &[u8],
    ) -> Result<SavedNote, ApiError> {
        self.add_to_inbox(InboxAddition::File { source, bytes })
    }

    /// Ajoute à l'Inbox une copie de l'image ou du PDF `file` de l'espace de travail
    /// (`Documents/plan.pdf`) : l'entrée de l'outil des IA, qui ne reçoit jamais de contenu brut.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée (dit d'abord),
    /// chemin invalide, fichier qui n'est ni une image ni un PDF (nommé), fichier absent ou hors
    /// de l'espace de travail, trop gros, stockage indisponible.
    pub fn add_workspace_file_to_inbox(&self, file: &str) -> Result<SavedNote, ApiError> {
        self.inbox_settings_of_workspace()?
            .activated()
            .map_err(AppError::from)?;
        let (folder, name) = file.rsplit_once('/').unwrap_or(("", file));
        let folder = Folder::parse(folder)?;
        let attachment = AttachmentName::existing(name)
            .ok_or_else(|| AppError::from(InboxError::RefusedFile(name.to_owned())))?;
        let bytes = self
            .store()?
            .read_file(&folder, &attachment)
            .map_err(AppError::from)?;
        self.add_file_to_inbox(AttachmentSource::Dropped { file_name: name }, &bytes)
    }

    fn add_to_inbox(&self, addition: InboxAddition<'_>) -> Result<SavedNote, ApiError> {
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        let added = AddToInbox::new(&*store, &*self.clock)
            .reading(&*self.web_pages)
            .execute(settings, addition)?;
        self.worker.request();
        Ok(SavedNote {
            path: added.to_path(),
        })
    }

    /// Le texte de l'élément texte `path` devient `text`.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, élément disparu,
    /// note qui n'est pas un élément, élément qui n'est pas un texte, stockage indisponible.
    pub fn change_inbox_text(&self, path: &str, text: &str) -> Result<(), ApiError> {
        let path = NotePath::parse(path)?;
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        ChangeInboxText::new(&*store).execute(settings, &path, text)?;
        self.worker.request();
        Ok(())
    }

    /// Met l'élément `path` à la corbeille ; rend son chemin dans la corbeille, d'où il se
    /// restaure comme toute note.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, élément disparu,
    /// note qui n'est pas un élément, stockage indisponible.
    pub fn delete_inbox_item(&self, path: &str) -> Result<String, ApiError> {
        let path = NotePath::parse(path)?;
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        let trashed = DeleteInboxItem::new(&*store).execute(settings, &path)?;
        self.worker.request();
        Ok(trashed.to_path())
    }

    /// Colle l'élément `path` dans la note `into` : rend le Markdown à insérer (une image ou un PDF
    /// est d'abord copié dans les pièces jointes de `into`), puis l'élément quitte l'Inbox.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; Inbox pas activée, élément disparu,
    /// note qui n'est pas un élément, collage refusé dans `into`, note absente, stockage
    /// indisponible. L'élément reste dans l'Inbox.
    pub fn paste_inbox_item(&self, path: &str, into: &str) -> Result<String, ApiError> {
        let path = NotePath::parse(path)?;
        let into = NotePath::parse(into)?;
        let settings = self.inbox_settings_of_workspace()?;
        let store = self.store()?;
        let markdown =
            PasteInboxItem::new(&*store, &*self.clock).execute(settings, &path, &into)?;
        self.worker.request();
        Ok(markdown)
    }

    fn inbox_settings_of_workspace(&self) -> Result<InboxSettings, ApiError> {
        let opened = self.opened()?;
        Ok(self.manage().inbox_settings(&opened.name)?)
    }
}
