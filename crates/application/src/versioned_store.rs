//! L'espace de travail dont l'historique suit les notes : chaque déplacement, renommage, mise
//! à la corbeille et restauration fait par l'application emporte l'historique de la note (ou
//! des notes du dossier) avec elle.
//!
//! Le fichier est la seule vérité, comme pour l'index : si l'historique ne peut pas suivre un
//! changement déjà fait, le changement réussit quand même et le journal technique le dit
//! (`follow-history`, `versions-left-behind`). Les versions restées derrière une note sont
//! rattachées de nouveau au prochain déplacement de la même note.

use std::collections::HashMap;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use domain::{AttachmentName, FileName, Folder, HasErrorText, NotePath};

use crate::{
    AppError, AttachmentLocation, History, HistoryPlace, IndexedNote, NoteGuard, NoteStamp,
    NoteStore, StoreError, StoredNote, TrashContents,
};

use HistoryPlace::{Trash, Workspace};

/// Une note désignée avec la place de son historique.
type Placed = (HistoryPlace, NotePath);

/// Pour une note, les places où des versions sont restées quand elle a changé de chemin.
type LeftBehind = HashMap<Placed, Vec<Placed>>;

/// L'espace de travail `store`, dont `history` suit les notes.
#[derive(Debug, Clone)]
pub struct VersionedStore {
    store: Arc<dyn NoteStore>,
    history: Arc<dyn History>,
    left_behind: Arc<Mutex<LeftBehind>>,
}

impl VersionedStore {
    /// L'espace de travail `store`, dont l'historique `history` suit les notes.
    #[must_use]
    pub fn new(store: Arc<dyn NoteStore>, history: Arc<dyn History>) -> Self {
        Self {
            store,
            history,
            left_behind: Arc::default(),
        }
    }

    fn left_behind(&self) -> MutexGuard<'_, LeftBehind> {
        self.left_behind
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
    }

    /// L'historique de la note `from` (et celui qu'elle avait laissé derrière elle) suit la note
    /// arrivée à `to` ; ce qui ne suit pas reste noté pour le prochain déplacement.
    fn follow_note(
        &self,
        (from_place, from): (HistoryPlace, &NotePath),
        to: (HistoryPlace, &NotePath),
    ) {
        let mut places = vec![(from_place, from.clone())];
        places.extend(
            self.left_behind()
                .remove(&(from_place, from.clone()))
                .unwrap_or_default(),
        );
        let mut failure = None;
        let still: Vec<Placed> = places
            .into_iter()
            .filter(|(place, note)| {
                let moved = self.history.move_note_versions((*place, note), to);
                moved.map_err(|error| failure = Some(error)).is_err()
            })
            .collect();
        if let Some(error) = failure {
            warn_left_behind(error);
            self.left_behind().insert((to.0, to.1.clone()), still);
        }
    }

    /// L'historique des notes du dossier `from` suit le dossier arrivé à `to` ; les versions
    /// laissées derrière une de ses notes restent rattachées à la note, à son nouveau chemin.
    fn follow_folder(&self, from: (HistoryPlace, &Folder), to: (HistoryPlace, &Folder)) {
        if let Err(error) = self.history.move_folder_versions(from, to) {
            warn_left_behind(error);
        }
        let mut left_behind = self.left_behind();
        let inside: Vec<Placed> = left_behind
            .keys()
            .filter(|(place, note)| *place == from.0 && note.folder().is_within(from.1))
            .cloned()
            .collect();
        for key in inside {
            if let Some(places) = left_behind.remove(&key) {
                let note = &key.1;
                let moved = NotePath::new(note.folder().moved(from.1, to.1), note.name().clone());
                left_behind.insert((to.0, moved), places);
            }
        }
    }
}

/// Le journal technique dit qu'un historique n'a pas suivi sa note : le changement de fichier,
/// déjà fait, n'est pas annulé.
fn warn_left_behind(error: StoreError) {
    tracing::warn!(
        operation = "follow-history",
        result = "versions-left-behind",
        code = AppError::from(error).error_text().key(),
        "l'historique n'a pas pu suivre une note déplacée : ses versions sont restées à l'ancien chemin"
    );
}

impl NoteStore for VersionedStore {
    fn list(&self, folder: &Folder) -> Result<Vec<StoredNote>, StoreError> {
        self.store.list(folder)
    }

    fn stamps(&self, folder: &Folder) -> Result<Vec<NoteStamp>, StoreError> {
        self.store.stamps(folder)
    }

    fn read_indexed(&self, note: &NotePath) -> Result<IndexedNote, StoreError> {
        self.store.read_indexed(note)
    }

    fn read(&self, note: &NotePath) -> Result<StoredNote, StoreError> {
        self.store.read(note)
    }

