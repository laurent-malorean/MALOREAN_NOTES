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
pub(crate) fn random() -> u64 {
    let mut hasher = RandomState::new().build_hasher();
    hasher.write_u64(counter());
    hasher.finish()
}

#[cfg(test)]
mod tests {
    use super::{counter, random};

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
