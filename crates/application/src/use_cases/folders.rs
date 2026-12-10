//! Ranger les notes dans des dossiers : les lister, en créer, les renommer, les déplacer.

use domain::crm::{is_in_fiche_folder, without_fiche_folders};
use domain::folder::sort_for_display;
use domain::in_out::without_in_out_folder;
use domain::inbox::without_inbox_folder;
use domain::{ContentType, Folder, FolderName};

use super::crm_fiches::ensure_fiche_folder_accepts;
use crate::use_cases::Trash;
use crate::{AppError, NoteIndex, NoteStore};

/// Les dossiers de l'espace de travail, dans l'ordre de l'arbre.
#[derive(Debug)]
pub struct ListFolders<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> ListFolders<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Tous les sous-dossiers, chacun suivi des siens, par ordre alphabétique.
    ///
    /// # Errors
    ///
    /// [`AppError::StorageUnavailable`] si l'espace de travail ne peut pas être lue.
    pub fn execute(&self) -> Result<Vec<Folder>, AppError> {
        Ok(sort_for_display(self.store.folders()?))
    }
}

/// Les dossiers à montrer dans la liste des dossiers : tous, sauf les dossiers des fiches d'un CRM
/// (fiche 0089). Ils restent sur le disque, et [`ListFolders`] les donne encore.
#[derive(Debug)]
pub struct ListShownFolders<'a> {
    store: &'a dyn NoteStore,
    index: &'a dyn NoteIndex,
}

impl<'a> ListShownFolders<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert et son index.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, index: &'a dyn NoteIndex) -> Self {
        Self { store, index }
    }

    /// Les dossiers à montrer, chacun suivi des siens, par ordre alphabétique.
    ///
    /// # Errors
    ///
    /// [`AppError::StorageUnavailable`] si l'espace de travail ou l'index ne peut pas être lu.
    pub fn execute(&self) -> Result<Vec<Folder>, AppError> {
        let folders = ListFolders::new(self.store).execute()?;
        let notes = self.index.all_notes()?;
        let shown = without_in_out_folder(without_fiche_folders(folders, &notes), &notes);
        Ok(without_inbox_folder(shown, &notes))
    }
}

/// Refuse d'agir sur le dossier des fiches d'un CRM (ou des événements d'un agenda 12), ou l'un de
/// ses sous-dossiers : il suit son CRM, qui l'emmène quand il change de nom, de place ou d'état
/// (fiche 0147). Une seule règle pour l'écran, les outils des IA et Claude.
fn ensure_not_a_fiche_folder(index: &dyn NoteIndex, folder: &Folder) -> Result<(), AppError> {
    if is_in_fiche_folder(folder, &index.all_notes()?) {
        return Err(AppError::FicheFolderProtected(folder.clone()));
    }
    Ok(())
}

/// Refuse qu'un dossier de contenu `from` arrive à `to` si l'une de ses notes ne peut pas se ranger
/// là : `to` (ou un de ses sous-dossiers) deviendrait le dossier des fiches d'un CRM (ou des
/// événements d'un agenda 12) avec une note qui n'en est pas une fiche (fiche 0158).
fn ensure_content_fits(
    store: &dyn NoteStore,
    index: &dyn NoteIndex,
    (from, to): (&Folder, &Folder),
) -> Result<(), AppError> {
    let mut seen: Vec<(Folder, ContentType)> = Vec::new();
    for note in index.all_notes()? {
        if !note.path().folder().is_within(from) {
            continue;
        }
        let arrival = (note.path().folder().moved(from, to), note.content_type());
        if !seen.contains(&arrival) {
            ensure_fiche_folder_accepts(store, &arrival.0, arrival.1)?;
            seen.push(arrival);
        }
    }
    Ok(())
}

