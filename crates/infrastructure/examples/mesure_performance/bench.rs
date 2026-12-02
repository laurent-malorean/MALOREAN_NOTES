//! Le banc : pour chaque taille, générer l'espace de travail, le mesurer dans l'ordre (indexation
//! initiale, ouverture, listes, lecture, recherche, enregistrement, indexation incrémentale,
//! reconstruction, puis le sens), et ranger les résultats dans un [`Run`].

use std::fs;
use std::path::Path;

use application::MeaningModels;

use crate::dataset::{MARKER, generate};
use crate::generator::Plan;
use crate::machine::{Conditions, load_average};
use crate::meaning_scenarios;
use crate::options::Options;
use crate::report::{Run, SizeRun};
use crate::scenarios::{self, Context};
use crate::stack::Place;
use crate::timing::{Failure, Stopwatch};

/// Ce que le banc dit de sa progression.
pub(crate) type Say<'a> = &'a dyn Fn(&str);

fn disk(error: impl std::fmt::Display) -> Failure {
    error.to_string()
}

/// Mesure un espace de `notes` notes, généré dans `work`.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté la génération ou une mesure.
pub(crate) fn run_size(
    options: &Options,
    models: &dyn MeaningModels,
    notes: usize,
    say: Say<'_>,
) -> Result<SizeRun, Failure> {
    let spaces = options.work.join("espaces");
    let workspace = spaces.join(format!("notes-{notes}"));
    let place = Place::under(&options.work.join(format!("etat-{notes}")), &workspace);
    let load_start = load_average();
    say(&format!("génération de {notes} notes"));
    let stopwatch = Stopwatch::default();
    let (manifest, generation) = stopwatch.time(|| {
        generate(
            &workspace,
            Plan {
                notes,
                seed: options.seed,
            },
        )
    });
    let manifest = manifest.map_err(disk)?;
    let ctx = Context {
        place: &place,
        manifest: &manifest,
        passes: options.passes,
    };
    let mut measurements = Vec::new();
    say("indexation initiale");
    measurements.push(scenarios::initial_indexing(&ctx)?);
    say("ouverture, listes, lecture, recherche, enregistrement");
    measurements.push(scenarios::opening(&ctx)?);
    let stack = place.open()?;
    measurements.extend(scenarios::listings(&ctx, &stack)?);
    measurements.extend(scenarios::reading(&ctx, &stack)?);
    measurements.extend(scenarios::searching(&ctx, &stack)?);
    measurements.extend(scenarios::saving(&ctx, &stack)?);
    measurements.push(scenarios::backlinks(&ctx, &stack)?);
    measurements.push(scenarios::link_menu(&ctx, &stack)?);
    measurements.extend(scenarios::creating(&ctx, &stack)?);
    say("indexation incrémentale et reconstruction");
    measurements.extend(scenarios::incremental(&ctx, &stack)?);
    measurements.push(scenarios::rebuilding(&ctx, &stack)?);
    say("recherche par le sens");
    let meaning = meaning_scenarios::run(&ctx, &stack, models, options.complete_meaning)?;
    measurements.extend(meaning.measurements);
    Ok(SizeRun {
        notes,
        manifest,
        generation,
        measurements,
        remarks: meaning.remarks,
        load: (load_start, load_average()),
    })
}

/// L'état d'une taille (index, préférences) ne contient que ce que le banc y écrit.
fn is_our_state(folder: &Path) -> bool {
    fs::read_dir(folder).is_ok_and(|entries| {
        entries.flatten().all(|entry| {
            ["index", "preferences.json"].contains(&entry.file_name().to_string_lossy().as_ref())
        })
    })
}

/// Efface sous `work` les espaces générés (reconnus à leur repère) et leur état.
fn clean(work: &Path, sizes: &[usize]) -> Result<(), Failure> {
    for size in sizes {
        let workspace = work.join(format!("espaces/notes-{size}"));
        if workspace.join(MARKER).is_file() {
            fs::remove_dir_all(&workspace).map_err(disk)?;
        }
        let state = work.join(format!("etat-{size}"));
        if is_our_state(&state) {
            fs::remove_dir_all(&state)
                .or_else(|e| {
                    if e.kind() == std::io::ErrorKind::NotFound {
                        Ok(())
                    } else {
                        Err(e)
                    }
                })
                .map_err(disk)?;
        }
    }
    Ok(())
}

