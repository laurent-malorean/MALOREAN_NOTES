//! Les mesures de la recherche par le sens, avec le vrai moteur (le modèle E5 exécuté par
//! `candle`) quand le modèle est sur ce Mac, et les vrais index.
//!
//! Calculer les vecteurs de tout un grand espace prend longtemps : le calcul d'un lot de segments
//! est mesuré en vrai (puis la durée du tout est **calculée**, jamais présentée comme mesurée) ;
//! pour mesurer la recherche, les segments reçoivent des vecteurs **synthétiques** (tirés par la
//! graine, de la dimension du modèle), ce qui ne change rien au coût de la comparaison. Avec
//! l'option du calcul complet, les vecteurs sont ceux du vrai modèle.

use std::ops::ControlFlow;
use std::sync::{Arc, Mutex, PoisonError};

use application::use_cases::{BATCH_SIZE, ComputeMeaning, RelatedNotes, SearchByMeaning};
use application::{Embedder, MeaningError, MeaningModels, ModelState, ProgressListener, SegmentId};
use domain::{MeaningModel, MeaningVector};

use crate::generator::SizeClass;
use crate::random::Random;
use crate::report::format_duration;
use crate::scenarios::Context;
use crate::stack::Stack;
use crate::timing::{Failure, Measurement, Observed, Stopwatch, measure};

/// Les questions posées au moteur de sens.
const QUESTIONS: [&str; 3] = [
    "comment préparer la réunion avec le client",
    "problème de budget sur le projet",
    "idées pour les vacances en montagne",
];
/// Combien de segments on demande à l'index (20 notes voulues, dix segments par note).
const NEAREST_LIMIT: usize = 200;
/// Combien de segments l'on range d'un coup quand on les remplit de vecteurs synthétiques.
const FILL_BATCH: usize = 500;
/// La graine des vecteurs synthétiques.
const SYNTHETIC_SEED: u64 = 7;

/// Les modèles de l'application, gardés en mémoire comme `KeptModels` le fait (le modèle n'est
/// chargé qu'à la première recherche), mais dont les moteurs n'ont aucun seuil de proximité :
/// avec des vecteurs synthétiques, le vrai seuil écarterait tout et la suite de la recherche
/// (notes, extraits, classement) ne serait pas jouée.
#[derive(Debug)]
struct NoFloor<'a> {
    models: &'a dyn MeaningModels,
    kept: Mutex<Option<Arc<dyn Embedder>>>,
}

impl<'a> NoFloor<'a> {
    fn new(models: &'a dyn MeaningModels) -> Self {
        Self {
            models,
            kept: Mutex::new(None),
        }
    }
}

#[derive(Debug)]
struct NoFloorEmbedder(Arc<dyn Embedder>);

impl Embedder for NoFloorEmbedder {
    fn model(&self) -> MeaningModel {
        self.0.model()
    }

    fn embed_segments(&self, segments: &[String]) -> Result<Vec<MeaningVector>, MeaningError> {
        self.0.embed_segments(segments)
    }

    fn embed_query(&self, query: &str) -> Result<MeaningVector, MeaningError> {
        self.0.embed_query(query)
    }
}

impl MeaningModels for NoFloor<'_> {
    fn state(&self, model: MeaningModel) -> ModelState {
        self.models.state(model)
    }

    fn download(
        &self,
        model: MeaningModel,
        progress: ProgressListener<'_>,
    ) -> Result<(), MeaningError> {
        self.models.download(model, progress)
    }

    fn remove(&self, model: MeaningModel) -> Result<(), MeaningError> {
        self.models.remove(model)
    }

    fn open(&self, model: MeaningModel) -> Result<Arc<dyn Embedder>, MeaningError> {
        let mut kept = self.kept.lock().unwrap_or_else(PoisonError::into_inner);
        let embedder = match kept.as_ref() {
            Some(embedder) => Arc::clone(embedder),
            None => {
                let loaded = self.models.open(model)?;
                *kept = Some(Arc::clone(&loaded));
                loaded
            }
        };
        Ok(Arc::new(NoFloorEmbedder(embedder)))
    }
}

