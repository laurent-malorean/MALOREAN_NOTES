//! L'IN/OUT de l'espace de travail ouvert (ou, pour un outil, de l'espace visé) : ses réglages, ses
//! chiffres d'une période, et les gestes sur un IN ou un OUT (spécification `doc/specs/in-out.md`).
//! Les mêmes méthodes servent à l'écran et aux outils des IA.

use application::use_cases::{AddInOrOut, ChangeInOrOut, DeleteInOrOut, InOrOutDraft, ReadInOut};
use domain::NotePath;
use domain::in_out::{InOutPeriod, InOutSettings};

use super::Session;
use crate::{ApiError, InOrOutDraftItem, InOutItem, InOutPeriodItem, InOutSettingsItem, SavedNote};

impl Session {
    /// Les réglages de l'IN/OUT de l'espace de travail ouvert ; relus dans les préférences à
    /// chaque appel.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; préférences illisibles, aucun espace
    /// de travail ouvert.
    pub fn in_out_settings(&self) -> Result<InOutSettingsItem, ApiError> {
        Ok(self.in_out_settings_of_workspace()?.into())
    }

    /// Choisit les réglages de l'IN/OUT de l'espace de travail ouvert. Aucun IN ni OUT n'est
    /// touché.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; poids hors de 1 à 100, préférences
    /// impossibles à écrire, aucun espace de travail ouvert.
    pub fn set_in_out_settings(&self, item: InOutSettingsItem) -> Result<(), ApiError> {
        let settings = InOutSettings::try_from(item)?;
        let opened = self.opened()?;
        Ok(self
            .manage()
            .choose_in_out_settings(&opened.name, settings)?)
    }

    /// L'IN/OUT de la période `period` (l'année civile en cours sans période) : chiffres, IN et
    /// OUT, fichiers illisibles, années.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; IN/OUT pas activé, période refusée,
    /// stockage indisponible, aucun espace de travail ouvert.
    pub fn read_in_out(&self, period: Option<InOutPeriodItem>) -> Result<InOutItem, ApiError> {
        let period = period.map(InOutPeriod::try_from).transpose()?;
        let settings = self.in_out_settings_of_workspace()?;
        let store = self.store()?;
        let view = ReadInOut::new(&*store, &*self.clock).execute(settings, period)?;
        Ok(view.into())
    }

    /// Ajoute l'IN ou l'OUT décrit par `draft` ; rend le chemin de sa note.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; IN/OUT pas activé, titre vide, mois
    /// futur ou invalide, stockage indisponible, aucun espace de travail ouvert. Rien n'est écrit.
    pub fn add_in_or_out(&self, draft: InOrOutDraftItem) -> Result<SavedNote, ApiError> {
        let draft = InOrOutDraft::try_from(draft)?;
        let settings = self.in_out_settings_of_workspace()?;
        let store = self.store()?;
        let added = AddInOrOut::new(&*store, &*self.clock).execute(settings, &draft)?;
        self.worker.request();
        Ok(SavedNote {
            path: added.to_path(),
        })
    }

    /// Donne à l'IN ou à l'OUT `path` tout ce que porte `draft`.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; IN/OUT pas activé, IN ou OUT disparu,
    /// note qui n'en est pas un, titre vide, mois futur ou invalide, stockage indisponible, aucun
    /// espace de travail ouvert. Rien n'est écrit.
    pub fn change_in_or_out(&self, path: &str, draft: InOrOutDraftItem) -> Result<(), ApiError> {
        let draft = InOrOutDraft::try_from(draft)?;
        let path = NotePath::parse(path)?;
        let settings = self.in_out_settings_of_workspace()?;
        let store = self.store()?;
        ChangeInOrOut::new(&*store, &*self.clock).execute(settings, &path, &draft)?;
        self.worker.request();
        Ok(())
    }

    /// Met l'IN ou l'OUT `path` à la corbeille ; rend son chemin dans la corbeille, d'où il se
    /// restaure comme toute note.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué ; IN/OUT pas activé, IN ou OUT disparu,
    /// note qui n'en est pas un, stockage indisponible, aucun espace de travail ouvert.
    pub fn delete_in_or_out(&self, path: &str) -> Result<String, ApiError> {
        let path = NotePath::parse(path)?;
        let settings = self.in_out_settings_of_workspace()?;
        let store = self.store()?;
        let trashed = DeleteInOrOut::new(&*store).execute(settings, &path)?;
        self.worker.request();
        Ok(trashed.to_path())
    }

    fn in_out_settings_of_workspace(&self) -> Result<InOutSettings, ApiError> {
        let opened = self.opened()?;
        Ok(self.manage().in_out_settings(&opened.name)?)
    }
}
