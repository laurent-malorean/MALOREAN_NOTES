//! Les mesures de l'espace de travail : ouverture, listes, lecture et enregistrement d'une note,
//! recherche par les mots, indexation (initiale, incrémentale, reconstruction). Chaque mesure
//! passe par les mêmes cas d'usage que l'application (crates/application/src/use_cases/) et
//! les vrais adaptateurs ; seuls le pont Tauri et l'écran ne sont pas dans le chemin.

use std::fs::{self, File};
use std::time::{Duration, UNIX_EPOCH};

use application::use_cases::{
    CountNotesByFolder, CreateNote, LinkChoices, ListAllNotes, ListNotes, ListTaggedNotes,
    ListTags, NoteLinks, ReadNote, RebuildIndex, RefreshIndex, SaveNote, SearchNotes,
};
use domain::search::SearchQuery;
use domain::{Fingerprint, Folder, NoteOrder, NotePath};
use infrastructure::SystemClock;

use crate::dataset::Manifest;
use crate::generator::SizeClass;
use crate::stack::{Place, Stack};
use crate::timing::{Failure, Measurement, Observed, Passes, measure, measure_prepared};
use crate::vocabulary::{ABSENT_WORD, COMMON_WORD, RARE_WORD, UNCOMMON_WORD};

/// Ce qu'une mesure doit savoir de l'espace de travail.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Context<'a> {
    /// Où il est.
    pub(crate) place: &'a Place,
    /// Ce qu'on y a généré.
    pub(crate) manifest: &'a Manifest,
    /// Le nombre de passes.
    pub(crate) passes: Passes,
}

fn failure(error: impl std::fmt::Display) -> Failure {
    error.to_string()
}

/// L'indexation initiale : l'espace de travail s'ouvre sans index et l'indexe en entier (les
/// segments du sens compris, pas leurs vecteurs). L'index est oublié avant chaque passe.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté la mesure.
pub(crate) fn initial_indexing(ctx: &Context<'_>) -> Result<Measurement, Failure> {
    measure_prepared(
        "indexation/initiale",
        "indexation initiale (ouverture sans index)",
        ctx.passes.heavy,
        &[()],
        |()| ctx.place.forget_index(),
        |()| {
            ctx.place
                .open()
                .map(|_| Observed::notes(ctx.manifest.notes))
        },
    )
}

/// L'ouverture de l'espace de travail quand l'index est à jour : fichiers, index, historique,
/// gestes, mise à jour (qui compare les dates et tailles de toutes les notes).
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté la mesure.
pub(crate) fn opening(ctx: &Context<'_>) -> Result<Measurement, Failure> {
    measure(
        "ouverture/index-a-jour",
        "ouverture de l'espace de travail (index à jour)",
        ctx.passes.quick,
        &[()],
        |()| {
            ctx.place
                .open()
                .map(|_| Observed::notes(ctx.manifest.notes))
        },
    )
}

/// Le dossier le plus peuplé (hors racine) et le nombre de ses notes.
fn busiest_folder(stack: &Stack) -> Result<Option<(Folder, usize)>, Failure> {
    let counts = CountNotesByFolder::new(&*stack.index)
        .execute()
        .map_err(failure)?;
    let busiest = counts
        .into_iter()
        .filter(|(folder, _)| !folder.is_empty())
        .max_by_key(|(_, count)| *count);
    busiest
        .map(|(folder, count)| Ok((Folder::parse(&folder).map_err(failure)?, count)))
        .transpose()
}

/// La liste du dossier `folder` (la racine, ou le dossier le plus peuplé).
fn folder_listing(
    ctx: &Context<'_>,
    stack: &Stack,
    (key, label): (&str, &str),
    folder: &Folder,
) -> Result<Measurement, Failure> {
    measure(key, label, ctx.passes.quick, &[()], |()| {
        let notes = ListNotes::new(&*stack.index)
            .execute(folder, NoteOrder::Modified)
            .map_err(failure)?;
        Ok(Observed::notes(notes.len()))
    })
}

/// Les listes qui ne dépendent d'aucun dossier : tout l'espace, les dossiers, les étiquettes.
fn workspace_listings(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let index = &*stack.index;
    let passes = ctx.passes.quick;
    let all = measure(
        "liste/toutes-les-notes",
        "liste de toutes les notes",
        passes,
        &[()],
        |()| {
            let notes = ListAllNotes::new(index).execute().map_err(failure)?;
            Ok(Observed::notes(notes.len()))
        },
    )?;
    let by_folder = measure(
        "liste/compte-par-dossier",
        "nombre de notes par dossier",
        passes,
        &[()],
        |()| {
            let counts = CountNotesByFolder::new(index).execute().map_err(failure)?;
            Ok(Observed::results(counts.len()))
        },
    )?;
    let tags = measure(
        "liste/etiquettes",
        "liste des étiquettes",
        passes,
        &[()],
        |()| {
            let tags = ListTags::new(index).execute().map_err(failure)?;
            Ok(Observed::results(tags.len()))
        },
    )?;
    let tagged = measure(
        "liste/une-etiquette",
        "notes d'une étiquette fréquente",
        passes,
        &[()],
        |()| {
            let notes = ListTaggedNotes::new(index)
                .execute(COMMON_WORD, NoteOrder::Modified)
                .map_err(failure)?;
            Ok(Observed::notes(notes.len()))
        },
    )?;
    Ok(vec![all, by_folder, tags, tagged])
}