/// Ce que donne la série du sens : les mesures et les remarques à écrire sous le tableau.
#[derive(Debug, Default)]
pub(crate) struct MeaningRun {
    /// Les mesures.
    pub(crate) measurements: Vec<Measurement>,
    /// Les remarques : ce qui est calculé et non mesuré, ce qui n'a pas pu l'être.
    pub(crate) remarks: Vec<String>,
}

fn failure(error: impl std::fmt::Display) -> Failure {
    error.to_string()
}

fn synthetic_vector(random: &mut Random, model: MeaningModel) -> Result<MeaningVector, Failure> {
    let values = (0..model.dimensions())
        .map(|_| random.signed_unit())
        .collect();
    MeaningVector::new(values).map_err(failure)
}

/// Remplit de vecteurs synthétiques tous les segments qui n'ont pas de vecteur ; rend leur nombre.
fn fill_with_synthetic_vectors(stack: &Stack, model: MeaningModel) -> Result<usize, Failure> {
    let mut random = Random::new(SYNTHETIC_SEED);
    let mut filled = 0;
    loop {
        let waiting = stack
            .meaning
            .without_vector(model, FILL_BATCH)
            .map_err(failure)?;
        if waiting.is_empty() {
            return Ok(filled);
        }
        let mut given: Vec<(SegmentId, MeaningVector)> = Vec::new();
        for pending in &waiting {
            given.push((pending.id, synthetic_vector(&mut random, model)?));
        }
        stack.meaning.put_vectors(model, &given).map_err(failure)?;
        filled += given.len();
    }
}

/// Le calcul d'un lot de segments par le vrai moteur ; le tout est calculé d'après la médiane.
fn embedding_batches(
    ctx: &Context<'_>,
    stack: &Stack,
    embedder: &dyn Embedder,
    model: MeaningModel,
    run: &mut MeaningRun,
) -> Result<(), Failure> {
    let waiting = stack
        .meaning
        .without_vector(model, BATCH_SIZE * 4)
        .map_err(failure)?;
    let texts: Vec<String> = waiting
        .iter()
        .map(|pending| pending.segment.embedding_text())
        .collect();
    let batches: Vec<Vec<String>> = texts.chunks(BATCH_SIZE).map(<[String]>::to_vec).collect();
    let measured = measure(
        "sens/calcul-d-un-lot",
        &format!("calcul des vecteurs d'un lot de {BATCH_SIZE} segments (vrai modèle)"),
        ctx.passes.heavy,
        &batches,
        |batch| {
            let vectors = embedder.embed_segments(batch).map_err(failure)?;
            Ok(Observed::segments(vectors.len()))
        },
    )?;
    let segments = stack.meaning.status(model).map_err(failure)?.segments;
    if let Some(warm) = measured.warm {
        let lots = segments.div_ceil(BATCH_SIZE);
        let total = warm.median * u32::try_from(lots).unwrap_or(u32::MAX);
        run.remarks.push(format!(
            "calcul de tous les vecteurs de sens ({segments} segments, {lots} lots de {BATCH_SIZE}) : {} d'après la médiane d'un lot chaud, **calculé et non joué en entier**",
            format_duration(total)
        ));
    }
    run.measurements.push(measured);
    Ok(())
}

/// Le chargement du modèle, puis le calcul d'un vecteur par question.
fn loading_and_questions(
    ctx: &Context<'_>,
    models: &dyn MeaningModels,
    model: MeaningModel,
    run: &mut MeaningRun,
) -> Result<Arc<dyn Embedder>, Failure> {
    run.measurements.push(measure(
        "sens/chargement-du-modele",
        "chargement du modèle de sens en mémoire",
        ctx.passes.heavy,
        &[()],
        |()| models.open(model).map(|_| None).map_err(failure),
    )?);
    let embedder = models.open(model).map_err(failure)?;
    run.measurements.push(measure(
        "sens/vecteur-d-une-question",
        "calcul du vecteur d'une question (modèle chargé)",
        ctx.passes.quick,
        &QUESTIONS,
        |question| {
            let vector = embedder.embed_query(question).map_err(failure)?;
            Ok(Observed::results(vector.values().len()))
        },
    )?);
    Ok(embedder)
}

