//! La corbeille : y placer une note ou un dossier, voir ce qu'elle contient, restaurer, vider.

use domain::attachments::relink;
use domain::folder::sort_for_display;
use domain::saving::moved_note;
use domain::unique_title::Arrival;
use domain::{ContentType, FileName, Folder, NotePath, NoteSummary};

use super::crm_fiches::{
    ensure_fiche_folder_accepts, ensure_fiche_folder_is_free, fiches_of, owns_a_folder,
    restore_with, taken_with_folders, trash_with,
};
use super::unique_titles::arrive;
use crate::{AppError, NoteEdit, NoteStore, TrashContents};

/// Ce que montre la corbeille : ses dossiers dans l'ordre de l'arbre, ses notes par chemin.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TrashView {
    /// Les dossiers de la corbeille, chacun suivi des siens.
    pub folders: Vec<Folder>,
    /// Les notes de la corbeille, triées par chemin.
    pub notes: Vec<NoteSummary>,
}

/// Ce que la mise à la corbeille d'une note a réellement déplacé.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TrashedNote {
    /// Le chemin de la note dans la corbeille.
    pub at: NotePath,
    /// Les chemins d'origine des fichiers partis : la note, et les fiches de son CRM (ou les
    /// événements de son agenda 12) ; jamais une note ordinaire restée dans leur dossier.
    pub moved: Vec<NotePath>,
}

