//! Les options de la ligne de commande du banc de mesure.

use std::path::PathBuf;

use crate::generator::DEFAULT_SEED;
use crate::timing::Passes;

/// Ce que dit la ligne de commande.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Options {
    /// Les tailles d'espace de travail à mesurer, en nombre de notes.
    pub(crate) sizes: Vec<usize>,
    /// Le dossier de travail : espaces générés, index, préférences (jamais versionné).
    pub(crate) work: PathBuf,
    /// La graine des espaces générés.
    pub(crate) seed: u64,
    /// Le nombre de passes des mesures courtes et des mesures longues.
    pub(crate) passes: Passes,
    /// Le dossier de support de l'application où lire le modèle de sens (lecture seule).
    pub(crate) support: Option<PathBuf>,
    /// Calculer vraiment les vecteurs de tout l'espace avec le vrai modèle (long).
    pub(crate) complete_meaning: bool,
    /// Le fichier de référence (JSON) à comparer.
    pub(crate) reference: Option<PathBuf>,
    /// Le fichier où écrire la référence (JSON) de cette exécution.
    pub(crate) write_reference: Option<PathBuf>,
    /// Le fichier du rapport ; par défaut, dans le dossier de travail.
    pub(crate) report: Option<PathBuf>,
    /// Garder les espaces générés après la mesure.
    pub(crate) keep: bool,
}

/// L'aide, rendue aussi comme erreur d'une option inconnue.
pub(crate) const USAGE: &str = "Usage : mesure_performance [options]\n\
  --tailles 1000,10000      nombres de notes des espaces à mesurer\n\
  --dossier DOSSIER         dossier de travail (espaces générés, index) ; jamais celui d'un espace de l'utilisateur\n\
  --graine N                graine des espaces générés\n\
  --passes N                passes des mesures courtes (10 par défaut)\n\
  --passes-longues N        passes des mesures longues : indexation, reconstruction (3 par défaut)\n\
  --support DOSSIER         dossier de support de l'application où lire le modèle de sens (lecture seule)\n\
  --sens-complet            calculer vraiment tous les vecteurs de sens avec le vrai modèle (long)\n\
  --reference FICHIER       référence JSON à comparer (avertissements seulement)\n\
  --ecrire-reference FICHIER  écrire la référence JSON de cette exécution\n\
  --rapport FICHIER         fichier du rapport Markdown\n\
  --garder                  garder les espaces générés\n\
  --aide                    cette aide";

impl Options {
    /// Les options par défaut : deux tailles, dans le dossier temporaire du système.
    fn defaults(home: Option<PathBuf>) -> Self {
        Self {
            sizes: vec![1_000, 10_000],
            work: std::env::temp_dir().join("malorean-mesure-performance.noindex"),
            seed: DEFAULT_SEED,
            passes: Passes {
                quick: 10,
                heavy: 3,
            },
            support: home.map(|home| home.join("Library/Application Support/com.malorean.notes")),
            complete_meaning: false,
            reference: None,
            write_reference: None,
            report: None,
            keep: false,
        }
    }

    /// Lit les options de `args` ; `home` est le dossier personnel (pour le modèle de sens).
    ///
    /// # Errors
    ///
    /// L'aide ou le texte de l'option refusée.
    pub(crate) fn parse(
        args: impl IntoIterator<Item = String>,
        home: Option<PathBuf>,
    ) -> Result<Self, String> {
        let mut options = Self::defaults(home);
        let mut args = args.into_iter();
        while let Some(flag) = args.next() {
            let mut value = |name: &str| {
                args.next()
                    .ok_or_else(|| format!("{name} attend une valeur\n{USAGE}"))
            };
            match flag.as_str() {
                "--tailles" => options.sizes = sizes(&value("--tailles")?)?,
                "--dossier" => options.work = PathBuf::from(value("--dossier")?),
                "--graine" => options.seed = number(&value("--graine")?, "--graine")?,
                "--passes" => options.passes.quick = count(&value("--passes")?, "--passes")?,
                "--passes-longues" => {
                    options.passes.heavy = count(&value("--passes-longues")?, "--passes-longues")?
                }
                "--support" => options.support = Some(PathBuf::from(value("--support")?)),
                "--reference" => options.reference = Some(PathBuf::from(value("--reference")?)),
                "--ecrire-reference" => {
                    options.write_reference = Some(PathBuf::from(value("--ecrire-reference")?))
                }
                "--rapport" => options.report = Some(PathBuf::from(value("--rapport")?)),
                "--sens-complet" => options.complete_meaning = true,
                "--garder" => options.keep = true,
                _ => return Err(USAGE.to_owned()),
            }
        }
        Ok(options)
    }
}

