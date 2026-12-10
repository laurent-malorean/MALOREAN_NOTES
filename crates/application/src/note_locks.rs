//! Une garde par note : une seule tâche à la fois modifie, déplace ou met à la corbeille une note
//! (écran et outil MCP qui modifient la même note en même temps). Le vrai stockage et le faux en
//! mémoire s'en servent tous les deux : c'est le même mécanisme, sur le disque comme dans les tests.

use std::collections::HashMap;
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::thread::{self, ThreadId};
use std::time::Duration;

use domain::NotePath;

use crate::NoteGuard;

/// L'attente au plus d'une garde prise par une autre tâche. Dans l'application, sans fin : la tâche
/// qui la tient la rend toujours. Dans les tests, 10 secondes : une garde jamais rendue (erreur
/// introduite par la mutation) arrête le test au lieu de le faire tourner jusqu'au délai de la
/// mutation (fiche 0184, complément du 10/12).
const MOST_WAIT: Duration = if cfg!(test) {
    Duration::from_secs(10)
} else {
    Duration::MAX
};

/// La clé de garde d'une note : son chemin sans casse ni forme Unicode, comme le disque du Mac.
#[must_use]
pub fn lock_key(note: &NotePath) -> String {
    format!(
        "{}/{}",
        note.folder().comparison_key(),
        note.name().comparison_key()
    )
}

/// Qui garde une note, et combien de fois : la tâche qui garde déjà une note la reprend sans
/// attendre (une garde prise par l'enregistrement, puis les écritures de l'enregistrement).
#[derive(Debug)]
struct Holder {
    task: ThreadId,
    depth: usize,
}

/// Les notes gardées en ce moment, par clé (le chemin sans casse : deux noms qui ne diffèrent que
/// par la casse sont le même fichier sur le Mac, donc la même garde).
#[derive(Debug, Default)]
pub struct NoteLocks {
    held: Mutex<HashMap<String, Holder>>,
    released: Condvar,
}