/// La corbeille de l'espace de travail ouvert. Rien n'y est supprimé tant qu'on ne la vide pas.
/// Un CRM y va avec ses fiches et en revient avec elles (fiche 0091) ; un agenda 12 de même avec ses
/// événements (fiche 0104).
#[derive(Debug)]
pub struct Trash<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> Trash<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Place la note (et ses pièces jointes) dans la corbeille, à son chemin d'origine ; si une
    /// note supprimée avant elle y est déjà, elle reçoit le premier suffixe libre, et ses liens
    /// vers ses pièces jointes suivent. Un CRM emporte ses fiches : le dossier qui porte son nom
    /// s'il ne contient que des fiches, sinon les fiches seules (une note ordinaire y reste) ; le
    /// dossier des fiches prend le même suffixe que lui. Rend son chemin dans la corbeille et les
    /// chemins d'origine des fichiers effectivement déplacés, relevés après chaque déplacement réussi.
    ///
    /// # Errors
    ///
    /// [`AppError::NoteNotFound`] si elle n'existe pas, [`AppError::NoteUnreadable`] si elle
    /// doit être renommée mais n'est pas du texte UTF-8, [`AppError::StorageUnavailable`] si le
    /// stockage ne répond pas.
    pub fn put_note(&self, note: &NotePath) -> Result<TrashedNote, AppError> {
        let edit = NoteEdit::new(self.store);
        edit.hold(&[note]);
        let trashed = self.store.trash()?;
        let fiches = fiches_of(self.store, note)?;
        // Un dossier de la corbeille qui porte déjà ce nom à la casse près est le même dossier : la
        // note y va sous sa graphie (fiche 0172).
        let folder = note.folder().spelled_like(&trashed.folders);
        let mut taken = names_in(&trashed, &folder);
        if fiches.is_some() {
            taken = taken_with_folders(taken, &trashed.folders, &folder);
        }
        let at = moved_note(note, &folder, &taken)?;
        if at.name() != note.name() {
            let open = edit.open(note)?;
            let relinked = relink(&open.content, note.name(), at.name());
            edit.overwrite_keeping_date(&open, &relinked)?;
        }
        let mut moved = match fiches {
            Some(fiches) => trash_with(self.store, &fiches, &at)?,
            None => Vec::new(),
        };
        self.store.trash_note(note, &at)?;
        moved.insert(0, note.clone());
        Ok(TrashedNote { at, moved })
    }

    /// Le nombre de fiches qui partent avec la note à la corbeille : celles de son CRM, zéro pour
    /// une note ordinaire.
    ///
    /// # Errors
    ///
    /// [`AppError::NoteNotFound`] si elle n'existe pas, [`AppError::StorageUnavailable`] si le
    /// stockage ne répond pas.
    pub fn fiches_with(&self, note: &NotePath) -> Result<usize, AppError> {
        Ok(fiches_of(self.store, note)?.map_or(0, |fiches| fiches.count()))
    }

    /// Place le dossier, avec tout ce qu'il contient, dans la corbeille, à son chemin d'origine ;
    /// s'il y est déjà, il devient `Nom 2`, `Nom 3`… Rend son chemin dans la corbeille. Réservé au
    /// cas d'usage [`super::TrashFolder`], qui refuse d'abord le dossier des fiches d'un CRM.
    ///
    /// # Errors
    ///
    /// [`AppError::RootCannotBeTrashed`] pour l'espace de travail lui-même,
    /// [`AppError::FolderNotFound`] si le dossier n'existe pas,
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub(super) fn put_folder(&self, folder: &Folder) -> Result<Folder, AppError> {
        if folder.parent().is_none() {
            return Err(AppError::RootCannotBeTrashed);
        }
        let trashed = self.store.trash()?;
        // `travail` jeté quand la corbeille a déjà `Travail` devient `travail 2` : la collision se
        // voit à la casse près, comme sur le disque (fiche 0172).
        let at = folder
            .parent()
            .zip(folder.name())
            .map(|(parent, name)| parent.spelled_like(&trashed.folders).join(name.clone()))
            .unwrap_or_else(|| folder.clone())
            .deduplicated(|candidate| candidate.is_among(&trashed.folders))?;
        self.store.trash_folder(folder, &at)?;
        Ok(at)
    }

    /// Ce que contient la corbeille.
    ///
    /// # Errors
    ///
    /// [`AppError::StorageUnavailable`] si la corbeille ne peut pas être lue.
    pub fn contents(&self) -> Result<TrashView, AppError> {
        let trashed = self.store.trash()?;
        let mut notes: Vec<NoteSummary> = trashed
            .notes
            .into_iter()
            .map(super::list_notes::summary)
            .collect();
        notes.sort_by(|a, b| a.path().cmp(b.path()));
        Ok(TrashView {
            folders: sort_for_display(trashed.folders),
            notes,
        })
    }

    /// Remet la note `at` de la corbeille à son chemin d'origine, en recréant ses dossiers ;
    /// si son titre y est pris (ou, sous un titre libre, son nom), elle reçoit un numéro, `Titre 2`
    /// dans son texte et son nom, ou le premier suffixe de nom libre (fiche 0117) ; ses liens vers
    /// ses pièces jointes suivent. Rend son chemin dans l'espace de travail.
    ///
    /// # Errors
    ///
    /// [`AppError::NoteNotFound`] si la corbeille n'a pas cette note,
    /// [`AppError::OnlyFichesInTheirFolder`] si son dossier est devenu celui des fiches d'un CRM
    /// (ou des événements d'un agenda 12) et qu'elle n'en est pas une fiche (la note reste dans la
    /// corbeille), [`AppError::FolderAlreadyHoldsNotes`] si c'est un CRM (ou un agenda 12) et que le
    /// dossier de son nom contient déjà une note qui n'est pas une de ses fiches (fiche 0163),
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn restore_note(&self, at: &NotePath) -> Result<NotePath, AppError> {
        let trashed = self.store.trash()?;
        let content = trashed
            .notes
            .iter()
            .find(|n| &n.path == at)
            .ok_or_else(|| AppError::NoteNotFound(at.clone()))?
            .content
            .clone();
        ensure_fiche_folder_accepts(
            self.store,
            at.folder(),
            ContentType::of_file(at.name(), &content),
        )?;
        // Un dossier recréé n'a rien de pris. Un CRM restauré fusionne ses fiches dans le dossier
        // de son nom : ce dossier n'est pas un nom pris.
        let folder_in_workspace = at.folder().spelled_like(&self.store.folders()?);
        let arrived = if self.has_folder(at.folder())? {
            arrive(self.store, &folder_in_workspace, &content, at.name(), false)?
        } else {
            Arrival {
                content: content.clone(),
                name: at.name().clone(),
            }
        };
        let to = NotePath::new(folder_in_workspace.clone(), arrived.name);
        if owns_a_folder(&content) {
            ensure_fiche_folder_is_free(self.store, &to, ContentType::of(&content))?;
        }
        let edit = NoteEdit::new(self.store);
        edit.hold(&[&to]);
        self.store.restore_note(at, &to)?;
        if arrived.content != content {
            edit.overwrite_keeping_date(&edit.open(&to)?, &arrived.content)?;
        }
        if owns_a_folder(&content) {
            restore_with(self.store, &trashed, (at, &to))?;
        }
        Ok(to)
    }

    /// Remet le dossier `at` de la corbeille à son chemin d'origine, avec tout ce qu'il contient.
    /// S'il existe déjà dans l'espace de travail, son contenu y est remis élément par élément ;
    /// les noms pris reçoivent un suffixe libre. La racine de la corbeille remet tout.
    ///
    /// # Errors
    ///
    /// [`AppError::FolderNotFound`] si la corbeille n'a pas ce dossier,
    /// [`AppError::OnlyFichesInTheirFolder`] si une de ses notes irait dans le dossier des fiches
    /// d'un CRM (ou des événements d'un agenda 12) sans en être une fiche : rien n'est remis,
    /// [`AppError::FolderAlreadyHoldsNotes`] si l'un des CRM (ou agendas 12) qu'il contient reviendrait
    /// dans un dossier de son nom qui contient déjà d'autres notes : rien n'est remis non plus,
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn restore_folder(&self, at: &Folder) -> Result<Folder, AppError> {
        let trashed = self.store.trash()?;
        for note in trashed
            .notes
            .iter()
            .filter(|n| n.path.folder().is_within(at))
        {
            let kind = ContentType::of_file(note.path.name(), &note.content);
            ensure_fiche_folder_accepts(self.store, note.path.folder(), kind)?;
            if owns_a_folder(&note.content) {
                ensure_fiche_folder_is_free(self.store, &note.path, kind)?;
            }
        }
        let is_root = at.parent().is_none();
        if !is_root && !at.is_among(&trashed.folders) {
            return Err(AppError::FolderNotFound(at.clone()));
        }
        if !self.has_folder(at)? {
            self.store.restore_folder(at, at)?;
            return self.in_workspace(at);
        }
        // `Travail` de la corbeille et `travail` de l'espace de travail sont le même dossier : le
        // contenu y est remis élément par élément (fiche 0172).
        for child in trashed
            .folders
            .iter()
            .filter(|f| f.parent().is_some_and(|parent| parent.same_folder_as(at)))
        {
            self.restore_folder(child)?;
        }
        for note in trashed
            .notes
            .iter()
            .filter(|n| n.path.folder().same_folder_as(at))
        {
            self.restore_note(&note.path)?;
        }
        // Vidé de son contenu, le dossier de la corbeille n'a plus de raison d'y rester.
        if !is_root && at.is_among(&self.store.trash()?.folders) {
            self.store.restore_folder(at, at)?;
        }
        self.in_workspace(at)
    }

    /// Supprime définitivement tout ce que contient la corbeille.
    ///
    /// # Errors
    ///
    /// [`AppError::StorageUnavailable`] si la suppression échoue.
    pub fn empty(&self) -> Result<(), AppError> {
        Ok(self.store.empty_trash()?)
    }

    fn has_folder(&self, folder: &Folder) -> Result<bool, AppError> {
        Ok(folder.parent().is_none() || folder.is_among(&self.store.folders()?))
    }

    /// Le dossier sous la graphie qu'il a dans l'espace de travail.
    fn in_workspace(&self, folder: &Folder) -> Result<Folder, AppError> {
        Ok(folder.spelled_like(&self.store.folders()?))
    }
}

