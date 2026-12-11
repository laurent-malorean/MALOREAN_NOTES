//! Les espaces de travail connus : un nom et un dossier chacun, et celui qui est ouvert.
//!
//! Deux espaces de travail n'ont jamais le même nom (majuscules et forme Unicode ignorées) ni le même dossier.
//! Chacun est autorisé ou non pour les IA (décoché au départ) : une IA branchée ne voit et ne vise
//! que les espaces autorisés (fiche 0074). Chacun a aussi son dossier des modèles, s'il en a choisi un
//! (fiche 0077) : gardé ici, là où l'interface, les IA branchées et la colonne Claude Code le lisent.
//! Et sa note des favoris, s'il en a choisi une (fiche 0102). Et les réglages de ses reportings (spécification
//! `doc/specs/reporting-hebdomadaire.md`) : le dossier, le premier jour de la semaine, les jours actifs.

use domain::favorites_note::{PlaceChange, followed};
use domain::in_out::InOutSettings;
use domain::inbox::InboxSettings;
use domain::reporting::ReportingSettings;
use domain::{Folder, NotePath, comparison_key_of};

use crate::{AppError, WorkspaceLocation};

/// Le nom d'un espace de travail, tel que l'utilisateur l'a écrit, sans espaces autour.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WorkspaceName(String);

impl WorkspaceName {
    /// Le nom écrit, débarrassé des espaces autour.
    ///
    /// # Errors
    ///
    /// [`AppError::EmptyWorkspaceName`] s'il ne reste rien.
    pub fn new(name: &str) -> Result<Self, AppError> {
        let name = name.trim();
        if name.is_empty() {
            Err(AppError::EmptyWorkspaceName)
        } else {
            Ok(Self(name.to_owned()))
        }
    }

    /// Le nom, tel qu'il est gardé.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// Les deux noms désignent-ils le même espace de travail ? Casse et forme Unicode ignorées, par
    /// la règle des noms du domaine ([`comparison_key_of`], fiche 0172) ; les accents comptent.
    #[must_use]
    pub fn same_as(&self, other: &Self) -> bool {
        comparison_key_of(&self.0) == comparison_key_of(&other.0)
    }
}

/// Un espace de travail : un nom, et le dossier de ses notes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Workspace {
    /// Le nom choisi par l'utilisateur, par défaut celui du dossier.
    pub name: WorkspaceName,
    /// Le dossier de ses notes.
    pub location: WorkspaceLocation,
}

/// La liste des espaces de travail, dans l'ordre où on les a ajoutés, et celui qui est ouvert.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Workspaces {
    list: Vec<Workspace>,
    /// Pour chaque espace de la liste, dans le même ordre : l'utilisateur l'a-t-il autorisé pour
    /// les IA ? Décoché au départ.
    allowed: Vec<bool>,
    /// Pour chaque espace de la liste, dans le même ordre : son dossier des modèles, s'il en a
    /// choisi un (fiche 0077).
    templates: Vec<Option<Folder>>,
    /// Pour chaque espace de la liste, dans le même ordre : sa note des favoris, s'il en a choisi
    /// une (fiche 0102).
    favorites: Vec<Option<NotePath>>,
    /// Pour chaque espace de la liste, dans le même ordre : les réglages de ses reportings
    /// (ceux par défaut tant qu'il n'en a pas choisi d'autres).
    reporting: Vec<ReportingSettings>,
    /// Pour chaque espace de la liste, dans le même ordre : les réglages de son IN/OUT (pas activé,
    /// poids par défaut, tant qu'il n'en a pas choisi d'autres).
    in_out: Vec<InOutSettings>,
    /// Pour chaque espace de la liste, dans le même ordre : les réglages de son Inbox (pas activée
    /// tant qu'il n'en a pas choisi d'autres).
    inbox: Vec<InboxSettings>,
    active: Option<WorkspaceName>,
}

impl Workspaces {
    /// La liste telle qu'elle a été gardée. Un espace de travail dont le nom ou le dossier est
    /// déjà pris par un précédent est oublié ; un espace ouvert inconnu de la liste aussi.
    #[must_use]
    pub fn from_saved(saved: Vec<Workspace>, active: Option<WorkspaceName>) -> Self {
        let mut list: Vec<Workspace> = Vec::new();
        for workspace in saved {
            let taken = list.iter().any(|kept| {
                kept.name.same_as(&workspace.name) || kept.location == workspace.location
            });
            if !taken {
                list.push(workspace);
            }
        }
        let active = active
            .and_then(|name| list.iter().find(|w| w.name.same_as(&name)))
            .map(|w| w.name.clone());
        let allowed = vec![false; list.len()];
        let templates = vec![None; list.len()];
        let favorites = vec![None; list.len()];
        let reporting = vec![ReportingSettings::default(); list.len()];
        let in_out = vec![InOutSettings::default(); list.len()];
        let inbox = vec![InboxSettings::default(); list.len()];
        Self {
            list,
            allowed,
            templates,
            favorites,
            reporting,
            in_out,
            inbox,
            active,
        }
    }