    fn lock_note(&self, note: &NotePath) -> NoteGuard<'_> {
        self.store.lock_note(note)
    }

    fn write(&self, note: &NotePath, content: &str) -> Result<(), StoreError> {
        self.store.write(note, content)
    }

    fn write_keeping_date(&self, note: &NotePath, content: &str) -> Result<(), StoreError> {
        self.store.write_keeping_date(note, content)
    }

    fn move_note(&self, from: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        self.store.move_note(from, to)?;
        self.follow_note((Workspace, from), (Workspace, to));
        Ok(())
    }

    fn names(&self, folder: &Folder) -> Result<Vec<FileName>, StoreError> {
        self.store.names(folder)
    }

    fn folders(&self) -> Result<Vec<Folder>, StoreError> {
        self.store.folders()
    }

    fn create_folder(&self, folder: &Folder) -> Result<(), StoreError> {
        self.store.create_folder(folder)
    }

    fn move_folder(&self, from: &Folder, to: &Folder) -> Result<(), StoreError> {
        self.store.move_folder(from, to)?;
        self.follow_folder((Workspace, from), (Workspace, to));
        Ok(())
    }

    fn trash(&self) -> Result<TrashContents, StoreError> {
        self.store.trash()
    }

    fn trash_note(&self, note: &NotePath, at: &NotePath) -> Result<(), StoreError> {
        self.store.trash_note(note, at)?;
        self.follow_note((Workspace, note), (Trash, at));
        Ok(())
    }

    fn trash_folder(&self, folder: &Folder, at: &Folder) -> Result<(), StoreError> {
        self.store.trash_folder(folder, at)?;
        self.follow_folder((Workspace, folder), (Trash, at));
        Ok(())
    }

    fn restore_note(&self, at: &NotePath, to: &NotePath) -> Result<(), StoreError> {
        self.store.restore_note(at, to)?;
        self.follow_note((Trash, at), (Workspace, to));
        Ok(())
    }

    fn restore_folder(&self, at: &Folder, to: &Folder) -> Result<(), StoreError> {
        self.store.restore_folder(at, to)?;
        self.follow_folder((Trash, at), (Workspace, to));
        Ok(())
    }

    fn empty_trash(&self) -> Result<(), StoreError> {
        self.store.empty_trash()?;
        self.history.empty_trash()
    }

    fn attachment_names(&self, note: &NotePath) -> Result<Vec<AttachmentName>, StoreError> {
        self.store.attachment_names(note)
    }

    fn read_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<Vec<u8>, StoreError> {
        self.store.read_attachment(note, name)
    }

    fn read_file(&self, folder: &Folder, name: &AttachmentName) -> Result<Vec<u8>, StoreError> {
        self.store.read_file(folder, name)
    }

    fn write_attachment(
        &self,
        note: &NotePath,
        name: &AttachmentName,
        bytes: &[u8],
    ) -> Result<(), StoreError> {
        self.store.write_attachment(note, name, bytes)
    }

    fn attachment_location(
        &self,
        note: &NotePath,
        name: &AttachmentName,
    ) -> Result<AttachmentLocation, StoreError> {
        self.store.attachment_location(note, name)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::MemoryHistory;
    use crate::testing::InMemoryNoteStore;
    use crate::testing::attachment_contract::attachment_contract;
    use crate::testing::contract::note_store_contract;
    use domain::history::Version;

    fn path(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    fn folder(text: &str) -> Folder {
        Folder::parse(text).unwrap()
    }

    fn version() -> Version {
        Version::parse("2026-11-18 10h00").unwrap()
    }

    fn empty() -> VersionedStore {
        VersionedStore::new(
            Arc::new(InMemoryNoteStore::default()),
            Arc::new(MemoryHistory::default()),
        )
    }

    /// Un espace de travail dont chaque note a une version, qui porte son chemin.
    fn versioned(notes: &[&str]) -> (VersionedStore, Arc<MemoryHistory>) {
        let contents: Vec<(&str, &str)> = notes.iter().map(|n| (*n, "# Note")).collect();
        let history = Arc::new(MemoryHistory::default());
        for note in notes {
            history
                .write_version(&path(note), &version(), note)
                .unwrap();
        }
        let store = Arc::new(InMemoryNoteStore::with_notes(&contents));
        (VersionedStore::new(store, history.clone()), history)
    }

    /// Le texte de la version de la note `note`, si elle en a une.
    fn kept(history: &MemoryHistory, note: &str) -> Option<String> {
        history.read_version(&path(note), &version()).ok()
    }

    #[test]
    fn the_versioned_store_honours_the_store_contract() {
        note_store_contract(empty);
    }

    #[test]
    fn the_versioned_store_honours_the_attachment_contract() {
        attachment_contract(empty);
    }

    #[test]
    fn the_history_follows_a_moved_or_renamed_note() {
        let (store, history) = versioned(&["Travail/a.md"]);
        store.create_folder(&folder("Perso")).unwrap();
        store
            .move_note(&path("Travail/a.md"), &path("Perso/a.md"))
            .unwrap();
        store
            .rename(&path("Perso/a.md"), &FileName::parse("b.md").unwrap())
            .unwrap();
        assert_eq!(
            kept(&history, "Perso/b.md").as_deref(),
            Some("Travail/a.md")
        );
        assert_eq!(kept(&history, "Travail/a.md"), None);
    }

    #[test]
    fn the_history_follows_a_moved_folder() {
        let (store, history) = versioned(&["Travail/Projets/a.md"]);
        store
            .move_folder(&folder("Travail"), &folder("Boulot"))
            .unwrap();
        assert!(kept(&history, "Boulot/Projets/a.md").is_some());
    }

    #[test]
    fn the_history_goes_to_the_trash_with_its_note_and_comes_back() {
        let (store, history) = versioned(&["a.md"]);
        store.trash_note(&path("a.md"), &path("a.md")).unwrap();
        assert_eq!(kept(&history, "a.md"), None);
        store.restore_note(&path("a.md"), &path("a-2.md")).unwrap();
        assert_eq!(kept(&history, "a-2.md").as_deref(), Some("a.md"));
    }

    #[test]
    fn the_history_goes_to_the_trash_with_its_folder_and_comes_back() {
        let (store, history) = versioned(&["Travail/a.md"]);
        store
            .trash_folder(&folder("Travail"), &folder("Travail"))
            .unwrap();
        assert_eq!(kept(&history, "Travail/a.md"), None);
        store
            .restore_folder(&folder("Travail"), &folder("Travail 2"))
            .unwrap();
        assert!(kept(&history, "Travail 2/a.md").is_some());
    }

    #[test]
    fn emptying_the_trash_forgets_the_history_of_its_notes() {
        let (store, history) = versioned(&["a.md"]);
        store.trash_note(&path("a.md"), &path("a.md")).unwrap();
        store.empty_trash().unwrap();
        store.write(&path("a.md"), "# A").unwrap();
        history
            .move_note_versions((Trash, &path("a.md")), (Workspace, &path("a.md")))
            .unwrap();
        assert_eq!(kept(&history, "a.md"), None);
    }

    #[test]
    fn a_refused_move_leaves_the_history_in_place() {
        let (store, history) = versioned(&["a.md", "b.md"]);
        assert!(store.move_note(&path("a.md"), &path("b.md")).is_err());
        assert!(store.trash_note(&path("c.md"), &path("c.md")).is_err());
        assert_eq!(kept(&history, "a.md").as_deref(), Some("a.md"));
        assert_eq!(kept(&history, "b.md").as_deref(), Some("b.md"));
    }

    /// Un historique qui refuse de déplacer des versions tant que `failing` est vrai.
    #[derive(Debug, Default)]
    struct FlakyHistory {
        kept: MemoryHistory,
        failing: std::sync::atomic::AtomicBool,
    }

    impl FlakyHistory {
        fn fail(&self, failing: bool) {
            self.failing
                .store(failing, std::sync::atomic::Ordering::SeqCst);
        }

        fn refused(&self) -> Result<(), StoreError> {
            if self.failing.load(std::sync::atomic::Ordering::SeqCst) {
                Err(StoreError::Unavailable("historique".into()))
            } else {
                Ok(())
            }
        }
    }

    impl History for FlakyHistory {
        fn versions(&self, note: &NotePath) -> Result<Vec<Version>, StoreError> {
            self.kept.versions(note)
        }

        fn read_version(&self, note: &NotePath, version: &Version) -> Result<String, StoreError> {
            self.kept.read_version(note, version)
        }

        fn write_version(
            &self,
            note: &NotePath,
            version: &Version,
            content: &str,
        ) -> Result<(), StoreError> {
            self.kept.write_version(note, version, content)
        }

        fn remove_versions(&self, note: &NotePath, versions: &[Version]) -> Result<(), StoreError> {
            self.kept.remove_versions(note, versions)
        }

        fn move_note_versions(
            &self,
            from: (HistoryPlace, &NotePath),
            to: (HistoryPlace, &NotePath),
        ) -> Result<(), StoreError> {
            self.refused()?;
            self.kept.move_note_versions(from, to)
        }

        fn move_folder_versions(
            &self,
            from: (HistoryPlace, &Folder),
            to: (HistoryPlace, &Folder),
        ) -> Result<(), StoreError> {
            self.refused()?;
            self.kept.move_folder_versions(from, to)
        }

        fn empty_trash(&self) -> Result<(), StoreError> {
            self.kept.empty_trash()
        }
    }

    /// Un espace de travail dont chaque note a une version, et dont l'historique refuse de suivre.
    fn flaky(notes: &[&str]) -> (VersionedStore, Arc<FlakyHistory>) {
        let contents: Vec<(&str, &str)> = notes.iter().map(|n| (*n, "# Note")).collect();
        let history = Arc::new(FlakyHistory::default());
        for note in notes {
            history
                .write_version(&path(note), &version(), note)
                .unwrap();
        }
        history.fail(true);
        let store = Arc::new(InMemoryNoteStore::with_notes(&contents));
        (VersionedStore::new(store, history.clone()), history)
    }

    /// Les lignes du journal technique qui disent qu'un historique n'a pas suivi sa note.
    fn left_behind(events: &[crate::testing::RecordedEvent]) -> usize {
        events
            .iter()
            .filter(|event| {
                event.level == tracing::Level::WARN
                    && event.fields.get("operation").map(String::as_str) == Some("follow-history")
                    && event.fields.get("result").map(String::as_str)
                        == Some("versions-left-behind")
                    && event.fields.get("code").map(String::as_str)
                        == Some("erreurs-stockage-indisponible")
            })
            .count()
    }

    #[test]
    fn a_move_whose_history_does_not_follow_still_succeeds_and_says_so_in_the_technical_log() {
        let (store, _) = flaky(&["a.md", "Travail/b.md"]);
        let events = crate::testing::recorded_events(|| {
            store.move_note(&path("a.md"), &path("c.md")).unwrap();
            store.trash_note(&path("c.md"), &path("c.md")).unwrap();
            store.restore_note(&path("c.md"), &path("c.md")).unwrap();
            store
                .move_folder(&folder("Travail"), &folder("Boulot"))
                .unwrap();
            store
                .trash_folder(&folder("Boulot"), &folder("Boulot"))
                .unwrap();
            store
                .restore_folder(&folder("Boulot"), &folder("Boulot"))
                .unwrap();
        });
        assert!(store.read(&path("c.md")).is_ok());
        assert!(store.read(&path("Boulot/b.md")).is_ok());
        assert_eq!(left_behind(&events), 6, "{events:?}");
    }

    #[test]
    fn a_history_left_behind_follows_its_note_at_its_next_move() {
        let (store, history) = flaky(&["a.md"]);
        store.move_note(&path("a.md"), &path("b.md")).unwrap();
        history.fail(false);
        history
            .write_version(
                &path("b.md"),
                &Version::parse("2026-11-19 10h00").unwrap(),
                "b",
            )
            .unwrap();
        store.move_note(&path("b.md"), &path("c.md")).unwrap();
        assert_eq!(kept(&history.kept, "c.md").as_deref(), Some("a.md"));
        assert_eq!(history.versions(&path("c.md")).unwrap().len(), 2);
        assert_eq!(kept(&history.kept, "a.md"), None);
    }

    #[test]
    fn a_history_left_behind_is_tried_again_until_it_follows() {
        let (store, history) = flaky(&["a.md"]);
        store.move_note(&path("a.md"), &path("b.md")).unwrap();
        store.trash_note(&path("b.md"), &path("b.md")).unwrap();
        history.fail(false);
        store.restore_note(&path("b.md"), &path("c.md")).unwrap();
        assert_eq!(kept(&history.kept, "c.md").as_deref(), Some("a.md"));
    }

    #[test]
    fn a_history_left_behind_stays_with_its_note_when_its_folder_moves() {
        let (store, history) = flaky(&["a.md"]);
        store.create_folder(&folder("Travail")).unwrap();
        store
            .move_note(&path("a.md"), &path("Travail/a.md"))
            .unwrap();
        history.fail(false);
        store
            .move_folder(&folder("Travail"), &folder("Boulot"))
            .unwrap();
        store
            .move_note(&path("Boulot/a.md"), &path("b.md"))
            .unwrap();
        assert_eq!(kept(&history.kept, "b.md").as_deref(), Some("a.md"));
    }

    #[test]
    fn a_history_left_behind_stays_when_a_folder_of_the_same_name_moves_elsewhere() {
        let (store, history) = flaky(&["a.md", "Vieux/x.md"]);
        store
            .trash_folder(&folder("Vieux"), &folder("Travail"))
            .unwrap();
        store.create_folder(&folder("Travail")).unwrap();
        store
            .move_note(&path("a.md"), &path("Travail/a.md"))
            .unwrap();
        history.fail(false);
        store
            .restore_folder(&folder("Travail"), &folder("Ancien"))
            .unwrap();
        store
            .move_note(&path("Travail/a.md"), &path("b.md"))
            .unwrap();
        assert_eq!(kept(&history.kept, "b.md").as_deref(), Some("a.md"));
    }
}
