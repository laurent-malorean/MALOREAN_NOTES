//! Une garde par note : une seule tâche à la fois écrit, déplace ou met à la corbeille une note
//! (écran et outil MCP qui enregistrent en même temps).

use std::collections::HashMap;
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::thread::{self, ThreadId};

use application::NoteGuard;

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
pub(crate) struct NoteLocks {
    held: Mutex<HashMap<String, Holder>>,
    released: Condvar,
}

impl NoteLocks {
    fn held(&self) -> MutexGuard<'_, HashMap<String, Holder>> {
        self.held.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Prend la garde de chaque clé de `keys`, dans l'ordre des clés : deux tâches qui prennent
    /// les mêmes notes (un déplacement dans un sens, un autre dans l'autre) ne s'attendent jamais
    /// l'une l'autre.
    pub(crate) fn lock<'a>(&'a self, keys: &[String]) -> NoteGuard<'a> {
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
                Some(_) => {
                    held = self
                        .released
                        .wait(held)
                        .unwrap_or_else(PoisonError::into_inner);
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
    pub(crate) fn count(&self) -> usize {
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

    #[test]
    fn a_held_note_is_free_again_once_its_guard_is_dropped() {
        let locks = NoteLocks::default();
        let guard = locks.lock(&keys(&["a"]));
        assert_eq!(locks.count(), 1);
        drop(guard);
        assert_eq!(locks.count(), 0);
    }

    #[test]
    fn the_task_holding_a_note_takes_it_again_without_waiting() {
        let locks = NoteLocks::default();
        let outer = locks.lock(&keys(&["a"]));
        let inner = locks.lock(&keys(&["a", "b", "b"]));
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
    fn another_task_waits_for_the_guard_to_be_dropped() {
        let locks = Arc::new(NoteLocks::default());
        let guard = locks.lock(&keys(&["a"]));
        let entered = Arc::new(AtomicBool::new(false));
        let other = {
            let (locks, entered) = (Arc::clone(&locks), Arc::clone(&entered));
            thread::spawn(move || {
                let _guard = locks.lock(&keys(&["a"]));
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
                        let _guard = locks.lock(&order);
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
