//! Lire, transformer puis réécrire une note sous sa garde (fiche 0150) : le seul chemin par lequel
//! un cas d'usage réécrit une note qu'il vient de lire.
//!
//! Sans cela, une autre modification de la même note (l'éditeur de l'utilisateur, un outil MCP
//! d'une IA) faite entre la lecture et la réécriture est écrasée en silence. Une [`NoteEdit`] tient
//! la garde de chaque note qu'elle ouvre jusqu'à sa fin ; elle n'écrit une note lue que par le
//! jeton [`OpenNote`] que l'ouverture rend : on ne peut pas réécrire une note sans l'avoir lue
//! sous garde. Le contrôle `scripts/controle-ecritures-de-notes.sh` refuse tout appel direct à
//! `NoteStore::write` ou `write_keeping_date` hors de ce module.
//!
//! Ordre des gardes : une opération qui garde plusieurs notes les prend toutes d'un coup
//! ([`NoteEdit::hold`], dans l'ordre de leurs clés), jamais l'une après l'autre dans un autre
//! ordre ; un CRM prend sa propre note en premier, puis ses fiches une à une (toute opération du
//! CRM suit cet ordre, aucune ne prend une fiche avant son CRM).
//!
//! C'est aussi la porte de toute écriture de note : `create` et les réécritures refusent qu'une note
//! qui n'est pas une fiche de son CRM (ou un événement de son agenda 12) arrive dans le dossier des
//! fiches (fiche 0158), pour l'écran, les outils MCP et Claude à la fois.

use std::cell::RefCell;
use std::marker::PhantomData;
use std::ops::Deref;

use domain::{ContentType, NotePath};

use crate::use_cases::ensure_fiche_folder_accepts;
use crate::{AppError, NoteGuard, NoteStore, StoreError, StoredNote, lock_key};

/// Une modification : les gardes qu'elle tient, jusqu'à sa fin.
#[derive(Debug)]
pub struct NoteEdit<'a> {
    store: &'a dyn NoteStore,
    guards: RefCell<Vec<NoteGuard<'a>>>,
}

/// Une note lue sous la garde d'une [`NoteEdit`] : la preuve qu'elle peut être réécrite sans
/// perdre une modification faite pendant ce temps.
#[derive(Debug)]
pub struct OpenNote<'e> {
    stored: StoredNote,
    edit: PhantomData<&'e ()>,
}

impl Deref for OpenNote<'_> {
    type Target = StoredNote;

    fn deref(&self) -> &StoredNote {
        &self.stored
    }
}

impl<'a> NoteEdit<'a> {
    /// Une modification sur l'espace de travail `store`, qui ne tient encore aucune note.
    #[must_use]
    pub fn new(store: &'a dyn NoteStore) -> Self {
        Self {
            store,
            guards: RefCell::new(Vec::new()),
        }
    }

    /// Garde ces notes jusqu'à la fin de la modification, dans l'ordre de leurs clés, sans les
    /// lire : celles qu'un déplacement ou une corbeille va toucher, le CRM d'une fiche.
    pub fn hold(&self, notes: &[&NotePath]) {
        let mut notes = notes.to_vec();
        notes.sort_by_key(|note| lock_key(note));
        notes.dedup_by_key(|note| lock_key(note));
        let mut guards = self.guards.borrow_mut();
        guards.extend(notes.into_iter().map(|note| self.store.lock_note(note)));
    }

