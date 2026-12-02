//! Mesurer : le chronomètre, et la façon de répéter une mesure en séparant le froid du chaud.
//!
//! Le **froid** est la première passe sur chaque élément : rien n'est encore chargé par le
//! processus (connexion, cache de la base, fichiers lus). Le **chaud** est l'ensemble des passes
//! suivantes. Le cache de fichiers du système n'est pas vidé (cela demande les droits de
//! l'administrateur) : le froid dit « premier passage du processus », pas « disque froid ».

use std::time::Duration;

use application::Uptime;
use infrastructure::SystemUptime;

use crate::machine::load_average;
use crate::statistics::Summary;

/// Une erreur de mesure : le texte de ce qui a échoué.
pub(crate) type Failure = String;

/// Le chronomètre : la durée d'un travail, sur l'horloge qui ne recule jamais.
#[derive(Debug, Default)]
pub(crate) struct Stopwatch {
    uptime: SystemUptime,
}

impl Stopwatch {
    /// Exécute `work` et rend son résultat avec le temps qu'il a pris.
    pub(crate) fn time<T>(&self, work: impl FnOnce() -> T) -> (T, Duration) {
        let start = self.uptime.elapsed();
        let result = work();
        (result, self.uptime.elapsed().saturating_sub(start))
    }
}

/// Ce que le travail mesuré a rendu : un nombre et son unité (« résultats », « octets »…).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Observed {
    /// Le nombre.
    pub(crate) value: usize,
    /// Ce qu'il compte, au pluriel.
    pub(crate) unit: &'static str,
}

impl Observed {
    /// `value` résultats.
    pub(crate) fn results(value: usize) -> Option<Self> {
        Some(Self {
            value,
            unit: "résultats",
        })
    }

    /// `value` notes.
    pub(crate) fn notes(value: usize) -> Option<Self> {
        Some(Self {
            value,
            unit: "notes",
        })
    }

    /// `value` octets.
    pub(crate) fn bytes(value: usize) -> Option<Self> {
        Some(Self {
            value,
            unit: "octets",
        })
    }

    /// `value` segments.
    pub(crate) fn segments(value: usize) -> Option<Self> {
        Some(Self {
            value,
            unit: "segments",
        })
    }
}

/// Le résultat d'une mesure : ce qui a été mesuré, froid et chaud.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Measurement {
    /// L'identifiant stable (`recherche-textuelle/projet`), qui sert à comparer à la référence.
    pub(crate) id: String,
    /// Ce qui est mesuré, en mots lisibles.
    pub(crate) label: String,
    /// Les mesures de la première passe sur chaque élément.
    pub(crate) cold: Summary,
    /// Les mesures des passes suivantes ; rien s'il n'y a eu qu'une passe.
    pub(crate) warm: Option<Summary>,
    /// Ce que le travail a rendu (nombre de résultats, de notes…), quand cela éclaire la mesure.
    pub(crate) observed: Option<Observed>,
    /// La charge de la machine (moyenne sur une minute) avant et après la mesure.
    pub(crate) load: (Option<f64>, Option<f64>),
}

/// Combien de passes pour une mesure.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Passes {
    /// Les mesures courtes (lectures, recherches).
    pub(crate) quick: usize,
    /// Les mesures longues (indexation, reconstruction).
    pub(crate) heavy: usize,
}

/// Mesure `work` sur chaque élément de `items`, `passes` fois de suite : la première passe est le
/// froid, les suivantes le chaud. `work` rend ce qu'il a trouvé (un nombre), gardé pour le
/// premier élément de la dernière passe.
///
/// # Errors
///
/// La première erreur de `work`.
pub(crate) fn measure<I>(
    id: &str,
    label: &str,
    passes: usize,
    items: &[I],
    work: impl FnMut(&I) -> Result<Option<Observed>, Failure>,
) -> Result<Measurement, Failure> {
    measure_prepared(id, label, passes, items, |_| Ok(()), work)
}

