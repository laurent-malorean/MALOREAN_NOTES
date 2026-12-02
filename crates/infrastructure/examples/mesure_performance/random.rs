//! Un générateur pseudo-aléatoire déterministe (SplitMix64) : la même graine donne toujours la
//! même suite, sur tous les Mac et à chaque exécution. Il ne sert qu'à fabriquer les espaces de
//! travail de mesure ; rien ici n'est cryptographique.

/// Une suite pseudo-aléatoire, entièrement décidée par sa graine.
#[derive(Debug, Clone)]
pub(crate) struct Random {
    state: u64,
}

/// Le pas de SplitMix64 (la partie fractionnaire du nombre d'or sur 64 bits).
const GOLDEN: u64 = 0x9E37_79B9_7F4A_7C15;

impl Random {
    /// La suite de graine `seed`.
    pub(crate) fn new(seed: u64) -> Self {
        Self { state: seed }
    }

    /// La suite propre à l'élément `index` : deux éléments n'ont jamais la même suite, et
    /// aucun ne dépend de ce qui a été tiré pour les autres.
    pub(crate) fn for_item(seed: u64, index: u64) -> Self {
        let mut mixer = Self::new(seed ^ index.wrapping_mul(GOLDEN));
        // Le premier tirage fait diverger deux graines voisines.
        let state = mixer.next_u64();
        Self { state }
    }

    /// Le nombre suivant, sur 64 bits.
    pub(crate) fn next_u64(&mut self) -> u64 {
        self.state = self.state.wrapping_add(GOLDEN);
        let mut z = self.state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// Un nombre de 0 (compris) à `limit` (exclu) ; 0 si `limit` vaut 0.
    pub(crate) fn below(&mut self, limit: usize) -> usize {
        match u64::try_from(limit) {
            Ok(0) | Err(_) => 0,
            Ok(limit) => usize::try_from(self.next_u64() % limit).unwrap_or_default(),
        }
    }

    /// Un nombre de `low` à `high`, bornes comprises.
    pub(crate) fn between(&mut self, low: usize, high: usize) -> usize {
        low + self.below(high.saturating_sub(low) + 1)
    }

    /// Vrai `percent` fois sur cent.
    pub(crate) fn chance(&mut self, percent: usize) -> bool {
        self.below(100) < percent
    }

    /// Un nombre de 0 à `limit` (exclu) tiré vers les petites valeurs : les premiers éléments
    /// d'une liste sont bien plus fréquents que les derniers, comme les mots d'une langue.
    pub(crate) fn skewed(&mut self, limit: usize) -> usize {
        let first = self.below(limit);
        let second = self.below(limit);
        first.min(second)
    }

    /// Un élément de `items`, tiré vers les premiers (voir [`Self::skewed`]).
    pub(crate) fn pick_skewed<'a, T>(&mut self, items: &'a [T]) -> &'a T {
        &items[self.skewed(items.len())]
    }

    /// Un élément de `items`, chacun aussi probable.
    pub(crate) fn pick<'a, T>(&mut self, items: &'a [T]) -> &'a T {
        &items[self.below(items.len())]
    }

    /// Un décimal de -1 (compris) à 1 (exclu).
    pub(crate) fn signed_unit(&mut self) -> f32 {
        // 24 bits : un `f32` les représente tous exactement.
        let bits = u32::try_from(self.next_u64() >> 40).unwrap_or_default();
        #[expect(
            clippy::cast_precision_loss,
            reason = "24 bits tiennent exactement dans un f32"
        )]
        let unit = bits as f32 / 8_388_608.0;
        unit - 1.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_same_seed_gives_the_same_sequence() {
        let mut a = Random::new(42);
        let mut b = Random::new(42);
        assert_eq!(
            (0..5).map(|_| a.next_u64()).collect::<Vec<_>>(),
            (0..5).map(|_| b.next_u64()).collect::<Vec<_>>()
        );
    }

    #[test]
    fn the_known_first_values_of_splitmix64_are_kept() {
        // Valeurs de référence de SplitMix64 pour la graine 0 : si elles changent, tous les
        // espaces de mesure changent et les références chiffrées ne valent plus.
        let mut random = Random::new(0);
        assert_eq!(random.next_u64(), 0xE220_A839_7B1D_CDAF);
        assert_eq!(random.next_u64(), 0x6E78_9E6A_A1B9_65F4);
    }

    #[test]
    fn two_items_never_share_a_sequence() {
        let first = Random::for_item(7, 1).next_u64();
        let second = Random::for_item(7, 2).next_u64();
        let other_seed = Random::for_item(8, 1).next_u64();
        assert_ne!(first, second);
        assert_ne!(first, other_seed);
    }

    #[test]
    fn below_stays_under_its_limit_and_zero_gives_zero() {
        let mut random = Random::new(1);
        assert!((0..200).all(|_| random.below(7) < 7));
        assert_eq!(random.below(0), 0);
        assert_eq!(random.below(1), 0);
    }

    #[test]
    fn between_includes_both_bounds() {
        let mut random = Random::new(3);
        let drawn: Vec<usize> = (0..300).map(|_| random.between(5, 7)).collect();
        assert!(drawn.iter().all(|n| (5..=7).contains(n)));
        assert!(drawn.contains(&5) && drawn.contains(&7));
        assert_eq!(random.between(4, 4), 4);
    }

    #[test]
    fn a_chance_of_zero_never_happens_and_of_a_hundred_always() {
        let mut random = Random::new(9);
        assert!((0..100).all(|_| !random.chance(0)));
        assert!((0..100).all(|_| random.chance(100)));
    }

    #[test]
    fn skewed_draws_favour_the_first_items() {
        let mut random = Random::new(11);
        let drawn: Vec<usize> = (0..2_000).map(|_| random.skewed(10)).collect();
        let first = drawn.iter().filter(|n| **n == 0).count();
        let last = drawn.iter().filter(|n| **n == 9).count();
        assert!(first > last * 3, "{first} contre {last}");
        assert!(drawn.iter().all(|n| *n < 10));
    }

    #[test]
    fn picks_come_from_the_list() {
        let items = ["a", "b", "c"];
        let mut random = Random::new(5);
        assert!((0..50).all(|_| items.contains(random.pick(&items))));
        assert!((0..50).all(|_| items.contains(random.pick_skewed(&items))));
    }

    #[test]
    fn signed_units_stay_in_range() {
        let mut random = Random::new(13);
        let drawn: Vec<f32> = (0..500).map(|_| random.signed_unit()).collect();
        assert!(drawn.iter().all(|v| (-1.0..1.0).contains(v)));
        assert!(drawn.iter().any(|v| *v < -0.5) && drawn.iter().any(|v| *v > 0.5));
    }
}