fn nearest(
    ctx: &Context<'_>,
    stack: &Stack,
    model: MeaningModel,
    question: &MeaningVector,
) -> Result<Measurement, Failure> {
    measure(
        "sens/segments-les-plus-proches",
        &format!(
            "recherche des {NEAREST_LIMIT} segments les plus proches (index de sens, vecteurs synthétiques)"
        ),
        ctx.passes.quick,
        &[()],
        |()| {
            let found = stack
                .meaning
                .nearest(model, question, NEAREST_LIMIT)
                .map_err(failure)?;
            Ok(Observed::segments(found.len()))
        },
    )
}

/// Le calcul complet des vecteurs par le vrai modèle, joué en entier et chronométré.
fn compute_everything(
    stack: &Stack,
    models: &dyn MeaningModels,
    model: MeaningModel,
    run: &mut MeaningRun,
) -> Result<(), Failure> {
    let stopwatch = Stopwatch::default();
    let (outcome, took) = stopwatch.time(|| {
        ComputeMeaning::new(&*stack.meaning, &*stack.meaning, models)
            .execute(model, &mut |_| ControlFlow::Continue(()))
    });
    outcome.map_err(failure)?;
    let segments = stack.meaning.status(model).map_err(failure)?.segments;
    run.remarks.push(format!(
        "calcul de tous les vecteurs de sens, joué en entier : {segments} segments en {} (une seule exécution)",
        format_duration(took)
    ));
    Ok(())
}

/// Les recherches : segments les plus proches, puis le parcours complet du cas d'usage.
fn searches(
    ctx: &Context<'_>,
    stack: &Stack,
    models: &dyn MeaningModels,
    embedder: &dyn Embedder,
    model: MeaningModel,
    run: &mut MeaningRun,
) -> Result<(), Failure> {
    let question = embedder.embed_query(QUESTIONS[0]).map_err(failure)?;
    run.measurements
        .push(nearest(ctx, stack, model, &question)?);
    let open_floor = NoFloor::new(models);
    run.measurements.push(measure(
        "sens/recherche-complete",
        "recherche par le sens, parcours complet (question, segments proches, notes, extraits ; seuil de proximité levé)",
        ctx.passes.quick,
        &QUESTIONS,
        |question| {
            let found = SearchByMeaning::new(&*stack.index, &*stack.meaning, &open_floor, model)
                .execute(question, 20)
                .map_err(failure)?;
            Ok(Observed::results(found.len()))
        },
    )?);
    related(ctx, stack, model, run)
}

/// Les notes proches d'une note (le panneau « notes proches »), lues dans l'index de sens.
fn related(
    ctx: &Context<'_>,
    stack: &Stack,
    model: MeaningModel,
    run: &mut MeaningRun,
) -> Result<(), Failure> {
    let paths = crate::scenarios::samples(ctx, SizeClass::Medium)?;
    run.measurements.push(measure(
        "sens/notes-proches",
        "notes proches d'une note (index de sens, vecteurs synthétiques)",
        ctx.passes.quick,
        &paths,
        |path| {
            let notes = RelatedNotes::new(&*stack.index, &*stack.meaning, model)
                .execute(path, 5)
                .map_err(failure)?;
            Ok(Observed::notes(notes.len()))
        },
    )?);
    Ok(())
}

/// Sans modèle sur le Mac : des vecteurs synthétiques et une question synthétique.
fn synthetic_only(
    ctx: &Context<'_>,
    stack: &Stack,
    model: MeaningModel,
    mut run: MeaningRun,
) -> Result<MeaningRun, Failure> {
    let filled = fill_with_synthetic_vectors(stack, model)?;
    run.remarks.push(format!(
        "{filled} segments ont reçu un vecteur synthétique (mise en place, non mesurée)"
    ));
    let question = synthetic_vector(&mut Random::new(SYNTHETIC_SEED + 1), model)?;
    run.measurements
        .push(nearest(ctx, stack, model, &question)?);
    Ok(run)
}