/// Les listes que montre l'écran : la racine, un dossier, tout l'espace, les étiquettes.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn listings(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let root = ("liste/racine", "liste de la racine");
    let mut found = vec![folder_listing(ctx, stack, root, &Folder::root())?];
    found.extend(workspace_listings(ctx, stack)?);
    if let Some((folder, _)) = busiest_folder(stack)? {
        let busiest = ("liste/dossier-peuple", "liste du dossier le plus peuplé");
        found.push(folder_listing(ctx, stack, busiest, &folder)?);
    }
    Ok(found)
}

/// Les notes d'essai d'une classe de taille, comme chemins de note.
pub(crate) fn samples(ctx: &Context<'_>, class: SizeClass) -> Result<Vec<NotePath>, Failure> {
    ctx.manifest
        .classes
        .get(&class)
        .map(|inventory| {
            inventory
                .samples
                .iter()
                .map(|path| NotePath::parse(path).map_err(failure))
                .collect()
        })
        .unwrap_or_else(|| Ok(Vec::new()))
}

/// L'ouverture d'une note, par classe de taille : le froid est la première lecture de chaque note.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn reading(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let mut found = Vec::new();
    for class in SizeClass::ALL {
        let paths = samples(ctx, class)?;
        if paths.is_empty() {
            continue;
        }
        found.push(measure(
            &format!("ouverture-d-une-note/{}", class.key()),
            &format!("ouverture d'une note {}", class.label()),
            ctx.passes.quick,
            &paths,
            |path| {
                let note = ReadNote::new(&*stack.store)
                    .execute(path)
                    .map_err(failure)?;
                Ok(Observed::bytes(note.content.len()))
            },
        )?);
    }
    Ok(found)
}

/// L'enregistrement d'une note, par classe de taille : la note, son historique et l'index suivent.
/// Chaque enregistrement ajoute une ligne à la note.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn saving(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let clock = SystemClock;
    let mut found = Vec::new();
    for class in SizeClass::ALL {
        let mut notes = Vec::new();
        for path in samples(ctx, class)? {
            let content = ReadNote::new(&*stack.store)
                .execute(&path)
                .map_err(failure)?
                .content;
            let known = Fingerprint::of(&content);
            notes.push((path, content, known));
        }
        let items: Vec<usize> = (0..notes.len()).collect();
        let mut saved = 0;
        found.push(measure(
            &format!("enregistrement-d-une-note/{}", class.key()),
            &format!("enregistrement d'une note {}", class.label()),
            ctx.passes.quick,
            &items,
            |position| {
                saved += 1;
                let (path, content, known) = &mut notes[*position];
                content.push_str(&format!("\nLigne ajoutée {saved}.\n"));
                let outcome = SaveNote::new(&*stack.store, &clock)
                    .execute(path, content, known)
                    .map_err(failure)?;
                *known = outcome.fingerprint;
                Ok(Observed::bytes(content.len()))
            },
        )?);
    }
    Ok(found)
}

/// Les recherches par les mots : (identifiant, texte cherché, description).
const QUERIES: [(&str, &str, &str); 6] = [
    (
        "mot-frequent",
        COMMON_WORD,
        "un mot présent dans une grande part des notes",
    ),
    (
        "mot-peu-frequent",
        UNCOMMON_WORD,
        "un mot présent dans une note sur cent",
    ),
    (
        "mot-rare",
        RARE_WORD,
        "un mot présent dans une note sur mille",
    ),
    ("deux-mots", "projet budget", "deux mots fréquents"),
    (
        "mot-court",
        "du",
        "un mot de deux lettres (comparé au texte, sans trigramme)",
    ),
    ("mot-absent", ABSENT_WORD, "un mot absent"),
];

/// La recherche textuelle de chaque requête de [`QUERIES`] : le froid est la première exécution.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn searching(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let mut found = Vec::new();
    for (key, text, description) in QUERIES {
        let query = SearchQuery::parse(text).ok_or_else(|| format!("requête vide : {key}"))?;
        found.push(measure(
            &format!("recherche-textuelle/{key}"),
            &format!("recherche textuelle « {text} » ({description})"),
            ctx.passes.quick,
            &[()],
            |()| {
                let results = SearchNotes::new(&*stack.index)
                    .execute(&query, NoteOrder::Modified)
                    .map_err(failure)?;
                Ok(Observed::results(results.len()))
            },
        )?);
    }
    Ok(found)
}

