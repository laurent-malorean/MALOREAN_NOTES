//! Le vrai stockage tient le contrat des modifications simultanées (fiche 0150) : aucune des deux
//! modifications d'une même note n'est perdue.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::cell::RefCell;

use application::NoteStore;
use application::testing::edit_contract::{
    a_canvas_change_keeps_another_card_added_meanwhile,
    a_fiche_change_keeps_another_change_of_the_same_fiche,
    a_mind_map_change_keeps_another_node_added_meanwhile,
    a_notebook_entry_keeps_another_entry_added_meanwhile, a_replacement_keeps_a_pin_made_meanwhile,
    a_task_holding_a_note_edits_it_again_without_waiting,
    an_agenda_columns_keep_the_layout_chosen_meanwhile, changing_tags_keeps_a_pin_made_meanwhile,
    deleting_a_company_keeps_a_change_of_its_person_made_meanwhile,
    pinning_keeps_a_tag_change_made_meanwhile, restoring_a_version_keeps_a_pin_made_meanwhile,
};
use domain::NotePath;
use infrastructure::FsNoteStore;
use tempfile::TempDir;

/// Fabrique des espaces de travail sur disque, qui vivent jusqu'à la fin du test.
struct Workspaces(RefCell<Vec<TempDir>>);

impl Workspaces {
    fn with(&self, notes: &[(&str, &str)]) -> FsNoteStore {
        let dir = TempDir::new().unwrap();
        let store = FsNoteStore::new(dir.path().to_path_buf());
        for (path, content) in notes {
            let path = NotePath::parse(path).unwrap();
            let mut folders = Vec::new();
            let mut folder = path.folder().clone();
            while let Some(parent) = folder.parent() {
                folders.push(folder);
                folder = parent;
            }
            for folder in folders.iter().rev() {
                drop(store.create_folder(folder));
            }
            store.write(&path, content).unwrap();
        }
        self.0.borrow_mut().push(dir);
        store
    }
}

macro_rules! disk_honours {
    ($name:ident, $contract:ident) => {
        #[test]
        fn $name() {
            let workspaces = Workspaces(RefCell::new(Vec::new()));
            $contract(&|notes| workspaces.with(notes));
        }
    };
}

disk_honours!(
    disk_pinning_keeps_a_concurrent_tag_change,
    pinning_keeps_a_tag_change_made_meanwhile
);
disk_honours!(
    disk_tags_keep_a_concurrent_pin,
    changing_tags_keeps_a_pin_made_meanwhile
);
disk_honours!(
    disk_canvas_keeps_a_concurrent_card,
    a_canvas_change_keeps_another_card_added_meanwhile
);
disk_honours!(
    disk_mind_map_keeps_a_concurrent_node,
    a_mind_map_change_keeps_another_node_added_meanwhile
);
disk_honours!(
    disk_notebook_keeps_a_concurrent_entry,
    a_notebook_entry_keeps_another_entry_added_meanwhile
);
disk_honours!(
    disk_replacement_keeps_a_concurrent_pin,
    a_replacement_keeps_a_pin_made_meanwhile
);
disk_honours!(
    disk_fiche_keeps_a_concurrent_change,
    a_fiche_change_keeps_another_change_of_the_same_fiche
);
disk_honours!(
    disk_company_deletion_keeps_a_concurrent_person_change,
    deleting_a_company_keeps_a_change_of_its_person_made_meanwhile
);
disk_honours!(
    disk_same_task_edits_again_without_waiting,
    a_task_holding_a_note_edits_it_again_without_waiting
);
disk_honours!(
    disk_agenda_keeps_a_concurrent_choice,
    an_agenda_columns_keep_the_layout_chosen_meanwhile
);
disk_honours!(
    disk_restoration_keeps_a_concurrent_pin,
    restoring_a_version_keeps_a_pin_made_meanwhile
);