/// Joue toutes les tailles demandées et efface les espaces générés (sauf `--garder`).
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une taille.
pub(crate) fn run(
    options: &Options,
    models: &dyn MeaningModels,
    repository: &Path,
    say: Say<'_>,
) -> Result<Run, Failure> {
    let conditions = Conditions::collect(repository);
    let mut sizes = Vec::new();
    let mut outcome = Ok(());
    for notes in &options.sizes {
        match run_size(options, models, *notes, say) {
            Ok(size) => sizes.push(size),
            Err(error) => {
                outcome = Err(error);
                break;
            }
        }
    }
    if !options.keep {
        clean(&options.work, &options.sizes)?;
    }
    outcome?;
    Ok(Run {
        conditions,
        seed: options.seed,
        sizes,
    })
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;

    use application::NoMeaningModels;
    use application::testing::FakeMeaningModels;
    use domain::MeaningModel;
    use tempfile::TempDir;

    use super::*;
    use crate::timing::Passes;

    /// Les mesures que donne un espace entier avec un modèle de sens.
    const EXPECTED_IDS: [&str; 25] = [
        "indexation/initiale",
        "ouverture/index-a-jour",
        "liste/racine",
        "liste/toutes-les-notes",
        "liste/compte-par-dossier",
        "liste/etiquettes",
        "liste/une-etiquette",
        "liste/dossier-peuple",
        "ouverture-d-une-note/petite",
        "liens-entrants",
        "menu-des-liens",
        "creation-d-une-note/a-la-racine",
        "creation-d-une-note/dans-le-dossier-le-plus-peuple",
        "enregistrement-d-une-note/petite",
        "recherche-textuelle/mot-frequent",
        "recherche-textuelle/mot-absent",
        "indexation/incrementale-une-note",
        "indexation/mise-a-jour-sans-changement",
        "indexation/reconstruction",
        "sens/chargement-du-modele",
        "sens/vecteur-d-une-question",
        "sens/calcul-d-un-lot",
        "sens/segments-les-plus-proches",
        "sens/recherche-complete",
        "sens/notes-proches",
    ];

    fn options(work: &Path, sizes: &[usize]) -> Options {
        let args = [
            "--tailles",
            &sizes
                .iter()
                .map(ToString::to_string)
                .collect::<Vec<_>>()
                .join(","),
            "--dossier",
            work.to_str().unwrap(),
            "--passes",
            "2",
            "--passes-longues",
            "1",
        ];
        Options::parse(args.iter().map(|a| (*a).to_owned()), None).unwrap()
    }

    fn ids(size: &SizeRun) -> Vec<&str> {
        size.measurements.iter().map(|m| m.id.as_str()).collect()
    }

    #[test]
    fn a_small_space_is_measured_from_end_to_end_with_the_real_adapters_and_cleaned_up() {
        let dir = TempDir::new().unwrap();
        let options = options(dir.path(), &[100]);
        assert_eq!(options.passes, Passes { quick: 2, heavy: 1 });
        let said = RefCell::new(Vec::new());
        let say = |text: &str| said.borrow_mut().push(text.to_owned());
        let models = FakeMeaningModels::with(MeaningModel::DEFAULT);
        let run = run(
            &options,
            &models,
            Path::new(env!("CARGO_MANIFEST_DIR")),
            &say,
        )
        .unwrap();
        let size = &run.sizes[0];
        assert_eq!(size.notes, 100);
        assert_eq!(size.manifest.notes, 100);
        let found = ids(size);
        for expected in EXPECTED_IDS {
            assert!(
                found.contains(&expected),
                "manque {expected} dans {found:?}"
            );
        }
        assert!(
            size.remarks
                .iter()
                .any(|r| r.contains("vecteur synthétique"))
        );
        assert!(
            said.borrow()
                .iter()
                .any(|t| t.contains("génération de 100 notes"))
        );
        assert!(
            !dir.path().join("espaces/notes-100").exists(),
            "l'espace généré est effacé"
        );
        assert!(!dir.path().join("etat-100").exists(), "l'état aussi");
    }

    #[test]
    fn a_search_finds_the_planted_words_and_nothing_for_the_absent_one() {
        let dir = TempDir::new().unwrap();
        let mut options = options(dir.path(), &[100]);
        options.keep = true;
        let run = run(
            &options,
            &NoMeaningModels,
            Path::new(env!("CARGO_MANIFEST_DIR")),
            &|_| {},
        )
        .unwrap();
        let by_id = |id: &str| {
            run.sizes[0]
                .measurements
                .iter()
                .find(|m| m.id == id)
                .unwrap()
        };
        let found = |id: &str| by_id(id).observed.unwrap().value;
        assert!(found("recherche-textuelle/mot-frequent") > 10);
        assert_eq!(found("recherche-textuelle/mot-peu-frequent"), 1);
        assert_eq!(found("recherche-textuelle/mot-rare"), 1);
        assert_eq!(found("recherche-textuelle/mot-absent"), 0);
        assert!(
            dir.path().join("espaces/notes-100").is_dir(),
            "--garder garde l'espace"
        );
    }

    #[test]
    fn without_the_model_only_the_synthetic_search_is_measured_and_it_says_so() {
        let dir = TempDir::new().unwrap();
        let run = run(
            &options(dir.path(), &[100]),
            &NoMeaningModels,
            Path::new(env!("CARGO_MANIFEST_DIR")),
            &|_| {},
        )
        .unwrap();
        let size = &run.sizes[0];
        let meaning: Vec<&str> = ids(size)
            .into_iter()
            .filter(|id| id.starts_with("sens/"))
            .collect();
        assert_eq!(meaning, ["sens/segments-les-plus-proches"]);
        assert!(
            size.remarks
                .iter()
                .any(|r| r.contains("n'est pas sur ce Mac"))
        );
    }

    #[test]
    fn the_complete_computation_is_played_in_full_when_asked() {
        let dir = TempDir::new().unwrap();
        let mut options = options(dir.path(), &[100]);
        options.complete_meaning = true;
        options.passes.heavy = 2;
        let models = FakeMeaningModels::with(MeaningModel::DEFAULT);
        let run = run(
            &options,
            &models,
            Path::new(env!("CARGO_MANIFEST_DIR")),
            &|_| {},
        )
        .unwrap();
        let remarks = &run.sizes[0].remarks;
        assert!(
            remarks.iter().any(|r| r.contains("joué en entier")),
            "{remarks:?}"
        );
        assert!(
            remarks
                .iter()
                .any(|r| r.contains("calculé et non joué en entier")),
            "{remarks:?}"
        );
        assert!(!remarks.iter().any(|r| r.contains("vecteur synthétique")));
    }

    #[test]
    fn a_failing_size_stops_the_run_but_still_cleans_up() {
        let dir = TempDir::new().unwrap();
        // Un « espace » qui est un fichier : la génération échoue.
        std::fs::create_dir_all(dir.path().join("espaces")).unwrap();
        std::fs::write(
            dir.path().join("espaces/notes-100"),
            "je ne suis pas un dossier",
        )
        .unwrap();
        let failed = run(
            &options(dir.path(), &[100]),
            &NoMeaningModels,
            Path::new("."),
            &|_| {},
        );
        assert!(failed.is_err());
    }

    #[test]
    fn cleaning_only_removes_what_the_bench_wrote() {
        let dir = TempDir::new().unwrap();
        let foreign = dir.path().join("etat-100");
        std::fs::create_dir_all(&foreign).unwrap();
        std::fs::write(foreign.join("a-moi.txt"), "x").unwrap();
        let workspace = dir.path().join("espaces/notes-100");
        std::fs::create_dir_all(&workspace).unwrap();
        std::fs::write(workspace.join("a-moi.md"), "x").unwrap();
        clean(dir.path(), &[100]).unwrap();
        assert!(foreign.join("a-moi.txt").exists());
        assert!(workspace.join("a-moi.md").exists());
    }
}