    /// Les espaces de travail, dans l'ordre où on les a ajoutés.
    #[must_use]
    pub fn list(&self) -> &[Workspace] {
        &self.list
    }

    /// L'espace de travail ouvert en dernier, s'il y en a un.
    #[must_use]
    pub fn active(&self) -> Option<&Workspace> {
        let name = self.active.as_ref()?;
        self.list.iter().find(|w| w.name.same_as(name))
    }

    /// L'espace de travail qui porte ce nom.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne le porte.
    pub fn find(&self, name: &WorkspaceName) -> Result<&Workspace, AppError> {
        self.list
            .iter()
            .find(|w| w.name.same_as(name))
            .ok_or_else(|| AppError::WorkspaceNotFound(name.as_str().to_owned()))
    }

    /// La liste avec `workspace` en plus, qui devient l'espace ouvert.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNameTaken`] si un autre porte déjà ce nom,
    /// [`AppError::WorkspaceFolderTaken`] si un autre a déjà ce dossier.
    pub fn added(mut self, workspace: Workspace) -> Result<Self, AppError> {
        if let Some(owner) = self.list.iter().find(|w| w.location == workspace.location) {
            return Err(AppError::WorkspaceFolderTaken(
                owner.name.as_str().to_owned(),
            ));
        }
        self.refuse_taken_name(&workspace.name, None)?;
        self.active = Some(workspace.name.clone());
        self.list.push(workspace);
        self.allowed.push(false);
        self.templates.push(None);
        self.favorites.push(None);
        self.reporting.push(ReportingSettings::default());
        self.in_out.push(InOutSettings::default());
        self.inbox.push(InboxSettings::default());
        Ok(self)
    }