/// Crée un dossier vide dans un autre.
#[derive(Debug)]
pub struct CreateFolder<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> CreateFolder<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Le dossier `name` créé dans `parent`, sous la graphie réelle de `parent`.
    ///
    /// # Errors
    ///
    /// [`AppError::OnlyFichesInTheirFolder`] si `parent` est le dossier des fiches d'un CRM (ou des
    /// événements d'un agenda 12) ou l'un de ses sous-dossiers, [`AppError::FolderNameTaken`] si un
    /// dossier de ce nom existe déjà, à la casse près (`journal` quand `Journal` existe, fiche 0172),
    /// [`AppError::FolderNotFound`] si `parent` n'existe pas,
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, parent: &Folder, name: FolderName) -> Result<Folder, AppError> {
        ensure_fiche_folder_accepts(self.store, parent, ContentType::Note)?;
        let existing = self.store.folders()?;
        let folder = parent.spelled_like(&existing).join(name);
        if folder.is_among(&existing) {
            return Err(AppError::FolderNameTaken(folder));
        }
        self.store.create_folder(&folder)?;
        Ok(folder)
    }
}

/// Crée un dossier et ceux qui lui manquent au-dessus : le dossier du journal, celui des reportings,
/// le dossier d'un contenu que crée un outil des IA. Chaque dossier neuf passe par [`CreateFolder`] :
/// la règle du dossier des fiches (fiche 0158) est la même quel que soit le geste, et un refus ne
/// laisse aucun dossier derrière lui (le premier dossier neuf est contrôlé avant d'être créé, ses
/// sous-dossiers naissent dans un dossier qui n'est pas celui des fiches).
#[derive(Debug)]
pub struct EnsureFolder<'a> {
    store: &'a dyn NoteStore,
}

impl<'a> EnsureFolder<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self { store }
    }

    /// Le dossier `folder` existe, avec chaque dossier qui manquait sur son chemin ; un dossier qui
    /// existe déjà est laissé tel quel, même sous une autre casse (`journal` pour `Journal`, fiche
    /// 0172). Rend le dossier sous sa graphie réelle : chaque niveau qui existait garde le nom qu'il
    /// a, les niveaux neufs celui qui a été demandé. C'est ce chemin qui sert ensuite à ranger une
    /// note.
    ///
    /// # Errors
    ///
    /// Celles de [`CreateFolder::execute`] : [`AppError::OnlyFichesInTheirFolder`] si le premier
    /// dossier à créer irait dans le dossier des fiches d'un CRM (ou des événements d'un agenda 12),
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, folder: &Folder) -> Result<Folder, AppError> {
        let existing = self.store.folders()?;
        let creating = CreateFolder::new(self.store);
        let mut parent = Folder::root();
        for name in folder.names() {
            let level = parent.join(name.clone());
            parent = if level.is_among(&existing) {
                level.spelled_like(&existing)
            } else {
                creating.execute(&parent, name.clone())?
            };
        }
        Ok(parent)
    }
}

/// Renomme un dossier ; il reste à sa place, avec tout ce qu'il contient.
#[derive(Debug)]
pub struct RenameFolder<'a> {
    store: &'a dyn NoteStore,
    index: &'a dyn NoteIndex,
}

impl<'a> RenameFolder<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert et son index.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, index: &'a dyn NoteIndex) -> Self {
        Self { store, index }
    }

    /// Le dossier sous son nouveau nom.
    ///
    /// # Errors
    ///
    /// [`AppError::RootIsFixed`] pour la racine, [`AppError::FicheFolderProtected`] pour le dossier
    /// des fiches d'un CRM, [`AppError::OnlyFichesInTheirFolder`] si le nouveau nom est celui d'un
    /// CRM (ou d'un agenda 12) voisin et que le dossier contient une note qui n'en serait pas une
    /// fiche, [`AppError::FolderNameTaken`] si un dossier voisin porte ce nom,
    /// [`AppError::FolderNotFound`] si le dossier n'existe pas,
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, folder: &Folder, name: FolderName) -> Result<Folder, AppError> {
        let parent = folder.parent().ok_or(AppError::RootIsFixed)?;
        ensure_not_a_fiche_folder(self.index, folder)?;
        let renamed = parent.spelled_like(&self.store.folders()?).join(name);
        if &renamed != folder {
            ensure_content_fits(self.store, self.index, (folder, &renamed))?;
            self.store.move_folder(folder, &renamed)?;
        }
        Ok(renamed)
    }
}

/// Déplace un dossier dans un autre, avec tout ce qu'il contient.
#[derive(Debug)]
pub struct MoveFolder<'a> {
    store: &'a dyn NoteStore,
    index: &'a dyn NoteIndex,
}