/// La recherche par le sens : voir la documentation du module pour ce qui est mesuré en vrai.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn run(
    ctx: &Context<'_>,
    stack: &Stack,
    models: &dyn MeaningModels,
    complete: bool,
) -> Result<MeaningRun, Failure> {
    let model = MeaningModel::DEFAULT;
    let mut run = MeaningRun::default();
    if models.state(model) == ModelState::NotDownloaded {
        run.remarks.push(format!(
            "le modèle de sens « {} » n'est pas sur ce Mac : seule la recherche sur des vecteurs synthétiques est mesurée, avec une question synthétique",
            model.label()
        ));
        return synthetic_only(ctx, stack, model, run);
    }
    let embedder = loading_and_questions(ctx, models, model, &mut run)?;
    embedding_batches(ctx, stack, &*embedder, model, &mut run)?;
    if complete {
        compute_everything(stack, models, model, &mut run)?;
    } else {
        let filled = fill_with_synthetic_vectors(stack, model)?;
        run.remarks.push(format!(
            "{filled} segments ont reçu un vecteur synthétique (mise en place, non mesurée)"
        ));
    }
    searches(ctx, stack, models, &*embedder, model, &mut run)?;
    Ok(run)
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use application::testing::FakeMeaningModels;

    use super::*;

    /// Des modèles qui comptent combien de fois on les charge.
    #[derive(Debug)]
    struct Counting {
        inner: FakeMeaningModels,
        opened: AtomicUsize,
    }

    impl MeaningModels for Counting {
        fn state(&self, model: MeaningModel) -> ModelState {
            self.inner.state(model)
        }

        fn download(
            &self,
            model: MeaningModel,
            progress: ProgressListener<'_>,
        ) -> Result<(), MeaningError> {
            self.inner.download(model, progress)
        }

        fn remove(&self, model: MeaningModel) -> Result<(), MeaningError> {
            self.inner.remove(model)
        }

        fn open(&self, model: MeaningModel) -> Result<Arc<dyn Embedder>, MeaningError> {
            self.opened.fetch_add(1, Ordering::SeqCst);
            self.inner.open(model)
        }
    }

    #[test]
    fn the_model_is_loaded_once_like_the_application_keeps_it_and_has_no_similarity_floor() {
        let counting = Counting {
            inner: FakeMeaningModels::with(MeaningModel::Small).with_min_similarity(0.8),
            opened: AtomicUsize::new(0),
        };
        let models = NoFloor::new(&counting);
        assert_eq!(models.state(MeaningModel::Small), ModelState::Downloaded);
        let first = models.open(MeaningModel::Small).unwrap();
        let second = models.open(MeaningModel::Small).unwrap();
        assert_eq!(counting.opened.load(Ordering::SeqCst), 1);
        assert!((first.min_similarity() - -1.0).abs() < f32::EPSILON);
        assert_eq!(second.model(), MeaningModel::Small);
        let vector = second.embed_query("bonjour").unwrap();
        assert_eq!(vector.values().len(), 384);
        assert_eq!(second.embed_segments(&["a".to_owned()]).unwrap().len(), 1);
    }

    #[test]
    fn a_model_that_is_not_there_is_refused_and_removing_one_is_forwarded() {
        let counting = Counting {
            inner: FakeMeaningModels::default(),
            opened: AtomicUsize::new(0),
        };
        let models = NoFloor::new(&counting);
        assert_eq!(models.state(MeaningModel::Small), ModelState::NotDownloaded);
        assert!(models.open(MeaningModel::Small).is_err());
        assert!(
            models
                .download(MeaningModel::Small, &mut |_| ControlFlow::Continue(()))
                .is_ok()
        );
        assert_eq!(models.state(MeaningModel::Small), ModelState::Downloaded);
        models.remove(MeaningModel::Small).unwrap();
        assert_eq!(models.state(MeaningModel::Small), ModelState::NotDownloaded);
    }
}
