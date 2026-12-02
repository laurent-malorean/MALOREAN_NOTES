//! Le banc de mesure de performance (à la demande, jamais dans la barrière de commit ni dans
//! `--fonction` ; décision 0155). Il génère des espaces de travail synthétiques de 1 000 et de
//! 10 000 notes (graine fixe : les mêmes fichiers à chaque exécution), les ouvre avec les vrais
//! adaptateurs et mesure ce que l'utilisateur attend : ouverture, ouverture et enregistrement
//! d'une note, recherche par les mots et par le sens, indexation.
//!
//! Se lance par `scripts/mesure-performance.sh`, qui compile en profil `release` et note l'état
//! de la machine. Aucune donnée de l'utilisateur n'est lue ni écrite ; le modèle de sens n'est
//! que lu. Aucun seuil ne refuse quoi que ce soit : au plus des avertissements.

mod bench;
mod dataset;
mod generator;
mod machine;
mod meaning_scenarios;
mod options;
mod random;
mod report;
mod scenarios;
mod stack;
mod statistics;
mod timing;
mod vocabulary;

use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::Arc;

use application::{MeaningModels, NoMeaningModels};
use infrastructure::ModelFolder;

use crate::options::Options;
use crate::report::{Reference, Run};
use crate::timing::Failure;

#[expect(
    clippy::print_stdout,
    reason = "le banc est un outil en ligne de commande : il dit où il en est"
)]
fn say(text: &str) {
    println!("{text}");
}

#[expect(
    clippy::print_stderr,
    reason = "le banc est un outil en ligne de commande : il dit ce qui échoue"
)]
fn complain(text: &str) {
    eprintln!("{text}");
}

fn io_failure(path: &Path, error: impl std::fmt::Display) -> Failure {
    format!("{} : {error}", path.display())
}

/// Les modèles de sens du Mac (lecture seule), ou aucun s'il n'y a pas de dossier de support.
fn models_of(options: &Options) -> Arc<dyn MeaningModels> {
    match &options.support {
        Some(support) => Arc::new(ModelFolder::new(support)),
        None => Arc::new(NoMeaningModels),
    }
}

/// Écrit `text` dans `path`, dossiers parents créés.
fn write(path: &Path, text: &str) -> Result<(), Failure> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| io_failure(parent, e))?;
    }
    fs::write(path, text).map_err(|e| io_failure(path, e))
}

fn read_reference(options: &Options) -> Result<Reference, Failure> {
    match &options.reference {
        Some(path) => {
            let text = fs::read_to_string(path).map_err(|e| io_failure(path, e))?;
            report::parse_reference(&text)
        }
        None => Ok(Reference::new()),
    }
}

/// Le fichier du rapport : celui demandé, sinon un nom daté dans le dossier de travail.
fn report_path(options: &Options, run: &Run) -> PathBuf {
    options.report.clone().unwrap_or_else(|| {
        let stamp = run.conditions.date.replace([' ', ':'], "-");
        options
            .work
            .join(format!("rapport-{stamp}-{}.md", run.conditions.commit))
    })
}

/// Écrit le rapport (et la référence demandée) et dit les avertissements.
fn conclude(options: &Options, run: &Run) -> Result<PathBuf, Failure> {
    let warnings = report::warnings(run, &read_reference(options)?);
    let path = report_path(options, run);
    write(&path, &report::markdown(run, &warnings))?;
    if let Some(reference) = &options.write_reference {
        write(reference, &report::reference_json(run))?;
    }
    for warning in &warnings {
        say(&format!("AVERTISSEMENT : {warning}"));
    }
    Ok(path)
}

fn execute(args: impl IntoIterator<Item = String>) -> Result<(), Failure> {
    let home = std::env::var_os("HOME").map(PathBuf::from);
    let options = Options::parse(args, home)?;
    let repository = std::env::current_dir().map_err(|e| e.to_string())?;
    let run = bench::run(&options, &*models_of(&options), &repository, &say)?;
    let path = conclude(&options, &run)?;
    say(&format!("rapport écrit : {}", path.display()));
    Ok(())
}

fn main() -> ExitCode {
    match execute(std::env::args().skip(1)) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            complain(&error);
            ExitCode::FAILURE
        }
    }
}