impl NoteLocks {
    fn held(&self) -> MutexGuard<'_, HashMap<String, Holder>> {
        self.held.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Prend la garde de chacune de ces notes, dans l'ordre de leurs clés : deux tâches qui prennent
    /// les mêmes notes (un déplacement dans un sens, un autre dans l'autre) ne s'attendent jamais
    /// l'une l'autre.
    pub fn lock(&self, notes: &[&NotePath]) -> NoteGuard<'_> {
        let keys: Vec<String> = notes.iter().map(|note| lock_key(note)).collect();
        self.lock_keys(&keys)
    }

    fn lock_keys<'a>(&'a self, keys: &[String]) -> NoteGuard<'a> {
        let mut keys = keys.to_vec();
        keys.sort();
        keys.dedup();
        for key in &keys {
            self.acquire(key);
        }
        NoteGuard::new(move || {
            for key in keys.iter().rev() {
                self.release(key);
            }
        })
    }

    fn acquire(&self, key: &str) {
        let task = thread::current().id();
        let mut held = self.held();
        loop {
            match held.get_mut(key) {
                None => {
                    held.insert(key.to_owned(), Holder { task, depth: 1 });
                    return;
                }
                Some(holder) if holder.task == task => {
                    holder.depth += 1;
                    return;
                }
                Some(holder) => {
                    // Attendre la garde qu'on tient soi-même ne finirait jamais : arrêt tout de
                    // suite plutôt qu'une attente sans fin.
                    assert_ne!(
                        holder.task, task,
                        "une tâche attendrait la garde d'une note qu'elle tient déjà"
                    );
                    let (next, waited) = self
                        .released
                        .wait_timeout(held, MOST_WAIT)
                        .unwrap_or_else(PoisonError::into_inner);
                    assert!(
                        !waited.timed_out(),
                        "la garde d'une note n'est jamais rendue"
                    );
                    held = next;
                }
            }
        }
    }

    fn release(&self, key: &str) {
        let mut held = self.held();
        let free = held.get_mut(key).is_some_and(|holder| {
            holder.depth -= 1;
            holder.depth == 0
        });
        if free {
            held.remove(key);
            self.released.notify_all();
        }
    }

    /// Le nombre de notes gardées en ce moment.
    #[cfg(test)]
    fn count(&self) -> usize {
        self.held().len()
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::time::Duration;

    use super::*;

    fn keys(names: &[&str]) -> Vec<String> {
        names.iter().map(|n| (*n).to_owned()).collect()
    }

    fn note(text: &str) -> NotePath {
        NotePath::parse(text).unwrap()
    }

    #[test]
    fn the_key_of_a_note_is_its_folder_and_its_name_without_case() {
        assert_eq!(lock_key(&note("Notes/Ma Note.md")), "notes/ma note.md");
        assert_eq!(lock_key(&note("Note.md")), "/note.md");
    }

    #[test]
    fn two_names_that_differ_only_by_case_share_a_key_and_two_notes_do_not() {
        assert_eq!(
            lock_key(&note("Dossier/NOTE.md")),
            lock_key(&note("dossier/note.md"))
        );
        // Aussi la forme Unicode du dossier : la même règle que pour le nom (fiche 0172).
        assert_eq!(
            lock_key(&note("Été/a.md")),
            lock_key(&note("e\u{301}te\u{301}/a.md"))
        );
        assert_ne!(lock_key(&note("a.md")), lock_key(&note("b.md")));
        assert_ne!(lock_key(&note("T/a.md")), lock_key(&note("U/a.md")));
    }

    #[test]
    fn a_held_note_is_free_again_once_its_guard_is_dropped() {
        let locks = NoteLocks::default();
        let guard = locks.lock_keys(&keys(&["a"]));
        assert_eq!(locks.count(), 1);
        drop(guard);
        assert_eq!(locks.count(), 0);
    }

    #[test]
    fn the_task_holding_a_note_takes_it_again_without_waiting() {
        let locks = NoteLocks::default();
        let outer = locks.lock_keys(&keys(&["a"]));
        let inner = locks.lock_keys(&keys(&["a", "b", "b"]));
        drop(inner);
        assert_eq!(
            locks.count(),
            1,
            "la garde de l'enregistrement tient encore"
        );
        drop(outer);
        assert_eq!(locks.count(), 0);
    }

    #[test]
    fn in_the_tests_a_guard_is_awaited_ten_seconds_at_most() {
        assert_eq!(MOST_WAIT, Duration::from_secs(10));
    }

    #[test]
    fn another_task_waits_for_the_guard_to_be_dropped() {
        let locks = Arc::new(NoteLocks::default());
        let guard = locks.lock_keys(&keys(&["a"]));
        let entered = Arc::new(AtomicBool::new(false));
        let other = {
            let (locks, entered) = (Arc::clone(&locks), Arc::clone(&entered));
            thread::spawn(move || {
                let _guard = locks.lock_keys(&keys(&["a"]));
                entered.store(true, Ordering::SeqCst);
            })
        };
        thread::sleep(Duration::from_millis(150));
        assert!(!entered.load(Ordering::SeqCst), "entrée malgré la garde");
        drop(guard);
        other.join().unwrap();
        assert!(entered.load(Ordering::SeqCst));
        assert_eq!(locks.count(), 0);
    }

    #[test]
    fn two_tasks_taking_the_same_notes_in_opposite_order_never_wait_for_each_other() {
        let locks = Arc::new(NoteLocks::default());
        let tasks: Vec<_> = [keys(&["a", "b"]), keys(&["b", "a"])]
            .into_iter()
            .map(|order| {
                let locks = Arc::clone(&locks);
                thread::spawn(move || {
                    for _ in 0..200 {
                        let _guard = locks.lock_keys(&order);
                    }
                })
            })
            .collect();
        for task in tasks {
            task.join().unwrap();
        }
        assert_eq!(locks.count(), 0);
    }
}