impl<'a> MoveFolder<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert et son index.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, index: &'a dyn NoteIndex) -> Self {
        Self { store, index }
    }

    /// Le dossier à sa nouvelle place, dans `into` ; inchangé s'il y est déjà.
    ///
    /// # Errors
    ///
    /// [`AppError::RootIsFixed`] pour la racine, [`AppError::FicheFolderProtected`] pour le dossier
    /// des fiches d'un CRM, [`AppError::OnlyFichesInTheirFolder`] si `into` est le dossier des
    /// fiches d'un CRM (ou l'un de ses sous-dossiers), ou si le dossier prend le nom d'un CRM
    /// voisin en emportant une note qui n'en serait pas une fiche,
    /// [`AppError::FolderInsideItself`] si `into`
    /// est le dossier ou l'un de ses sous-dossiers, [`AppError::FolderNameTaken`] si `into`
    /// contient déjà un dossier de ce nom, [`AppError::FolderNotFound`] si l'un des deux
    /// n'existe pas, [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, folder: &Folder, into: &Folder) -> Result<Folder, AppError> {
        let name = folder.name().ok_or(AppError::RootIsFixed)?;
        ensure_not_a_fiche_folder(self.index, folder)?;
        if into.is_within(folder) {
            return Err(AppError::FolderInsideItself(folder.clone()));
        }
        let into = into.spelled_like(&self.store.folders()?);
        let moved = into.join(name.clone());
        if &moved != folder {
            ensure_fiche_folder_accepts(self.store, &into, ContentType::Note)?;
            ensure_content_fits(self.store, self.index, (folder, &moved))?;
            self.store.move_folder(folder, &moved)?;
        }
        Ok(moved)
    }
}

/// Met un dossier, avec tout ce qu'il contient, à la corbeille.
#[derive(Debug)]
pub struct TrashFolder<'a> {
    store: &'a dyn NoteStore,
    index: &'a dyn NoteIndex,
}