/// La date de modification d'un fichier changé à la main, pour que son relevé ne soit pas celui
/// que l'index connaît.
fn touched(counter: u64) -> std::time::SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_800_000_000 + counter)
}

/// L'indexation incrémentale (une note changée hors de l'application, puis la mise à jour que fait
/// la surveillance) et la mise à jour sans aucun changement (ce que coûte la seule comparaison).
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn incremental(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let changed = samples(ctx, SizeClass::Medium)?
        .into_iter()
        .next()
        .ok_or_else(|| "aucune note moyenne à modifier".to_owned())?;
    let file = ctx.place.workspace.join(changed.to_path());
    let mut counter = 0;
    let one = measure_prepared(
        "indexation/incrementale-une-note",
        "indexation incrémentale (une note changée hors de l'application)",
        ctx.passes.quick,
        &[()],
        |()| {
            counter += 1;
            let mut text = fs::read_to_string(&file).map_err(failure)?;
            text.push_str(&format!("\nChangement extérieur {counter}.\n"));
            fs::write(&file, text).map_err(failure)?;
            File::options()
                .write(true)
                .open(&file)
                .map_err(failure)?
                .set_modified(touched(counter))
                .map_err(failure)
        },
        |()| {
            RefreshIndex::new(&*stack.files, &*stack.index)
                .execute()
                .map_err(failure)?;
            Ok(None)
        },
    )?;
    let none = measure(
        "indexation/mise-a-jour-sans-changement",
        "mise à jour de l'index sans aucun changement",
        ctx.passes.quick,
        &[()],
        |()| {
            RefreshIndex::new(&*stack.files, &*stack.index)
                .execute()
                .map_err(failure)?;
            Ok(None)
        },
    )?;
    Ok(vec![one, none])
}

/// La reconstruction de l'index (« Reconstruire l'index » des réglages) : il oublie tout puis
/// relit chaque note.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté la mesure.
pub(crate) fn rebuilding(ctx: &Context<'_>, stack: &Stack) -> Result<Measurement, Failure> {
    measure(
        "indexation/reconstruction",
        "reconstruction de l'index",
        ctx.passes.heavy,
        &[()],
        |()| {
            RebuildIndex::new(&*stack.files, &*stack.index)
                .execute()
                .map_err(failure)?;
            Ok(Observed::notes(ctx.manifest.notes))
        },
    )
}

/// Les liens entrants d'une note (`NoteLinks::backlinks`) : l'écran les demande à chaque ouverture
/// et à chaque enregistrement d'une note. Avant la fiche 0159, le cas d'usage relisait toutes les
/// notes de l'espace de travail à chaque demande ; il lit maintenant les liens gardés par l'index.
/// Mesuré sur les notes moyennes d'essai.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté la mesure.
pub(crate) fn backlinks(ctx: &Context<'_>, stack: &Stack) -> Result<Measurement, Failure> {
    let paths = samples(ctx, SizeClass::Medium)?;
    measure(
        "liens-entrants",
        "liens entrants d'une note (demandés à chaque ouverture et chaque enregistrement)",
        ctx.passes.quick,
        &paths,
        |path| {
            let linking = NoteLinks::new(&*stack.store, &*stack.index)
                .backlinks(path)
                .map_err(failure)?;
            Ok(Observed::results(linking.len()))
        },
    )
}

/// Le menu des liens (`[[` tapé dans une note) : tout ce qu'un lien peut désigner, lu dans l'index.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté la mesure.
pub(crate) fn link_menu(ctx: &Context<'_>, stack: &Stack) -> Result<Measurement, Failure> {
    measure(
        "menu-des-liens",
        "menu des liens (tout ce qu'un lien peut désigner)",
        ctx.passes.quick,
        &[()],
        |()| {
            Ok(Observed::results(
                LinkChoices::new(&*stack.index)
                    .contents()
                    .map_err(failure)?
                    .len(),
            ))
        },
    )
}

/// La création d'une note neuve, à la racine puis dans le dossier le plus peuplé : le titre doit
/// être unique dans le dossier, donc ses notes sont lues.
///
/// # Errors
///
/// Le texte de l'erreur qui a arrêté une mesure.
pub(crate) fn creating(ctx: &Context<'_>, stack: &Stack) -> Result<Vec<Measurement>, Failure> {
    let mut places = vec![("a-la-racine", "à la racine", Folder::root())];
    if let Some((folder, _)) = busiest_folder(stack)? {
        places.push((
            "dans-le-dossier-le-plus-peuple",
            "dans le dossier le plus peuplé",
            folder,
        ));
    }
    places
        .into_iter()
        .map(|(key, label, folder)| {
            measure(
                &format!("creation-d-une-note/{key}"),
                &format!("création d'une note neuve {label}"),
                ctx.passes.quick,
                &[()],
                |()| {
                    CreateNote::new(&*stack.store)
                        .execute(&folder)
                        .map_err(failure)?;
                    Ok(None)
                },
            )
        })
        .collect()
}