/// Comme [`measure`], mais `prepare` (non mesuré) précède chaque exécution de `work` : on y
/// change un fichier, on y oublie un index.
///
/// # Errors
///
/// La première erreur de `prepare` ou de `work`.
pub(crate) fn measure_prepared<I>(
    id: &str,
    label: &str,
    passes: usize,
    items: &[I],
    mut prepare: impl FnMut(&I) -> Result<(), Failure>,
    mut work: impl FnMut(&I) -> Result<Option<Observed>, Failure>,
) -> Result<Measurement, Failure> {
    let stopwatch = Stopwatch::default();
    let load_before = load_average();
    let mut cold = Vec::new();
    let mut warm = Vec::new();
    let mut observed = None;
    for pass in 0..passes.max(1) {
        for (position, item) in items.iter().enumerate() {
            prepare(item)?;
            let (outcome, took) = stopwatch.time(|| work(item));
            let found = outcome?;
            if position == 0 {
                observed = found;
            }
            if pass == 0 {
                cold.push(took);
            } else {
                warm.push(took);
            }
        }
    }
    let cold =
        Summary::of(&cold).ok_or_else(|| format!("« {label} » : aucun élément à mesurer"))?;
    Ok(Measurement {
        id: id.to_owned(),
        label: label.to_owned(),
        cold,
        warm: Summary::of(&warm),
        observed,
        load: (load_before, load_average()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_first_pass_is_cold_and_the_others_are_warm() {
        let mut calls = 0;
        let measured = measure("a/b", "un travail", 4, &[1, 2, 3], |_| {
            calls += 1;
            Ok(Observed::results(calls))
        })
        .unwrap();
        assert_eq!(calls, 12);
        assert_eq!(measured.cold.count, 3);
        assert_eq!(measured.warm.unwrap().count, 9);
        assert_eq!(measured.id, "a/b");
        assert_eq!(measured.label, "un travail");
    }

    #[test]
    fn one_pass_has_no_warm_figures() {
        let measured = measure("a", "a", 1, &[()], |()| Ok(None)).unwrap();
        assert_eq!(measured.warm, None);
        // Zéro passe demandée : une passe quand même.
        let measured = measure("a", "a", 0, &[()], |()| Ok(None)).unwrap();
        assert_eq!(measured.cold.count, 1);
    }

    #[test]
    fn the_observed_value_is_the_one_of_the_first_item_on_the_last_pass() {
        let mut calls = 0;
        let measured = measure("a", "a", 3, &["x", "y"], |_| {
            calls += 1;
            Ok(Observed::results(calls * 10))
        })
        .unwrap();
        // Appels 1 à 6 ; le premier élément de la dernière passe est le cinquième.
        assert_eq!(measured.observed, Observed::results(50));
    }

    #[test]
    fn an_error_stops_the_measure_and_says_what_failed() {
        let failed = measure("a", "a", 3, &[1], |_| Err("disque plein".to_owned()));
        assert_eq!(failed, Err("disque plein".to_owned()));
    }

    #[test]
    fn nothing_to_measure_is_an_error() {
        let none: [u8; 0] = [];
        let failed = measure("a", "rien", 3, &none, |_| Ok(None));
        assert!(failed.unwrap_err().contains("rien"));
    }

    #[test]
    fn the_preparation_runs_before_every_work_and_is_not_timed() {
        let steps = std::cell::RefCell::new(Vec::new());
        let measured = measure_prepared(
            "a",
            "a",
            2,
            &[1],
            |_| {
                std::thread::sleep(Duration::from_millis(30));
                steps.borrow_mut().push("préparation");
                Ok(())
            },
            |_| {
                steps.borrow_mut().push("travail");
                Ok(None)
            },
        )
        .unwrap();
        assert_eq!(
            steps.into_inner(),
            ["préparation", "travail", "préparation", "travail"]
        );
        assert!(measured.cold.max < Duration::from_millis(30));
    }

    #[test]
    fn a_failed_preparation_stops_the_measure() {
        let failed = measure_prepared(
            "a",
            "a",
            1,
            &[1],
            |_| Err("pas prêt".to_owned()),
            |_| Ok(None),
        );
        assert_eq!(failed, Err("pas prêt".to_owned()));
    }

    #[test]
    fn an_observation_names_its_unit() {
        assert_eq!(Observed::notes(3).unwrap().unit, "notes");
        assert_eq!(Observed::bytes(3).unwrap().unit, "octets");
        assert_eq!(Observed::segments(3).unwrap().unit, "segments");
        assert_eq!(Observed::results(3).unwrap().value, 3);
    }

    #[test]
    fn the_stopwatch_measures_real_time() {
        let stopwatch = Stopwatch::default();
        let (value, took) = stopwatch.time(|| {
            std::thread::sleep(Duration::from_millis(20));
            7
        });
        assert_eq!(value, 7);
        assert!(took >= Duration::from_millis(20));
        assert!(took < Duration::from_secs(5));
    }
}