impl<'a> TrashFolder<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert et son index.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, index: &'a dyn NoteIndex) -> Self {
        Self { store, index }
    }

    /// Le chemin du dossier dans la corbeille (`Nom 2`, `Nom 3`… s'il y en a déjà un).
    ///
    /// # Errors
    ///
    /// [`AppError::RootCannotBeTrashed`] pour la racine, [`AppError::FicheFolderProtected`] pour
    /// le dossier des fiches d'un CRM (il part avec son CRM), [`AppError::FolderNotFound`] si le
    /// dossier n'existe pas, [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(&self, folder: &Folder) -> Result<Folder, AppError> {
        if folder.parent().is_some() {
            ensure_not_a_fiche_folder(self.index, folder)?;
        }
        Trash::new(self.store).put_folder(folder)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{InMemoryNoteStore, indexed};
    use domain::NotePath;

    fn folder(path: &str) -> Folder {
        Folder::parse(path).unwrap()
    }

    fn name(text: &str) -> FolderName {
        FolderName::parse(text).unwrap()
    }

    fn paths(folders: &[Folder]) -> Vec<String> {
        folders.iter().map(Folder::to_path).collect()
    }

    fn store() -> InMemoryNoteStore {
        InMemoryNoteStore::with_notes(&[
            ("Travail/Réunions/lundi.md", "# Lundi"),
            ("perso/a.md", ""),
        ])
    }

    #[test]
    fn folders_are_listed_as_a_tree() {
        let store = store();
        assert_eq!(
            paths(&ListFolders::new(&store).execute().unwrap()),
            ["perso", "Travail", "Travail/Réunions"]
        );
    }

    #[test]
    fn the_folder_of_the_fiches_of_a_crm_is_listed_by_the_store_but_not_shown() {
        let store = InMemoryNoteStore::with_notes(&[
            ("toto/crm1.md", "---\ntype: crm\n---\n# CRM1\n"),
            (
                "toto/crm1/actions/a.md",
                "---\ntype: crm-action\n---\n# A\n",
            ),
            ("toto/autre/x.md", "# X"),
        ]);
        assert_eq!(
            paths(&ListFolders::new(&store).execute().unwrap()),
            ["toto", "toto/autre", "toto/crm1", "toto/crm1/actions"]
        );
        let shown = ListShownFolders::new(&store, &indexed(&store))
            .execute()
            .unwrap();
        assert_eq!(paths(&shown), ["toto", "toto/autre"]);
    }

    #[test]
    fn the_in_out_folder_is_hidden_while_it_holds_only_ins_and_outs() {
        let store = InMemoryNoteStore::with_notes(&[
            ("in-out/a.md", "---\ntype: in\n---\n# A\n"),
            ("x/b.md", "# B"),
        ]);
        let shown = ListShownFolders::new(&store, &indexed(&store))
            .execute()
            .unwrap();
        assert_eq!(paths(&shown), ["x"]);
    }

    #[test]
    fn the_inbox_folder_is_hidden_while_it_holds_only_items() {
        let store = InMemoryNoteStore::with_notes(&[
            (
                "inbox/a.md",
                "---\ntype: inbox\nsorte: texte\najout: 2026-12-10 18h30\n---\nA\n",
            ),
            ("x/b.md", "# B"),
        ]);
        let shown = ListShownFolders::new(&store, &indexed(&store))
            .execute()
            .unwrap();
        assert_eq!(paths(&shown), ["x"]);
    }

    #[test]
    fn a_folder_that_holds_an_ordinary_note_is_shown_even_when_it_is_named_like_a_crm() {
        let store = InMemoryNoteStore::with_notes(&[
            ("toto/crm1.md", "---\ntype: crm\n---\n# CRM1\n"),
            ("toto/crm1/ma-note.md", "# Ma note"),
        ]);
        let shown = ListShownFolders::new(&store, &indexed(&store))
            .execute()
            .unwrap();
        assert_eq!(paths(&shown), ["toto", "toto/crm1"]);
    }

    #[test]
    fn a_path_is_created_level_by_level_and_an_existing_folder_is_left_alone() {
        let store = store();
        let wanted = folder("Travail/Projets/2026");
        EnsureFolder::new(&store).execute(&wanted).unwrap();
        let folders = ListFolders::new(&store).execute().unwrap();
        assert!(folders.contains(&folder("Travail/Projets")));
        assert!(folders.contains(&wanted));
        EnsureFolder::new(&store).execute(&wanted).unwrap();
        assert_eq!(ListFolders::new(&store).execute().unwrap(), folders);
        EnsureFolder::new(&store).execute(&Folder::root()).unwrap();
    }

    #[test]
    fn a_path_into_the_folder_of_fiches_is_refused_before_any_folder_is_created() {
        let store = InMemoryNoteStore::with_notes(&[
            ("toto/crm1.md", "---\ntype: crm\n---\n# CRM1\n"),
            (
                "toto/crm1/actions/a.md",
                "---\ntype: crm-action\n---\n# A\n",
            ),
        ]);
        let before = ListFolders::new(&store).execute().unwrap();
        assert_eq!(
            EnsureFolder::new(&store).execute(&folder("toto/crm1/actions/x/y")),
            Err(AppError::OnlyFichesInTheirFolder(folder(
                "toto/crm1/actions"
            )))
        );
        assert_eq!(ListFolders::new(&store).execute().unwrap(), before);
    }

    #[test]
    fn a_folder_is_created_inside_another() {
        let store = store();
        let created = CreateFolder::new(&store)
            .execute(&folder("Travail"), name("Projets"))
            .unwrap();
        assert_eq!(created, folder("Travail/Projets"));
        assert!(store.folders().unwrap().contains(&created));
    }

    #[test]
    fn creating_a_taken_folder_is_refused() {
        let store = store();
        assert_eq!(
            CreateFolder::new(&store).execute(&Folder::root(), name("perso")),
            Err(AppError::FolderNameTaken(folder("perso")))
        );
    }

    #[test]
    fn a_renamed_folder_keeps_its_place_and_its_notes() {
        let store = store();
        let renamed = RenameFolder::new(&store, &indexed(&store))
            .execute(&folder("Travail/Réunions"), name("Comptes rendus"))
            .unwrap();
        assert_eq!(renamed, folder("Travail/Comptes rendus"));
        let note = NotePath::parse("Travail/Comptes rendus/lundi.md").unwrap();
        assert_eq!(store.read(&note).unwrap().content, "# Lundi");
    }

    #[test]
    fn renaming_a_folder_to_its_own_name_changes_nothing() {
        let store = store();
        let renamed = RenameFolder::new(&store, &indexed(&store))
            .execute(&folder("perso"), name("perso"))
            .unwrap();
        assert_eq!(renamed, folder("perso"));
    }

    #[test]
    fn the_root_cannot_be_renamed_nor_moved() {
        let store = store();
        assert_eq!(
            RenameFolder::new(&store, &indexed(&store)).execute(&Folder::root(), name("x")),
            Err(AppError::RootIsFixed)
        );
        assert_eq!(
            MoveFolder::new(&store, &indexed(&store)).execute(&Folder::root(), &folder("perso")),
            Err(AppError::RootIsFixed)
        );
    }

    #[test]
    fn a_moved_folder_takes_its_notes_along() {
        let store = store();
        let moved = MoveFolder::new(&store, &indexed(&store))
            .execute(&folder("Travail/Réunions"), &folder("perso"))
            .unwrap();
        assert_eq!(moved, folder("perso/Réunions"));
        let note = NotePath::parse("perso/Réunions/lundi.md").unwrap();
        assert_eq!(store.read(&note).unwrap().content, "# Lundi");
    }

    #[test]
    fn a_folder_moved_where_it_already_is_stays() {
        let store = store();
        let moved = MoveFolder::new(&store, &indexed(&store))
            .execute(&folder("Travail/Réunions"), &folder("Travail"))
            .unwrap();
        assert_eq!(moved, folder("Travail/Réunions"));
    }

    #[test]
    fn a_folder_cannot_go_inside_itself() {
        let store = store();
        for into in ["Travail", "Travail/Réunions"] {
            assert_eq!(
                MoveFolder::new(&store, &indexed(&store))
                    .execute(&folder("Travail"), &folder(into)),
                Err(AppError::FolderInsideItself(folder("Travail")))
            );
        }
    }

    #[test]
    fn moving_onto_a_taken_name_is_refused() {
        let store = InMemoryNoteStore::with_notes(&[("a/x/n.md", ""), ("x/m.md", "")]);
        assert_eq!(
            MoveFolder::new(&store, &indexed(&store)).execute(&folder("a/x"), &Folder::root()),
            Err(AppError::FolderNameTaken(folder("x")))
        );
    }

    fn crm_workspace() -> InMemoryNoteStore {
        InMemoryNoteStore::with_notes(&[
            ("toto/crm1.md", "---\ntype: crm\n---\n# CRM1\n"),
            (
                "toto/crm1/actions/a.md",
                "---\ntype: crm-action\n---\n# A\n",
            ),
            ("toto/autre/x.md", "# X"),
        ])
    }

    #[test]
    fn the_folder_of_the_fiches_of_a_crm_is_neither_renamed_nor_moved_nor_trashed() {
        let store = crm_workspace();
        let index = indexed(&store);
        for protected in ["toto/crm1", "toto/crm1/actions"] {
            let target = folder(protected);
            let refused = Err(AppError::FicheFolderProtected(target.clone()));
            assert_eq!(
                RenameFolder::new(&store, &index).execute(&target, name("autre-nom")),
                refused
            );
            assert_eq!(
                MoveFolder::new(&store, &index).execute(&target, &folder("toto/autre")),
                refused
            );
            assert_eq!(TrashFolder::new(&store, &index).execute(&target), refused);
        }
        assert!(
            store
                .folders()
                .unwrap()
                .contains(&folder("toto/crm1/actions"))
        );
        assert!(store.trash().unwrap().folders.is_empty());
    }

    #[test]
    fn an_ordinary_folder_still_gets_all_three_gestes() {
        let store = crm_workspace();
        let index = indexed(&store);
        let renamed = RenameFolder::new(&store, &index)
            .execute(&folder("toto/autre"), name("divers"))
            .unwrap();
        assert_eq!(renamed, folder("toto/divers"));
        let moved = MoveFolder::new(&store, &index)
            .execute(&renamed, &Folder::root())
            .unwrap();
        assert_eq!(moved, folder("divers"));
        let trashed = TrashFolder::new(&store, &index).execute(&moved).unwrap();
        assert_eq!(trashed, folder("divers"));
        assert_eq!(store.trash().unwrap().folders, [folder("divers")]);
    }

    #[test]
    fn the_root_is_still_refused_by_its_own_error_when_trashed() {
        let store = store();
        assert_eq!(
            TrashFolder::new(&store, &indexed(&store)).execute(&Folder::root()),
            Err(AppError::RootCannotBeTrashed)
        );
    }
}