    /// Garde la note, puis la lit : son texte est celui que la modification va réécrire.
    ///
    /// # Errors
    ///
    /// [`StoreError::NotFound`] si elle n'existe pas, [`StoreError::Unreadable`] si elle n'est pas
    /// du texte UTF-8, [`StoreError::Unavailable`] si le stockage ne répond pas.
    pub fn open(&self, note: &NotePath) -> Result<OpenNote<'_>, StoreError> {
        self.hold(&[note]);
        Ok(OpenNote {
            stored: self.store.read(note)?,
            edit: PhantomData,
        })
    }

    /// Réécrit la note lue par [`Self::open`] (sa date de modification avance).
    ///
    /// # Errors
    ///
    /// [`AppError::OnlyFichesInTheirFolder`] si la note est une fiche (ou un événement) qui
    /// deviendrait une autre sorte de contenu dans le dossier des fiches de son CRM ; celles de
    /// [`NoteStore::write`].
    pub fn overwrite(&self, note: &OpenNote<'_>, content: &str) -> Result<(), AppError> {
        self.ensure_type_stays(note, content)?;
        Ok(self.store.write(&note.path, content)?)
    }

    /// Réécrit la note lue par [`Self::open`] sans changer sa date de modification (épingler, ou
    /// relier une note qui change de nom).
    ///
    /// # Errors
    ///
    /// Celles de [`Self::overwrite`] et de [`NoteStore::write_keeping_date`].
    pub fn overwrite_keeping_date(
        &self,
        note: &OpenNote<'_>,
        content: &str,
    ) -> Result<(), AppError> {
        self.ensure_type_stays(note, content)?;
        Ok(self.store.write_keeping_date(&note.path, content)?)
    }

    /// Écrit une note qu'on n'a pas lue : une note neuve, la copie de conflit, ou le texte entier
    /// d'une note déjà gardée par la modification (l'enregistrement). La note est gardée le temps
    /// de l'écriture et jusqu'à la fin de la modification.
    ///
    /// # Errors
    ///
    /// [`AppError::OnlyFichesInTheirFolder`] si la note arrive dans le dossier des fiches d'un
    /// CRM (ou des événements d'un agenda 12) sans en être une fiche ; celles de
    /// [`NoteStore::write`].
    pub fn create(&self, note: &NotePath, content: &str) -> Result<(), AppError> {
        self.hold(&[note]);
        let kind = ContentType::of_file(note.name(), content);
        ensure_fiche_folder_accepts(self.store, note.folder(), kind)?;
        Ok(self.store.write(note, content)?)
    }

    /// Refuse qu'une note change de type dans le dossier des fiches d'un CRM : une fiche dont on
    /// ôterait le type deviendrait une note ordinaire et rendrait son dossier visible, donc
    /// déprotégé. Sans changement de type, rien à lire ni à contrôler.
    fn ensure_type_stays(&self, note: &OpenNote<'_>, content: &str) -> Result<(), AppError> {
        let before = ContentType::of_file(note.path.name(), &note.content);
        let after = ContentType::of_file(note.path.name(), content);
        if before == after {
            return Ok(());
        }
        ensure_fiche_folder_accepts(self.store, note.path.folder(), after)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::thread;
    use std::time::Duration;

    use super::*;
    use crate::testing::InMemoryNoteStore;

    fn path(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    #[test]
    fn an_opened_note_is_read_and_overwritten() {
        let store = InMemoryNoteStore::with_notes(&[("a.md", "# A")]);
        let edit = NoteEdit::new(&store);
        let open = edit.open(&path("a.md")).unwrap();
        assert_eq!((open.content.as_str(), &open.path), ("# A", &path("a.md")));
        edit.overwrite(&open, "# A\nsuite").unwrap();
        assert_eq!(store.read(&path("a.md")).unwrap().content, "# A\nsuite");
    }

    #[test]
    fn overwriting_while_keeping_the_date_leaves_the_date_alone() {
        let store = InMemoryNoteStore::with_notes(&[("a.md", "# A"), ("b.md", "# B")]);
        let before = store.read(&path("a.md")).unwrap().modified;
        let edit = NoteEdit::new(&store);
        let open = edit.open(&path("a.md")).unwrap();
        edit.overwrite_keeping_date(&open, "# A2").unwrap();
        let after = store.read(&path("a.md")).unwrap();
        assert_eq!((after.content.as_str(), after.modified), ("# A2", before));
    }

    #[test]
    fn a_missing_note_is_not_opened() {
        let store = InMemoryNoteStore::default();
        assert_eq!(
            NoteEdit::new(&store).open(&path("a.md")).unwrap_err(),
            StoreError::NotFound(path("a.md"))
        );
    }

    #[test]
    fn a_note_is_created_unread() {
        let store = InMemoryNoteStore::default();
        NoteEdit::new(&store)
            .create(&path("a.md"), "# Neuve")
            .unwrap();
        assert_eq!(store.read(&path("a.md")).unwrap().content, "# Neuve");
    }

    /// Une autre tâche essaie de garder `note` : rend si elle y est arrivée.
    fn another_task_locking(
        store: &Arc<InMemoryNoteStore>,
        note: &str,
    ) -> (thread::JoinHandle<()>, Arc<AtomicBool>) {
        let entered = Arc::new(AtomicBool::new(false));
        let task = {
            let (store, entered, note) = (Arc::clone(store), Arc::clone(&entered), path(note));
            thread::spawn(move || {
                let _guard = store.lock_note(&note);
                entered.store(true, Ordering::SeqCst);
            })
        };
        (task, entered)
    }

    #[test]
    fn an_opened_note_stays_held_until_the_edit_ends() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", "# A")]));
        let edit = NoteEdit::new(&*store);
        edit.open(&path("a.md")).unwrap();
        let (task, entered) = another_task_locking(&store, "a.md");
        thread::sleep(Duration::from_millis(150));
        assert!(
            !entered.load(Ordering::SeqCst),
            "gardée par la modification"
        );
        drop(edit);
        task.join().unwrap();
        assert!(entered.load(Ordering::SeqCst));
    }

    #[test]
    fn a_held_note_is_not_read_and_two_names_differing_by_case_are_one_note() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("Courses.md", "# C")]));
        let edit = NoteEdit::new(&*store);
        edit.hold(&[&path("courses.md")]);
        let (task, entered) = another_task_locking(&store, "Courses.md");
        thread::sleep(Duration::from_millis(150));
        assert!(!entered.load(Ordering::SeqCst), "même note, casse près");
        drop(edit);
        task.join().unwrap();
    }

    #[test]
    fn the_task_holding_a_note_opens_it_again_without_waiting() {
        let store = InMemoryNoteStore::with_notes(&[("a.md", "# A")]);
        let outer = NoteEdit::new(&store);
        let _kept = outer.open(&path("a.md")).unwrap();
        let inner = NoteEdit::new(&store);
        let open = inner.open(&path("a.md")).unwrap();
        inner.overwrite(&open, "# A2").unwrap();
        assert_eq!(store.read(&path("a.md")).unwrap().content, "# A2");
    }

    #[test]
    fn two_edits_holding_the_same_notes_in_opposite_order_never_wait_for_each_other() {
        let store = Arc::new(InMemoryNoteStore::with_notes(&[("a.md", ""), ("b.md", "")]));
        let tasks: Vec<_> = [("a.md", "b.md"), ("b.md", "a.md")]
            .into_iter()
            .map(|(first, second)| {
                let store = Arc::clone(&store);
                thread::spawn(move || {
                    for _ in 0..200 {
                        let edit = NoteEdit::new(&*store);
                        edit.hold(&[&path(first), &path(second), &path(first)]);
                    }
                })
            })
            .collect();
        for task in tasks {
            task.join().unwrap();
        }
    }
}