fn number(text: &str, name: &str) -> Result<u64, String> {
    text.parse()
        .map_err(|_| format!("{name} : « {text} » n'est pas un nombre"))
}

fn count(text: &str, name: &str) -> Result<usize, String> {
    match text.parse::<usize>() {
        Ok(n) if n > 0 => Ok(n),
        _ => Err(format!(
            "{name} : « {text} » n'est pas un nombre de passes (1 au moins)"
        )),
    }
}

fn sizes(text: &str) -> Result<Vec<usize>, String> {
    let parsed: Result<Vec<usize>, String> = text
        .split(',')
        .map(|size| match size.trim().parse::<usize>() {
            Ok(n) if n >= 50 => Ok(n),
            _ => Err(format!(
                "--tailles : « {size} » n'est pas une taille (50 notes au moins)"
            )),
        })
        .collect();
    parsed
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(args: &[&str]) -> Result<Options, String> {
        Options::parse(
            args.iter().map(|a| (*a).to_owned()),
            Some(PathBuf::from("/Users/moi")),
        )
    }

    #[test]
    fn the_defaults_measure_one_thousand_and_ten_thousand_notes() {
        let options = parse(&[]).unwrap();
        assert_eq!(options.sizes, [1_000, 10_000]);
        assert_eq!(
            options.passes,
            Passes {
                quick: 10,
                heavy: 3
            }
        );
        assert_eq!(options.seed, DEFAULT_SEED);
        assert!(!options.keep && !options.complete_meaning);
        assert_eq!(
            options.support,
            Some(PathBuf::from(
                "/Users/moi/Library/Application Support/com.malorean.notes"
            ))
        );
    }

    #[test]
    fn every_option_is_read() {
        let options = parse(&[
            "--tailles",
            "100, 200",
            "--dossier",
            "/tmp/x",
            "--graine",
            "5",
            "--passes",
            "4",
            "--passes-longues",
            "2",
            "--support",
            "/s",
            "--reference",
            "r.json",
            "--ecrire-reference",
            "w.json",
            "--rapport",
            "r.md",
            "--sens-complet",
            "--garder",
        ])
        .unwrap();
        assert_eq!(options.sizes, [100, 200]);
        assert_eq!(options.work, PathBuf::from("/tmp/x"));
        assert_eq!(options.seed, 5);
        assert_eq!(options.passes, Passes { quick: 4, heavy: 2 });
        assert_eq!(options.support, Some(PathBuf::from("/s")));
        assert_eq!(options.reference, Some(PathBuf::from("r.json")));
        assert_eq!(options.write_reference, Some(PathBuf::from("w.json")));
        assert_eq!(options.report, Some(PathBuf::from("r.md")));
        assert!(options.complete_meaning && options.keep);
    }

    #[test]
    fn no_home_means_no_default_support_folder() {
        let options = Options::parse(Vec::new(), None).unwrap();
        assert_eq!(options.support, None);
    }

    #[test]
    fn a_bad_option_gives_the_usage() {
        assert_eq!(parse(&["--aide"]).unwrap_err(), USAGE);
        assert_eq!(parse(&["--inconnue"]).unwrap_err(), USAGE);
    }

    #[test]
    fn a_missing_or_bad_value_says_which_option() {
        assert!(
            parse(&["--graine"])
                .unwrap_err()
                .contains("--graine attend une valeur")
        );
        assert!(parse(&["--graine", "x"]).unwrap_err().contains("--graine"));
        assert!(parse(&["--passes", "0"]).unwrap_err().contains("--passes"));
        assert!(
            parse(&["--tailles", "10"])
                .unwrap_err()
                .contains("--tailles")
        );
        assert!(
            parse(&["--tailles", "abc"])
                .unwrap_err()
                .contains("--tailles")
        );
    }
}
