//! Les chiffres d'une série de durées : minimum, médiane, 95e centile, maximum. Jamais de
//! moyenne : un seul passage lent la fausse, la médiane et le maximum disent ce qu'on vit.

use std::time::Duration;

/// Le résumé d'une série de mesures.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Summary {
    /// Le nombre de mesures résumées.
    pub(crate) count: usize,
    /// La plus courte.
    pub(crate) min: Duration,
    /// La médiane (la moyenne des deux du milieu quand le nombre est pair).
    pub(crate) median: Duration,
    /// Le 95e centile, au rang le plus proche (avec moins de vingt mesures, c'est le maximum).
    pub(crate) p95: Duration,
    /// La plus longue.
    pub(crate) max: Duration,
}

impl Summary {
    /// Le résumé de `samples` ; rien sans mesure.
    pub(crate) fn of(samples: &[Duration]) -> Option<Self> {
        let mut sorted = samples.to_vec();
        sorted.sort();
        let (min, max) = (*sorted.first()?, *sorted.last()?);
        let count = sorted.len();
        let median = if count % 2 == 1 {
            sorted[count / 2]
        } else {
            (sorted[count / 2 - 1] + sorted[count / 2]) / 2
        };
        // Rang le plus proche : le plus petit rang qui couvre 95 % des mesures.
        let rank = (95 * count).div_ceil(100);
        Some(Self {
            count,
            min,
            median,
            p95: sorted[rank - 1],
            max,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ms(values: &[u64]) -> Vec<Duration> {
        values.iter().map(|v| Duration::from_millis(*v)).collect()
    }

    #[test]
    fn no_sample_gives_no_summary() {
        assert_eq!(Summary::of(&[]), None);
    }

    #[test]
    fn a_single_sample_is_every_figure() {
        let one = Duration::from_millis(7);
        let summary = Summary::of(&[one]).unwrap();
        assert_eq!(
            (
                summary.count,
                summary.min,
                summary.median,
                summary.p95,
                summary.max
            ),
            (1, one, one, one, one)
        );
    }

    #[test]
    fn the_median_of_an_odd_count_is_the_middle_one_whatever_the_order() {
        let summary = Summary::of(&ms(&[9, 1, 5])).unwrap();
        assert_eq!(summary.median, Duration::from_millis(5));
        assert_eq!(summary.min, Duration::from_millis(1));
        assert_eq!(summary.max, Duration::from_millis(9));
    }

    #[test]
    fn the_median_of_an_even_count_averages_the_two_middle_ones() {
        let summary = Summary::of(&ms(&[10, 40, 20, 30])).unwrap();
        assert_eq!(summary.median, Duration::from_millis(25));
    }

    #[test]
    fn the_95th_percentile_is_the_nearest_rank() {
        // Cent mesures de 1 à 100 ms : le rang 95 est 95 ms.
        let hundred: Vec<u64> = (1..=100).collect();
        assert_eq!(
            Summary::of(&ms(&hundred)).unwrap().p95,
            Duration::from_millis(95)
        );
        // Vingt mesures : rang 19.
        let twenty: Vec<u64> = (1..=20).collect();
        assert_eq!(
            Summary::of(&ms(&twenty)).unwrap().p95,
            Duration::from_millis(19)
        );
    }

    #[test]
    fn with_fewer_than_twenty_samples_the_95th_percentile_is_the_maximum() {
        let summary = Summary::of(&ms(&[3, 1, 2, 100, 4])).unwrap();
        assert_eq!(summary.p95, summary.max);
        assert_eq!(summary.p95, Duration::from_millis(100));
    }

    #[test]
    fn one_slow_pass_moves_the_maximum_but_not_the_median() {
        let summary = Summary::of(&ms(&[10, 10, 11, 10, 900])).unwrap();
        assert_eq!(summary.median, Duration::from_millis(10));
        assert_eq!(summary.max, Duration::from_millis(900));
    }
}
