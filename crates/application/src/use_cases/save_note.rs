//! Enregistrer une note ; son nom de fichier suit son titre, et rien n'est écrasé sans être gardé.

use domain::conflict::conflict_copy_name;
use domain::saving::{SavePlan, plan_save};
use domain::tag::tags;
use domain::{FileName, Fingerprint, NotePath};

use crate::{AppError, Clock, NoteEdit, NoteStore, OpenNote, StoreError};

/// Ce qu'a donné un enregistrement.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SaveOutcome {
    /// Le chemin de la note, dont le nom a peut-être changé avec le titre.
    pub path: NotePath,
    /// L'empreinte de ce qui vient d'être écrit : à renvoyer au prochain enregistrement.
    pub fingerprint: Fingerprint,
    /// La copie de conflit qui garde la version trouvée sur le disque, si elle avait
    /// changé hors de l'application depuis la dernière lecture.
    pub conflict_copy: Option<NotePath>,
    /// Les étiquettes écrites ne sont plus celles de la note sur le disque (ou d'une note
    /// absente) : la liste des étiquettes est à relire.
    pub tags_changed: bool,
    /// Le nom de fichier que le titre demandait, quand le renommage a échoué après l'écriture :
    /// le texte est enregistré, la note garde son ancien chemin (nom de fichier gardé).
    pub renaming_failed: Option<FileName>,
}

/// Enregistre une note ; si son titre a changé, le fichier (et ses pièces jointes) est renommé.
///
/// Si le renommage échoue après l'écriture, l'enregistrement réussit quand même : le texte est
/// écrit, la note garde son ancien chemin (valide, ses pièces jointes aussi) et le résultat le dit
/// (`renaming_failed`) ; rien n'est perdu et le titre et le nom divergent jusqu'au prochain
/// enregistrement qui réussit à renommer.
///
/// Si le fichier a changé hors de l'application depuis que l'interface l'a lu (son empreinte
/// n'est plus celle que l'interface connaît), cette version est d'abord gardée dans une copie
/// de conflit, à côté : le texte de l'utilisateur est enregistré, et rien n'est perdu.
/// Une note supprimée hors de l'application est recréée.
#[derive(Debug)]
pub struct SaveNote<'a> {
    store: &'a dyn NoteStore,
    clock: &'a dyn Clock,
}