    /// La même liste, l'espace de travail `name` devenu l'espace ouvert.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn activated(mut self, name: &WorkspaceName) -> Result<Self, AppError> {
        self.active = Some(self.find(name)?.name.clone());
        Ok(self)
    }

    /// La même liste, l'espace de travail `name` renommé `new_name` ; son dossier ne change pas.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte `name`,
    /// [`AppError::WorkspaceNameTaken`] si un autre porte déjà `new_name`.
    pub fn renamed(
        mut self,
        name: &WorkspaceName,
        new_name: WorkspaceName,
    ) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.refuse_taken_name(&new_name, Some(index))?;
        if self
            .active
            .as_ref()
            .is_some_and(|active| active.same_as(name))
        {
            self.active = Some(new_name.clone());
        }
        self.list[index].name = new_name;
        Ok(self)
    }

    /// La liste sans l'espace de travail `name` ; son dossier n'est pas touché.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom,
    /// [`AppError::OpenWorkspaceKept`] si c'est l'espace ouvert.
    pub fn removed(mut self, name: &WorkspaceName) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        if self
            .active
            .as_ref()
            .is_some_and(|active| active.same_as(name))
        {
            return Err(AppError::OpenWorkspaceKept(name.as_str().to_owned()));
        }
        self.list.remove(index);
        self.allowed.remove(index);
        self.templates.remove(index);
        self.favorites.remove(index);
        self.reporting.remove(index);
        self.in_out.remove(index);
        self.inbox.remove(index);
        Ok(self)
    }

    /// La même liste, où les espaces qui portent ces noms sont autorisés pour les IA ; un nom
    /// inconnu est oublié. Sert à relire ce qui a été gardé.
    #[must_use]
    pub fn with_allowed(mut self, names: &[WorkspaceName]) -> Self {
        for (workspace, allowed) in self.list.iter().zip(&mut self.allowed) {
            *allowed = names.iter().any(|name| name.same_as(&workspace.name));
        }
        self
    }

    /// La même liste, où les espaces qui portent ces noms ont ces dossiers des modèles ; un nom
    /// inconnu est oublié. Sert à relire ce qui a été gardé.
    #[must_use]
    pub fn with_templates_folders(mut self, saved: &[(WorkspaceName, Folder)]) -> Self {
        for (workspace, templates) in self.list.iter().zip(&mut self.templates) {
            *templates = saved
                .iter()
                .find(|(name, _)| name.same_as(&workspace.name))
                .map(|(_, folder)| folder.clone());
        }
        self
    }

    /// Le dossier des modèles de l'espace de travail `name` ; rien s'il n'en a pas choisi, ou s'il
    /// est inconnu.
    #[must_use]
    pub fn templates_folder(&self, name: &WorkspaceName) -> Option<&Folder> {
        let index = self.index_of(name).ok()?;
        self.templates[index].as_ref()
    }

    /// La même liste, le dossier des modèles de l'espace de travail `name` devenu `folder` (aucun
    /// pour `None`).
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn choosing_templates_folder(
        mut self,
        name: &WorkspaceName,
        folder: Option<Folder>,
    ) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.templates[index] = folder;
        Ok(self)
    }

    /// La même liste, où les espaces qui portent ces noms ont ces notes des favoris ; un nom
    /// inconnu est oublié. Sert à relire ce qui a été gardé (fiche 0102).
    #[must_use]
    pub fn with_favorites_notes(mut self, saved: &[(WorkspaceName, NotePath)]) -> Self {
        for (workspace, favorites) in self.list.iter().zip(&mut self.favorites) {
            *favorites = saved
                .iter()
                .find(|(name, _)| name.same_as(&workspace.name))
                .map(|(_, note)| note.clone());
        }
        self
    }

    /// La note des favoris de l'espace de travail `name` ; rien s'il n'en a pas choisi, ou s'il
    /// est inconnu.
    #[must_use]
    pub fn favorites_note(&self, name: &WorkspaceName) -> Option<&NotePath> {
        let index = self.index_of(name).ok()?;
        self.favorites[index].as_ref()
    }

    /// La même liste, la note des favoris de l'espace de travail `name` devenue `note` (aucune
    /// pour `None`).
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn choosing_favorites_note(
        mut self,
        name: &WorkspaceName,
        note: Option<NotePath>,
    ) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.favorites[index] = note;
        Ok(self)
    }

    /// La même liste, où la note des favoris de l'espace de travail dont le dossier est `location`
    /// suit `change` : son nouveau chemin si elle a bougé, plus de note des favoris si elle est
    /// partie à la corbeille. Les autres espaces ne changent pas.
    #[must_use]
    pub fn with_favorites_note_following(
        mut self,
        location: &WorkspaceLocation,
        change: PlaceChange<'_>,
    ) -> Self {
        for (workspace, favorites) in self.list.iter().zip(&mut self.favorites) {
            if workspace.location == *location {
                *favorites = favorites.as_ref().and_then(|note| followed(note, change));
            }
        }
        self
    }

    /// La même liste, où les espaces qui portent ces noms ont ces réglages de reporting ; un nom
    /// inconnu est oublié. Sert à relire ce qui a été gardé.
    #[must_use]
    pub fn with_reporting_settings(mut self, saved: &[(WorkspaceName, ReportingSettings)]) -> Self {
        for (workspace, reporting) in self.list.iter().zip(&mut self.reporting) {
            if let Some((_, settings)) =
                saved.iter().find(|(name, _)| name.same_as(&workspace.name))
            {
                reporting.clone_from(settings);
            }
        }
        self
    }

    /// Les réglages des reportings de l'espace de travail `name` ; ceux par défaut s'il n'en a pas
    /// choisi d'autres, ou s'il est inconnu.
    #[must_use]
    pub fn reporting_settings(&self, name: &WorkspaceName) -> ReportingSettings {
        self.index_of(name)
            .map(|index| self.reporting[index].clone())
            .unwrap_or_default()
    }

    /// La même liste, les réglages des reportings de l'espace de travail `name` devenus `settings`.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn choosing_reporting_settings(
        mut self,
        name: &WorkspaceName,
        settings: ReportingSettings,
    ) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.reporting[index] = settings;
        Ok(self)
    }

    /// La même liste, où les espaces qui portent ces noms ont ces réglages d'IN/OUT ; un nom inconnu
    /// est oublié. Sert à relire ce qui a été gardé.
    #[must_use]
    pub fn with_in_out_settings(mut self, saved: &[(WorkspaceName, InOutSettings)]) -> Self {
        for (workspace, in_out) in self.list.iter().zip(&mut self.in_out) {
            if let Some((_, settings)) =
                saved.iter().find(|(name, _)| name.same_as(&workspace.name))
            {
                *in_out = *settings;
            }
        }
        self
    }

    /// Les réglages de l'IN/OUT de l'espace de travail `name` ; ceux par défaut s'il n'en a pas
    /// choisi d'autres, ou s'il est inconnu.
    #[must_use]
    pub fn in_out_settings(&self, name: &WorkspaceName) -> InOutSettings {
        self.index_of(name)
            .map(|index| self.in_out[index])
            .unwrap_or_default()
    }

    /// La même liste, les réglages de l'IN/OUT de l'espace de travail `name` devenus `settings`.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn choosing_in_out_settings(
        mut self,
        name: &WorkspaceName,
        settings: InOutSettings,
    ) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.in_out[index] = settings;
        Ok(self)
    }

    /// La même liste, où les espaces qui portent ces noms ont ces réglages d'Inbox ; un nom inconnu
    /// est oublié. Sert à relire ce qui a été gardé.
    #[must_use]
    pub fn with_inbox_settings(mut self, saved: &[(WorkspaceName, InboxSettings)]) -> Self {
        for (workspace, inbox) in self.list.iter().zip(&mut self.inbox) {
            if let Some((_, settings)) =
                saved.iter().find(|(name, _)| name.same_as(&workspace.name))
            {
                *inbox = *settings;
            }
        }
        self
    }

    /// Les réglages de l'Inbox de l'espace de travail `name` ; ceux par défaut (pas activée) s'il
    /// n'en a pas choisi d'autres, ou s'il est inconnu.
    #[must_use]
    pub fn inbox_settings(&self, name: &WorkspaceName) -> InboxSettings {
        self.index_of(name)
            .map(|index| self.inbox[index])
            .unwrap_or_default()
    }

    /// La même liste, les réglages de l'Inbox de l'espace de travail `name` devenus `settings`.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn choosing_inbox_settings(
        mut self,
        name: &WorkspaceName,
        settings: InboxSettings,
    ) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.inbox[index] = settings;
        Ok(self)
    }

    /// L'espace de travail `name` est-il autorisé pour les IA ? Faux s'il est inconnu.
    #[must_use]
    pub fn is_allowed(&self, name: &WorkspaceName) -> bool {
        self.list
            .iter()
            .zip(&self.allowed)
            .any(|(workspace, allowed)| *allowed && workspace.name.same_as(name))
    }

    /// Les espaces de travail autorisés pour les IA, dans l'ordre de la liste.
    #[must_use]
    pub fn allowed(&self) -> Vec<&Workspace> {
        self.list
            .iter()
            .zip(&self.allowed)
            .filter_map(|(workspace, allowed)| allowed.then_some(workspace))
            .collect()
    }

    /// L'espace de travail autorisé pour les IA qui porte ce nom. Un nom inconnu et un nom non
    /// autorisé donnent la même erreur : elle ne dit pas qu'un espace non autorisé existe.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotAllowed`] avec les noms des espaces autorisés.
    pub fn allowed_named(&self, name: &WorkspaceName) -> Result<&Workspace, AppError> {
        self.allowed()
            .into_iter()
            .find(|workspace| workspace.name.same_as(name))
            .ok_or_else(|| AppError::WorkspaceNotAllowed {
                name: name.as_str().to_owned(),
                allowed: self
                    .allowed()
                    .iter()
                    .map(|workspace| workspace.name.as_str().to_owned())
                    .collect(),
            })
    }

    /// La même liste, l'espace de travail `name` autorisé pour les IA.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn allowing(mut self, name: &WorkspaceName) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.allowed[index] = true;
        Ok(self)
    }

    /// La même liste, l'espace de travail `name` plus autorisé pour les IA.
    ///
    /// # Errors
    ///
    /// [`AppError::WorkspaceNotFound`] si aucun ne porte ce nom.
    pub fn forbidding(mut self, name: &WorkspaceName) -> Result<Self, AppError> {
        let index = self.index_of(name)?;
        self.allowed[index] = false;
        Ok(self)
    }

    fn index_of(&self, name: &WorkspaceName) -> Result<usize, AppError> {
        self.list
            .iter()
            .position(|w| w.name.same_as(name))
            .ok_or_else(|| AppError::WorkspaceNotFound(name.as_str().to_owned()))
    }

    fn refuse_taken_name(
        &self,
        name: &WorkspaceName,
        except: Option<usize>,
    ) -> Result<(), AppError> {
        let taken = self
            .list
            .iter()
            .enumerate()
            .any(|(index, w)| Some(index) != except && w.name.same_as(name));
        if taken {
            Err(AppError::WorkspaceNameTaken(name.as_str().to_owned()))
        } else {
            Ok(())
        }
    }
}

#[cfg(test)]
#[path = "workspaces_tests.rs"]
mod tests;

#[cfg(test)]
#[path = "workspaces_favorites_tests.rs"]
mod favorites_tests;