/// Les noms des notes rangées dans ce dossier de la corbeille.
fn names_in(trashed: &TrashContents, folder: &Folder) -> Vec<FileName> {
    trashed
        .notes
        .iter()
        .filter(|n| n.path.folder().same_folder_as(folder))
        .map(|n| n.path.name().clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::InMemoryNoteStore;

    fn note(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn folder(text: &str) -> Folder {
        Folder::parse(text).unwrap()
    }

    fn workspace() -> InMemoryNoteStore {
        InMemoryNoteStore::with_notes(&[
            (
                "Travail/lundi.md",
                "# Lundi\n![plan](lundi.assets/plan.png)",
            ),
            ("Travail/Réunions/mardi.md", "# Mardi"),
        ])
    }

    fn trashed_paths(trash: &Trash<'_>) -> Vec<String> {
        trash
            .contents()
            .unwrap()
            .notes
            .iter()
            .map(|n| n.path().to_path())
            .collect()
    }

    #[test]
    fn a_trashed_note_keeps_its_original_path() {
        let store = workspace();
        let trash = Trash::new(&store);
        let at = trash.put_note(&note("Travail/lundi.md")).unwrap().at;
        assert_eq!(at, note("Travail/lundi.md"));
        assert_eq!(trashed_paths(&trash), ["Travail/lundi.md"]);
        assert!(store.read(&note("Travail/lundi.md")).is_err());
    }

    #[test]
    fn two_notes_deleted_from_the_same_path_do_not_overwrite_each_other() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        store
            .write(
                &note("Travail/lundi.md"),
                "# Lundi\n![plan](lundi.assets/plan.png)",
            )
            .unwrap();
        let at = trash.put_note(&note("Travail/lundi.md")).unwrap().at;
        assert_eq!(at, note("Travail/lundi-2.md"));
        assert_eq!(
            trashed_paths(&trash),
            ["Travail/lundi-2.md", "Travail/lundi.md"]
        );
        let second = store.trash().unwrap().notes;
        let renamed = second.iter().find(|n| n.path == at).unwrap();
        assert_eq!(renamed.content, "# Lundi\n![plan](lundi-2.assets/plan.png)");
    }

    #[test]
    fn a_trashed_folder_goes_whole_and_twice_gets_a_number() {
        let store = workspace();
        let trash = Trash::new(&store);
        assert_eq!(
            trash.put_folder(&folder("Travail")).unwrap(),
            folder("Travail")
        );
        store.create_folder(&folder("Travail")).unwrap();
        assert_eq!(
            trash.put_folder(&folder("Travail")).unwrap(),
            folder("Travail 2")
        );
        assert_eq!(
            trash
                .contents()
                .unwrap()
                .folders
                .iter()
                .map(Folder::to_path)
                .collect::<Vec<_>>(),
            ["Travail", "Travail/Réunions", "Travail 2"]
        );
    }

    #[test]
    fn the_workspace_itself_cannot_go_to_the_trash() {
        let store = workspace();
        assert_eq!(
            Trash::new(&store).put_folder(&Folder::root()),
            Err(AppError::RootCannotBeTrashed)
        );
    }

    #[test]
    fn the_trash_lists_note_titles() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        assert_eq!(trash.contents().unwrap().notes[0].title(), "Lundi");
    }

    #[test]
    fn a_restored_note_goes_back_even_if_its_folder_was_deleted() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_folder(&folder("Travail")).unwrap();
        let back = trash
            .restore_note(&note("Travail/Réunions/mardi.md"))
            .unwrap();
        assert_eq!(back, note("Travail/Réunions/mardi.md"));
        assert_eq!(store.read(&back).unwrap().content, "# Mardi");
    }

    #[test]
    fn a_restored_note_whose_name_is_taken_gets_a_suffix_and_its_links_follow() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        store.write(&note("Travail/lundi.md"), "# Nouveau").unwrap();
        let back = trash.restore_note(&note("Travail/lundi.md")).unwrap();
        assert_eq!(back, note("Travail/lundi-2.md"));
        assert_eq!(
            store.read(&back).unwrap().content,
            "# Lundi 2\n![plan](lundi-2.assets/plan.png)"
        );
    }

    #[test]
    fn a_restored_note_whose_title_is_taken_by_another_file_gets_a_number() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        store.write(&note("Travail/semaine.md"), "# LUNDI").unwrap();
        let back = trash.restore_note(&note("Travail/lundi.md")).unwrap();
        assert_eq!(back, note("Travail/lundi-2.md"));
        assert!(
            store
                .read(&back)
                .unwrap()
                .content
                .starts_with("# Lundi 2\n")
        );
        assert_eq!(
            store.read(&note("Travail/semaine.md")).unwrap().content,
            "# LUNDI"
        );
    }

    #[test]
    fn a_restored_note_whose_title_is_free_is_written_back_untouched() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        store
            .write(&note("Travail/semaine.md"), "# Semaine")
            .unwrap();
        let back = trash.restore_note(&note("Travail/lundi.md")).unwrap();
        assert_eq!(back, note("Travail/lundi.md"));
        assert!(store.read(&back).unwrap().content.starts_with("# Lundi\n"));
    }

    #[test]
    fn restoring_a_note_missing_from_the_trash_is_reported() {
        let store = workspace();
        assert_eq!(
            Trash::new(&store).restore_note(&note("Travail/absente.md")),
            Err(AppError::NoteNotFound(note("Travail/absente.md")))
        );
    }

    #[test]
    fn a_restored_folder_goes_back_whole() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_folder(&folder("Travail")).unwrap();
        trash.restore_folder(&folder("Travail")).unwrap();
        assert_eq!(
            store
                .read(&note("Travail/Réunions/mardi.md"))
                .unwrap()
                .content,
            "# Mardi"
        );
        assert!(trash.contents().unwrap().folders.is_empty());
    }

    #[test]
    fn a_folder_restored_onto_an_existing_one_is_merged_into_it() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_folder(&folder("Travail")).unwrap();
        store
            .write(&note("Travail/lundi.md"), "# Autre lundi")
            .unwrap();
        trash.restore_folder(&folder("Travail")).unwrap();
        assert_eq!(
            store.read(&note("Travail/lundi.md")).unwrap().content,
            "# Autre lundi"
        );
        assert_eq!(
            store
                .read(&note("Travail/lundi-2.md"))
                .unwrap()
                .content
                .lines()
                .next(),
            Some("# Lundi 2")
        );
        assert_eq!(
            store
                .read(&note("Travail/Réunions/mardi.md"))
                .unwrap()
                .content,
            "# Mardi"
        );
        let left = trash.contents().unwrap();
        assert!(left.folders.is_empty());
        assert!(left.notes.is_empty());
    }

    #[test]
    fn an_emptied_trashed_folder_whose_place_exists_leaves_the_trash() {
        let store = InMemoryNoteStore::default();
        store.create_folder(&folder("Vide")).unwrap();
        let trash = Trash::new(&store);
        trash.put_folder(&folder("Vide")).unwrap();
        store.create_folder(&folder("Vide")).unwrap();
        trash.restore_folder(&folder("Vide")).unwrap();
        assert!(trash.contents().unwrap().folders.is_empty());
    }

    #[test]
    fn restoring_the_trash_root_restores_everything() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        store.write(&note("racine.md"), "# Racine").unwrap();
        trash.put_note(&note("racine.md")).unwrap();
        trash.restore_folder(&Folder::root()).unwrap();
        assert!(store.read(&note("racine.md")).is_ok());
        assert!(store.read(&note("Travail/lundi.md")).is_ok());
        assert!(trash.contents().unwrap().notes.is_empty());
    }

    #[test]
    fn restoring_a_folder_missing_from_the_trash_is_reported() {
        let store = workspace();
        assert_eq!(
            Trash::new(&store).restore_folder(&folder("Absent")),
            Err(AppError::FolderNotFound(folder("Absent")))
        );
    }

    #[test]
    fn emptying_the_trash_deletes_what_it_holds_only() {
        let store = workspace();
        let trash = Trash::new(&store);
        trash.put_note(&note("Travail/lundi.md")).unwrap();
        trash.empty().unwrap();
        assert!(trash.contents().unwrap().notes.is_empty());
        assert!(store.read(&note("Travail/Réunions/mardi.md")).is_ok());
    }
}

#[cfg(test)]
#[path = "trash_crm_tests.rs"]
mod crm_tests;