impl<'a> SaveNote<'a> {
    /// Le cas d'usage, branché sur l'espace de travail ouvert et l'horloge.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore, clock: &'a dyn Clock) -> Self {
        Self { store, clock }
    }

    /// Enregistre `content` dans la note `current`, que l'interface a lue ou écrite avec
    /// l'empreinte `known` ; la note reste dans son dossier.
    ///
    /// # Errors
    ///
    /// [`AppError::NoteNotFound`] si la note disparaît entre l'écriture et le renommage,
    /// [`AppError::NoteUnreadable`] si le fichier n'est plus du texte UTF-8,
    /// [`AppError::StorageUnavailable`] si le stockage ne répond pas.
    pub fn execute(
        &self,
        current: &NotePath,
        content: &str,
        known: &Fingerprint,
    ) -> Result<SaveOutcome, AppError> {
        self.save(current, content, known)
            .map(|(outcome, _)| outcome)
    }

    /// Comme [`Self::execute`], mais un renommage raté est une erreur : pour qui n'enregistre que
    /// pour renommer (le menu « Renommer… »), où garder l'ancien nom serait un échec.
    ///
    /// # Errors
    ///
    /// Celles de [`Self::execute`], et celle du stockage si le renommage échoue
    /// ([`AppError::NameTaken`] si le nouveau nom est pris entre-temps).
    pub fn execute_renaming(
        &self,
        current: &NotePath,
        content: &str,
        known: &Fingerprint,
    ) -> Result<SaveOutcome, AppError> {
        match self.save(current, content, known)? {
            (outcome, None) => Ok(outcome),
            (_, Some(error)) => Err(error.into()),
        }
    }

    /// L'enregistrement, avec l'erreur du renommage s'il a échoué.
    fn save(
        &self,
        current: &NotePath,
        content: &str,
        known: &Fingerprint,
    ) -> Result<(SaveOutcome, Option<StoreError>), AppError> {
        let (on_disk, conflict_copy, plan) = {
            // Lire, comparer et écrire se font sans qu'une autre écriture de la note s'intercale
            // (écran et outil MCP en même temps) : l'une des deux garde l'autre en copie de conflit.
            let edit = NoteEdit::new(self.store);
            let on_disk = self.on_disk(&edit, current)?;
            let text = on_disk.as_ref().map(|note| note.content.as_str());
            let conflict_copy = self.keep_changed_version(&edit, current, text, content, known)?;
            let existing = self.store.names(current.folder())?;
            let plan = plan_save(current.name(), content, &existing)?;
            match &on_disk {
                Some(note) => edit.overwrite(note, plan.content())?,
                None => edit.create(current, plan.content())?,
            }
            let on_disk = on_disk.map(|note| note.content.clone());
            (on_disk, conflict_copy, plan)
        };
        let tags_changed = tags(on_disk.as_deref().unwrap_or_default()) != tags(content);
        let failure = self.rename_to_title(current, &plan, content)?;
        let (path, fingerprint, renaming_failed) = if failure.is_some() {
            (
                current.clone(),
                Fingerprint::of(content),
                Some(plan.file_name().clone()),
            )
        } else {
            (
                current.renamed(plan.file_name().clone()),
                Fingerprint::of(plan.content()),
                None,
            )
        };
        let outcome = SaveOutcome {
            path,
            fingerprint,
            conflict_copy,
            tags_changed,
            renaming_failed,
        };
        Ok((outcome, failure))
    }

    /// Renomme le fichier d'après le titre s'il le faut. Une note qui n'existe plus est une
    /// erreur ; tout autre échec rend son erreur, après avoir remis dans le texte les liens vers
    /// les pièces jointes de l'ancien nom (qui n'ont pas bougé). Si cette remise échoue aussi,
    /// l'erreur du renommage est rendue comme avant.
    fn rename_to_title(
        &self,
        current: &NotePath,
        plan: &SavePlan,
        content: &str,
    ) -> Result<Option<StoreError>, AppError> {
        if plan.file_name() == current.name() {
            return Ok(None);
        }
        match self.store.rename(current, plan.file_name()) {
            Ok(()) => Ok(None),
            Err(error @ StoreError::NotFound(_)) => Err(error.into()),
            Err(error) => {
                if plan.content() != content && !self.relink_back(current, plan, content) {
                    return Err(error.into());
                }
                Ok(Some(error))
            }
        }
    }

    /// Réécrit `content` (liens de l'ancien nom) à la place du texte que l'enregistrement vient
    /// d'écrire, si personne ne l'a changé depuis ; rend vrai si le texte est celui-là.
    fn relink_back(&self, current: &NotePath, plan: &SavePlan, content: &str) -> bool {
        let edit = NoteEdit::new(self.store);
        match edit.open(current) {
            Ok(note) if note.content == plan.content() => edit.overwrite(&note, content).is_ok(),
            Ok(_) | Err(_) => false,
        }
    }

    /// La note sur le disque, gardée par `edit`, ou rien si elle n'existe plus (elle reste gardée).
    fn on_disk<'e>(
        &self,
        edit: &'e NoteEdit<'a>,
        current: &NotePath,
    ) -> Result<Option<OpenNote<'e>>, AppError> {
        match edit.open(current) {
            Ok(note) => Ok(Some(note)),
            Err(StoreError::NotFound(_)) => Ok(None),
            Err(error) => Err(error.into()),
        }
    }

    /// Garde la version du disque dans une copie de conflit si elle a changé ailleurs
    /// et diffère de ce qu'on va écrire.
    fn keep_changed_version(
        &self,
        edit: &NoteEdit<'_>,
        current: &NotePath,
        on_disk: Option<&str>,
        content: &str,
        known: &Fingerprint,
    ) -> Result<Option<NotePath>, AppError> {
        let Some(on_disk) = on_disk else {
            return Ok(None);
        };
        if Fingerprint::of(on_disk) == *known || on_disk == content {
            return Ok(None);
        }
        let existing = self.store.names(current.folder())?;
        let copy = current.renamed(conflict_copy_name(
            current.name(),
            &self.clock.now(),
            &existing,
        )?);
        edit.create(&copy, on_disk)?;
        Ok(Some(copy))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{FixedClock, InMemoryNoteStore};

    fn name(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn name_of(text: &str) -> domain::FileName {
        domain::FileName::parse(text).unwrap()
    }

    /// Enregistre `content` dans `path`, comme l'interface quand elle a lu la note telle qu'elle est.
    fn save(store: &InMemoryNoteStore, path: &str, content: &str) -> NotePath {
        let known = Fingerprint::of(&store.read(&name(path)).unwrap().content);
        save_knowing(store, path, content, &known).path
    }

    fn save_knowing(
        store: &InMemoryNoteStore,
        path: &str,
        content: &str,
        known: &Fingerprint,
    ) -> SaveOutcome {
        SaveNote::new(store, &FixedClock::default())
            .execute(&name(path), content, known)
            .unwrap()
    }

    #[test]
    fn content_is_saved_under_the_same_name_when_title_matches() {
        let store = InMemoryNoteStore::with_notes(&[("courses.md", "# Courses")]);
        let saved = save(&store, "courses.md", "# Courses\n- pain");
        assert_eq!(saved, name("courses.md"));
        assert_eq!(store.read(&saved).unwrap().content, "# Courses\n- pain");
    }

    #[test]
    fn changing_the_title_renames_the_file_in_kebab_case() {
        let store = InMemoryNoteStore::with_notes(&[("ancien-nom.md", "# Ancien")]);
        let saved = save(&store, "ancien-nom.md", "# Mon idée");
        assert_eq!(saved, name("mon-idee.md"));
        assert_eq!(
            store.names(&domain::Folder::root()).unwrap(),
            [domain::FileName::parse("mon-idee.md").unwrap()]
        );
        assert_eq!(store.read(&saved).unwrap().content, "# Mon idée");
    }

    #[test]
    fn taken_name_gets_a_numbered_suffix() {
        let store = InMemoryNoteStore::with_notes(&[("idee.md", "# Idée"), ("brouillon.md", "")]);
        let saved = save(&store, "brouillon.md", "# Idée");
        assert_eq!(saved, name("idee-2.md"));
        assert_eq!(store.read(&name("idee.md")).unwrap().content, "# Idée");
    }

    #[test]
    fn a_title_typed_in_lower_case_never_overwrites_an_imported_name_with_capitals() {
        let store = InMemoryNoteStore::with_notes(&[
            ("Courses.md", "# Courses\nimportée"),
            ("x.md", "# X"),
        ]);
        let saved = save(&store, "x.md", "# courses\ntapée");
        assert_eq!(saved, name("courses-2.md"));
        assert_eq!(
            store.read(&name("Courses.md")).unwrap().content,
            "# Courses\nimportée"
        );
        assert_eq!(store.read(&saved).unwrap().content, "# courses\ntapée");
    }

    #[test]
    fn a_note_with_capitals_in_its_name_may_lower_them_by_being_saved() {
        let store = InMemoryNoteStore::with_notes(&[("Courses.md", "# Courses")]);
        let saved = save(&store, "Courses.md", "# Courses\n- pain");
        assert_eq!(saved, name("courses.md"));
        assert_eq!(
            store.names(&domain::Folder::root()).unwrap(),
            [domain::FileName::parse("courses.md").unwrap()]
        );
    }

    #[test]
    fn note_already_holding_its_numbered_name_keeps_it() {
        let store =
            InMemoryNoteStore::with_notes(&[("idee.md", "# Idée"), ("idee-2.md", "# Idée")]);
        let saved = save(&store, "idee-2.md", "# Idée\nsuite");
        assert_eq!(saved, name("idee-2.md"));
    }

    #[test]
    fn attachment_links_follow_the_renamed_note() {
        let store = InMemoryNoteStore::with_notes(&[("voyage.md", "# Voyage")]);
        let content = "# Lisbonne\n![vue](voyage.assets/vue.png)";
        let saved = save(&store, "voyage.md", content);
        assert_eq!(saved, name("lisbonne.md"));
        assert_eq!(
            store.read(&saved).unwrap().content,
            "# Lisbonne\n![vue](lisbonne.assets/vue.png)"
        );
    }

    #[test]
    fn removing_the_title_keeps_the_file_name() {
        let store = InMemoryNoteStore::with_notes(&[("courses.md", "# Courses")]);
        let saved = save(&store, "courses.md", "plus de titre");
        assert_eq!(saved, name("courses.md"));
    }

    #[test]
    fn the_fingerprint_of_what_was_written_is_given_back() {
        let store = InMemoryNoteStore::with_notes(&[("voyage.md", "# Voyage")]);
        let known = Fingerprint::of("# Voyage");
        let outcome = save_knowing(
            &store,
            "voyage.md",
            "# Lisbonne\n![](voyage.assets/a.png)",
            &known,
        );
        let written = store.read(&outcome.path).unwrap().content;
        assert_eq!(outcome.fingerprint, Fingerprint::of(&written));
        assert_eq!(outcome.conflict_copy, None);
    }

    #[test]
    fn the_outcome_says_whether_the_tags_changed() {
        let store = InMemoryNoteStore::with_notes(&[("a.md", "---\ntags: [x]\n---\n# A")]);
        let known = Fingerprint::of("---\ntags: [x]\n---\n# A");
        let same = save_knowing(&store, "a.md", "---\ntags: [x]\n---\n# A\ntexte", &known);
        assert!(!same.tags_changed);
        let changed = save_knowing(
            &store,
            "a.md",
            "---\ntags: [y]\n---\n# A",
            &same.fingerprint,
        );
        assert!(changed.tags_changed);
    }

    #[test]
    fn a_recreated_note_has_changed_tags_only_if_it_has_some() {
        let store = InMemoryNoteStore::with_notes(&[]);
        let known = Fingerprint::of("");
        assert!(!save_knowing(&store, "a.md", "# A", &known).tags_changed);
        let store = InMemoryNoteStore::with_notes(&[]);
        assert!(save_knowing(&store, "a.md", "---\ntags: [x]\n---\n# A", &known).tags_changed);
    }

    #[test]
    fn a_version_changed_elsewhere_is_kept_in_a_conflict_copy() {
        let store = InMemoryNoteStore::with_notes(&[("courses.md", "# Courses\n- lait")]);
        let known = Fingerprint::of("# Courses");
        let outcome = save_knowing(&store, "courses.md", "# Courses\n- pain", &known);
        let copy = name("courses (conflit 2026-11-16 18h30).md");
        assert_eq!(outcome.conflict_copy, Some(copy.clone()));
        assert_eq!(store.read(&copy).unwrap().content, "# Courses\n- lait");
        assert_eq!(
            store.read(&name("courses.md")).unwrap().content,
            "# Courses\n- pain"
        );
    }

    #[test]
    fn the_conflict_copy_stays_in_the_note_folder() {
        let store = InMemoryNoteStore::with_notes(&[]);
        store
            .create_folder(&domain::Folder::parse("Travail").unwrap())
            .unwrap();
        store
            .write(&name("Travail/lundi.md"), "# Lundi\nailleurs")
            .unwrap();
        let outcome = save_knowing(
            &store,
            "Travail/lundi.md",
            "# Lundi\nici",
            &Fingerprint::of("# Lundi"),
        );
        assert_eq!(
            outcome.conflict_copy,
            Some(name("Travail/lundi (conflit 2026-11-16 18h30).md"))
        );
    }

    #[test]
    fn no_copy_when_the_disk_already_holds_the_same_text() {
        let store = InMemoryNoteStore::with_notes(&[("courses.md", "# Courses\n- pain")]);
        let outcome = save_knowing(
            &store,
            "courses.md",
            "# Courses\n- pain",
            &Fingerprint::of("# Courses"),
        );
        assert_eq!(outcome.conflict_copy, None);
        assert_eq!(store.names(&domain::Folder::root()).unwrap().len(), 1);
    }

    #[test]
    fn a_note_deleted_elsewhere_is_created_again() {
        let store = InMemoryNoteStore::with_notes(&[]);
        let outcome = save_knowing(
            &store,
            "courses.md",
            "# Courses",
            &Fingerprint::of("# Courses"),
        );
        assert_eq!(outcome.conflict_copy, None);
        assert_eq!(
            store.read(&name("courses.md")).unwrap().content,
            "# Courses"
        );
    }

    /// Un espace de travail où la note `from` ne peut pas être renommée.
    fn store_refusing_to_rename(notes: &[(&str, &str)], from: &str) -> InMemoryNoteStore {
        let store = InMemoryNoteStore::with_notes(notes);
        store.fail_moves_of(&name(from), StoreError::Unavailable("disque occupé".into()));
        store
    }

    #[test]
    fn a_rename_that_fails_after_the_write_keeps_the_old_path_and_the_text() {
        let store = store_refusing_to_rename(&[("ancien-nom.md", "# Ancien")], "ancien-nom.md");
        let outcome = save_knowing(
            &store,
            "ancien-nom.md",
            "# Nouveau\ntexte",
            &Fingerprint::of("# Ancien"),
        );
        assert_eq!(outcome.path, name("ancien-nom.md"));
        assert_eq!(outcome.renaming_failed, Some(name_of("nouveau.md")));
        assert_eq!(
            store.read(&name("ancien-nom.md")).unwrap().content,
            "# Nouveau\ntexte"
        );
        assert_eq!(outcome.fingerprint, Fingerprint::of("# Nouveau\ntexte"));
        assert_eq!(store.names(&domain::Folder::root()).unwrap().len(), 1);
    }

    #[test]
    fn a_rename_that_works_reports_no_failure() {
        let store = InMemoryNoteStore::with_notes(&[("ancien-nom.md", "# Ancien")]);
        let outcome = save_knowing(
            &store,
            "ancien-nom.md",
            "# Nouveau",
            &Fingerprint::of("# Ancien"),
        );
        assert_eq!(outcome.renaming_failed, None);
        let unchanged = save_knowing(
            &store,
            "nouveau.md",
            "# Nouveau\nsuite",
            &outcome.fingerprint,
        );
        assert_eq!(unchanged.renaming_failed, None);
    }

    #[test]
    fn a_name_taken_in_the_meantime_is_a_failed_rename_too() {
        let store = InMemoryNoteStore::with_notes(&[("ancien-nom.md", "# Ancien")]);
        store.fail_moves_of(
            &name("ancien-nom.md"),
            StoreError::AlreadyExists(name("nouveau.md")),
        );
        let outcome = save_knowing(
            &store,
            "ancien-nom.md",
            "# Nouveau",
            &Fingerprint::of("# Ancien"),
        );
        assert_eq!(outcome.path, name("ancien-nom.md"));
        assert_eq!(outcome.renaming_failed, Some(name_of("nouveau.md")));
    }

    #[test]
    fn attachment_links_stay_on_the_old_name_when_the_rename_fails() {
        let store = store_refusing_to_rename(&[("voyage.md", "# Voyage")], "voyage.md");
        let content = "# Lisbonne\n![vue](voyage.assets/vue.png)";
        let outcome = save_knowing(&store, "voyage.md", content, &Fingerprint::of("# Voyage"));
        assert_eq!(outcome.path, name("voyage.md"));
        assert_eq!(store.read(&outcome.path).unwrap().content, content);
        assert_eq!(outcome.fingerprint, Fingerprint::of(content));
    }

    #[test]
    fn a_text_written_by_someone_else_is_never_overwritten_by_the_links_put_back() {
        let store = store_refusing_to_rename(&[("voyage.md", "# Voyage")], "voyage.md");
        store.edit_when_move_fails(&name("voyage.md"), "# Voyage\nécrit ailleurs");
        let content = "# Lisbonne\n![vue](voyage.assets/vue.png)";
        let result = SaveNote::new(&store, &FixedClock::default()).execute(
            &name("voyage.md"),
            content,
            &Fingerprint::of("# Voyage"),
        );
        assert!(matches!(result, Err(AppError::StorageUnavailable(_))));
        assert_eq!(
            store.read(&name("voyage.md")).unwrap().content,
            "# Voyage\nécrit ailleurs"
        );
    }

    #[test]
    fn a_note_that_vanished_before_the_rename_is_still_an_error() {
        let store = InMemoryNoteStore::with_notes(&[("ancien-nom.md", "# Ancien")]);
        store.fail_moves_of(
            &name("ancien-nom.md"),
            StoreError::NotFound(name("ancien-nom.md")),
        );
        let result = SaveNote::new(&store, &FixedClock::default()).execute(
            &name("ancien-nom.md"),
            "# Nouveau",
            &Fingerprint::of("# Ancien"),
        );
        assert!(matches!(result, Err(AppError::NoteNotFound(_))));
    }

    #[test]
    fn a_saved_note_whose_title_still_matches_has_no_rename_to_fail() {
        let store = store_refusing_to_rename(&[("courses.md", "# Courses")], "courses.md");
        let outcome = save_knowing(
            &store,
            "courses.md",
            "# Courses\n- pain",
            &Fingerprint::of("# Courses"),
        );
        assert_eq!(outcome.renaming_failed, None);
        assert_eq!(outcome.path, name("courses.md"));
    }
}
