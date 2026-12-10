//! Les chiffres de l'IN/OUT (spécification § 7) : par période, les points IN et OUT, leur part en
//! pourcentages entiers qui font 100, le nombre d'IN et d'OUT par taille, et le détail mois par
//! mois. Toujours calculés à la lecture, jamais écrits.

use super::entry::{InOrOut, InOrOutKind, Size};
use super::error::InOutError;
use super::month::YearMonth;
use super::weights::Weights;

/// Les mois glissants : le mois courant et les 2, 5 ou 11 qui le précèdent.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rolling {
    /// 3 mois.
    Three,
    /// 6 mois.
    Six,
    /// 12 mois.
    Twelve,
}

impl Rolling {
    /// Le nombre de mois.
    #[must_use]
    pub fn count(self) -> u32 {
        match self {
            Self::Three => 3,
            Self::Six => 6,
            Self::Twelve => 12,
        }
    }

    /// Les mois glissants de ce nombre de mois : 3, 6 ou 12.
    ///
    /// # Errors
    ///
    /// [`InOutError::UnknownPeriod`] pour un autre nombre.
    pub fn new(count: u32) -> Result<Self, InOutError> {
        [Self::Three, Self::Six, Self::Twelve]
            .into_iter()
            .find(|rolling| rolling.count() == count)
            .ok_or_else(|| InOutError::UnknownPeriod(count.to_string()))
    }
}

/// La période des chiffres : une année civile, ou des mois glissants.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InOutPeriod {
    /// L'année civile, de janvier à décembre.
    Year(i32),
    /// Les mois glissants jusqu'au mois courant compris.
    Rolling(Rolling),
}

impl InOutPeriod {
    /// L'année civile `year`.
    ///
    /// # Errors
    ///
    /// [`InOutError::UnknownPeriod`] si l'année ne s'écrit pas sur quatre chiffres.
    pub fn year(year: i32) -> Result<Self, InOutError> {
        if YearMonth::is_year(year) {
            Ok(Self::Year(year))
        } else {
            Err(InOutError::UnknownPeriod(year.to_string()))
        }
    }

    /// Les mois de la période, du plus ancien au plus récent, quand `now` est le mois courant ;
    /// chacun dit s'il n'est pas encore arrivé (seulement dans l'année civile en cours).
    #[must_use]
    pub fn months(self, now: YearMonth) -> Vec<(YearMonth, bool)> {
        match self {
            Self::Year(year) => (1..=12)
                .filter_map(|month| YearMonth::new(year, month))
                .map(|month| (month, month > now))
                .collect(),
            Self::Rolling(rolling) => {
                let mut months = vec![now];
                while months.len() < rolling.count() as usize {
                    let previous = months[months.len() - 1].previous();
                    months.push(previous);
                }
                months.reverse();
                months.into_iter().map(|month| (month, false)).collect()
            }
        }
    }
}

/// Les parts des points IN et OUT, en pourcentages entiers qui font toujours 100.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Shares {
    /// % IN.
    pub in_percent: u32,
    /// % OUT : 100 moins % IN.
    pub out_percent: u32,
}

/// Les points et les nombres d'IN et d'OUT d'une période ou d'un mois.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Tally {
    /// La somme des poids des IN.
    pub points_in: u32,
    /// La somme des poids des OUT.
    pub points_out: u32,
    /// Le nombre d'IN par taille, dans l'ordre SMALL, MEDIUM, LARGE.
    pub count_in: [u32; 3],
    /// Le nombre d'OUT par taille, dans le même ordre.
    pub count_out: [u32; 3],
}

impl Tally {
    /// Ajoute un IN ou un OUT de ce type, de cette taille et de ce nombre de points.
    fn add(&mut self, kind: InOrOutKind, size: Size, points: u32) {
        let (sum, counts) = match kind {
            InOrOutKind::In => (&mut self.points_in, &mut self.count_in),
            InOrOutKind::Out => (&mut self.points_out, &mut self.count_out),
        };
        *sum += points;
        counts[size.index()] += 1;
    }

    /// Le nombre d'IN et d'OUT comptés.
    #[must_use]
    pub fn count(&self) -> u32 {
        self.count_in.iter().chain(&self.count_out).sum()
    }

    /// Les parts des points IN et OUT ; rien sans aucun IN ni OUT, ou sans aucun point. % IN est
    /// arrondi à l'entier le plus proche (une demie vers le haut), % OUT est le reste.
    #[must_use]
    pub fn shares(&self) -> Option<Shares> {
        let total = u64::from(self.points_in) + u64::from(self.points_out);
        if self.count() == 0 || total == 0 {
            return None;
        }
        let rounded = (u64::from(self.points_in) * 200 + total) / (2 * total);
        let in_percent = u32::try_from(rounded).unwrap_or(100);
        Some(Shares {
            in_percent,
            out_percent: 100 - in_percent,
        })
    }
}

/// Les chiffres d'un mois de la période.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct MonthFigures {
    /// Le mois.
    pub month: YearMonth,
    /// Le mois n'est pas encore arrivé (année civile en cours) : grisé, sans indicateur.
    pub future: bool,
    /// Ses points et ses nombres ; rien pour un mois sans IN ni OUT (ni point, ni barre).
    pub tally: Option<Tally>,
}

/// Les chiffres d'une période.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InOutFigures {
    /// La période.
    pub period: InOutPeriod,
    /// Ses points et ses nombres, tous mois confondus.
    pub total: Tally,
    /// Mois par mois, du plus ancien au plus récent.
    pub months: Vec<MonthFigures>,
}

impl InOutFigures {
    /// Les chiffres de `period` d'après `entries` (les IN et OUT lisibles), avec ces poids, quand
    /// `now` est le mois courant.
    #[must_use]
    pub fn of(entries: &[InOrOut], weights: Weights, period: InOutPeriod, now: YearMonth) -> Self {
        let mut total = Tally::default();
        let months = period
            .months(now)
            .into_iter()
            .map(|(month, future)| {
                let mut tally = Tally::default();
                for entry in entries.iter().filter(|entry| entry.month == month) {
                    tally.add(entry.kind, entry.size, weights.of(entry.size));
                    total.add(entry.kind, entry.size, weights.of(entry.size));
                }
                MonthFigures {
                    month,
                    future,
                    tally: (tally.count() > 0).then_some(tally),
                }
            })
            .collect();
        Self {
            period,
            total,
            months,
        }
    }

    /// Le mois appartient-il à la période ?
    #[must_use]
    pub fn contains(&self, month: YearMonth) -> bool {
        self.months.iter().any(|figures| figures.month == month)
    }
}

/// Les années à choisir : l'année en cours et celles qui ont au moins un IN ou un OUT, de la plus
/// récente à la plus ancienne.
#[must_use]
pub fn years(entries: &[InOrOut], now: YearMonth) -> Vec<i32> {
    let mut years: Vec<i32> = entries.iter().map(|entry| entry.month.year()).collect();
    years.push(now.year());
    years.sort_unstable_by(|a, b| b.cmp(a));
    years.dedup();
    years
}

#[cfg(test)]
#[path = "figures_tests.rs"]
mod tests;
