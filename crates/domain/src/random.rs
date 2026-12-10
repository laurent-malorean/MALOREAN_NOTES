//! Le hasard partagé du domaine : un nombre que personne ne peut deviner, pour tirer un identifiant
//! (canvas, annotation). Le domaine ne lit pas d'horloge : les tirages sont injectés dans les
//! fonctions qui en ont besoin, et les tests passent un tirage connu.

use std::hash::{BuildHasher, Hasher, RandomState};
use std::sync::atomic::{AtomicU64, Ordering};

/// Un compteur qui ne rend jamais deux fois le même nombre : il sépare deux tirages faits au même
/// instant.
fn counter() -> u64 {
    static DRAWN: AtomicU64 = AtomicU64::new(0);
    DRAWN.fetch_add(1, Ordering::Relaxed)
}

/// Un nombre que personne ne peut deviner, tiré des clés de hachage choisies au hasard par le
/// système.
pub fn random() -> u64 {
    let mut hasher = RandomState::new().build_hasher();
    hasher.write_u64(counter());
    hasher.finish()
}

/// Le nombre de tirages au plus pour trouver un identifiant libre. Un tirage sur 64 bits ne
/// retombe pratiquement jamais sur un identifiant pris : 100 tirages pris de suite disent un
/// tirage cassé, qui refuse au lieu de tourner sans fin (fiche 0184, complément du 10/12).
pub(crate) const MOST_DRAWS: usize = 100;

/// Le premier identifiant `made(draw())` qui n'est pas pris, en [`MOST_DRAWS`] tirages au plus.
pub(crate) fn first_untaken<T>(
    mut draw: impl FnMut() -> u64,
    made: impl Fn(u64) -> T,
    is_taken: impl Fn(&T) -> bool,
) -> Option<T> {
    (0..MOST_DRAWS)
        .map(|_| made(draw()))
        .find(|candidate| !is_taken(candidate))
}

#[cfg(test)]
mod tests {
    use super::{MOST_DRAWS, counter, first_untaken, random};

    #[test]
    fn the_first_draw_not_taken_is_kept() {
        let mut draws = [4, 4, 7, 9].into_iter();
        let first = first_untaken(|| draws.next().unwrap(), |n| n, |n| *n == 4);
        assert_eq!(first, Some(7));
    }

    #[test]
    fn a_draw_always_taken_stops_after_the_most_draws() {
        let mut tries = 0;
        let none = first_untaken(
            || {
                tries += 1;
                0
            },
            |n| n,
            |_| true,
        );
        assert_eq!(none, None);
        assert_eq!(tries, 100);
        assert_eq!(MOST_DRAWS, 100);
        let mut count = 0;
        let last = first_untaken(
            || {
                count += 1;
                count
            },
            |n| n,
            |n| *n < 100,
        );
        assert_eq!(last, Some(100));
    }

    #[test]
    fn the_counter_never_gives_the_same_number_twice() {
        let first = counter();
        let second = counter();
        let third = counter();
        assert!(first < second && second < third);
    }

    #[test]
    fn two_draws_are_different_and_not_the_counter_itself() {
        let draws: Vec<u64> = (0..50).map(|_| random()).collect();
        let mut distinct = draws.clone();
        distinct.sort_unstable();
        distinct.dedup();
        assert_eq!(distinct.len(), draws.len());
        assert!(draws.iter().any(|draw| *draw > 1_000_000));
    }
}
