//! Le rapport : un texte Markdown lisible (conditions, jeu de données, tableau des mesures,
//! remarques), la référence chiffrée (JSON) qu'on peut versionner, et la comparaison à une
//! référence. La comparaison n'est qu'un **avertissement affiché** : jamais un seuil qui refuse
//! quelque chose, le bruit d'une machine partagée donnerait de faux rouges.

use std::collections::HashMap;
use std::time::Duration;

use serde_json::{Value, json};

use crate::dataset::Manifest;
use crate::generator::SizeClass;
use crate::machine::Conditions;
use crate::timing::Measurement;

/// Un écart n'est signalé que s'il dépasse ce rapport ET [`WARNING_MIN_GAP`] : un simple repère
/// d'affichage, pas un budget.
const WARNING_RATIO: f64 = 1.5;
/// L'écart absolu (en millisecondes) sous lequel on ne signale rien : le bruit de la machine.
const WARNING_MIN_GAP: f64 = 5.0;
/// La charge (moyenne sur une minute, par cœur) au-delà de laquelle la série est dite polluée.
const BUSY_LOAD_PER_CORE: f64 = 0.7;

/// Ce que donne la série d'un espace de travail.
#[derive(Debug)]
pub(crate) struct SizeRun {
    /// Le nombre de notes de l'espace.
    pub(crate) notes: usize,
    /// Ce qui a été généré.
    pub(crate) manifest: Manifest,
    /// Le temps de génération des fichiers.
    pub(crate) generation: Duration,
    /// Les mesures.
    pub(crate) measurements: Vec<Measurement>,
    /// Les remarques.
    pub(crate) remarks: Vec<String>,
    /// La charge (une minute) avant et après la série.
    pub(crate) load: (Option<f64>, Option<f64>),
}

/// Une exécution entière du banc.
#[derive(Debug)]
pub(crate) struct Run {
    /// Les conditions.
    pub(crate) conditions: Conditions,
    /// La graine des espaces générés.
    pub(crate) seed: u64,
    /// Une série par taille d'espace.
    pub(crate) sizes: Vec<SizeRun>,
}

/// Une durée lisible : en millisecondes sous la seconde, en secondes au-delà ; virgule décimale.
pub(crate) fn format_duration(duration: Duration) -> String {
    let milliseconds = duration.as_secs_f64() * 1_000.0;
    if milliseconds >= 1_000.0 {
        format!("{} s", decimal(milliseconds / 1_000.0, 2))
    } else {
        format!("{} ms", decimal(milliseconds, 2))
    }
}

/// Un nombre entier avec une espace entre les milliers (`10 000`).
fn thousands(number: usize) -> String {
    let digits = number.to_string();
    let mut grouped = String::new();
    for (position, digit) in digits.chars().enumerate() {
        if position > 0 && (digits.len() - position).is_multiple_of(3) {
            grouped.push(' ');
        }
        grouped.push(digit);
    }
    grouped
}

/// Un décimal à `digits` chiffres après la virgule, écrit à la française.
fn decimal(value: f64, digits: usize) -> String {
    format!("{value:.digits$}").replace('.', ",")
}

fn load_text(load: (Option<f64>, Option<f64>)) -> String {
    let show = |value: Option<f64>| value.map_or_else(|| "?".to_owned(), |v| decimal(v, 1));
    format!("{} → {}", show(load.0), show(load.1))
}

fn conditions_section(run: &Run) -> String {
    let c = &run.conditions;
    let load = c.load.map_or_else(
        || "inconnue".to_owned(),
        |(one, five, fifteen)| {
            format!(
                "{} / {} / {} (1, 5 et 15 minutes)",
                decimal(one, 1),
                decimal(five, 1),
                decimal(fifteen, 1)
            )
        },
    );
    let busiest: Vec<String> = c
        .busiest
        .iter()
        .map(|(percent, name)| format!("{name} {percent:.0} %"))
        .collect();
    format!(
        "## Conditions\n\n- Date : {}\n- Commit : {}{}\n- Machine : {}, {} cœurs, {} Gio\n- Système : {}\n- Outils : {} ; {}\n- Profil de compilation : {}\n- Graine des espaces générés : {}\n- Charge de la machine au départ : {load}\n- Processus les plus gourmands au départ : {}\n\n",
        c.date,
        c.commit,
        if c.dirty {
            " (fichiers modifiés non commités)"
        } else {
            ""
        },
        c.processor,
        c.cores,
        c.memory_gib,
        c.system,
        c.rustc,
        c.cargo,
        c.profile,
        run.seed,
        if busiest.is_empty() {
            "inconnus".to_owned()
        } else {
            busiest.join(", ")
        },
    )
}

const METHOD: &str = "## Méthode\n\n- **Froid** : la première passe sur chaque élément (rien n'est encore chargé par le processus : connexion, cache de la base, notes lues). Le cache de fichiers du système n'est pas vidé (il faudrait les droits de l'administrateur) : le froid dit « premier passage du processus », pas « disque froid ».\n- **Chaud** : toutes les passes suivantes ; médiane, 95e centile (au rang le plus proche : avec moins de vingt mesures, c'est le maximum) et maximum. Jamais de moyenne.\n- Les adaptateurs sont les vrais (disque, index SQLite, historique, préférences) et les cas d'usage ceux de l'application ; le pont Tauri, la conversion pour l'écran et l'affichage ne sont pas dans le chemin mesuré.\n- Une série dont la charge de la machine est élevée est polluée : la refaire.\n\n";

fn dataset_section(size: &SizeRun) -> String {
    let m = &size.manifest;
    let classes: Vec<String> = SizeClass::ALL
        .iter()
        .filter_map(|class| {
            m.classes
                .get(class)
                .map(|inv| format!("{} : {}", class.label(), thousands(inv.count)))
        })
        .collect();
    format!(
        "### Jeu de données\n\n- {} notes ({} CRM avec leurs fiches comprises), {} dossiers de notes, {} pièces jointes\n- Total des notes : {} Ko ; la plus grande : {} Ko\n- Classes de taille : {}\n- Génération des fichiers : {}\n\n",
        thousands(m.notes),
        m.crms,
        thousands(m.folders),
        m.attachments,
        thousands(usize::try_from(m.bytes / 1_000).unwrap_or(usize::MAX)),
        thousands(m.largest.1 / 1_000),
        classes.join(" ; "),
        format_duration(size.generation),
    )
}

fn row(measurement: &Measurement) -> String {
    let observed = measurement.observed.map_or_else(String::new, |o| {
        // Un seul : « 1 résultat », « 1 octet ».
        let unit = if o.value == 1 {
            o.unit.trim_end_matches('s')
        } else {
            o.unit
        };
        format!("{} {unit}", thousands(o.value))
    });
    let (median, p95, max, passes) = match &measurement.warm {
        Some(warm) => (
            format_duration(warm.median),
            format_duration(warm.p95),
            format_duration(warm.max),
            warm.count.to_string(),
        ),
        None => (
            "—".to_owned(),
            "—".to_owned(),
            "—".to_owned(),
            "0".to_owned(),
        ),
    };
    format!(
        "| {} | {} | {median} | {p95} | {max} | {passes} | {observed} | {} |\n",
        measurement.label,
        format_duration(measurement.cold.median),
        load_text(measurement.load),
    )
}

fn table(measurements: &[Measurement]) -> String {
    let mut text = String::from(
        "| Mesure | Froid (médiane) | Chaud : médiane | Chaud : P95 | Chaud : maximum | Mesures chaudes | Constat | Charge (début → fin) |\n|---|---|---|---|---|---|---|---|\n",
    );
    for measurement in measurements {
        text.push_str(&row(measurement));
    }
    text.push('\n');
    text
}

/// Le texte Markdown du rapport, avec les avertissements de la comparaison.
pub(crate) fn markdown(run: &Run, warnings: &[String]) -> String {
    let mut text = format!(
        "# Mesure de performance\n\n{}{METHOD}",
        conditions_section(run)
    );
    for size in &run.sizes {
        text.push_str(&format!("## Espace de {} notes\n\n", thousands(size.notes)));
        text.push_str(&dataset_section(size));
        text.push_str(&format!(
            "Charge de la machine pendant la série : {}.\n\n",
            load_text(size.load)
        ));
        text.push_str(&table(&size.measurements));
        for remark in &size.remarks {
            text.push_str(&format!("- {remark}\n"));
        }
        text.push('\n');
    }
    text.push_str(&warnings_section(warnings));
    text
}

fn warnings_section(warnings: &[String]) -> String {
    if warnings.is_empty() {
        return "## Comparaison à la référence\n\nAucun écart à signaler (ou aucune référence donnée).\n".to_owned();
    }
    let lines: Vec<String> = warnings
        .iter()
        .map(|w| format!("- Avertissement : {w}"))
        .collect();
    format!(
        "## Comparaison à la référence\n\nSimples avertissements, jamais bloquants (machine partagée : refaire la série avant de conclure).\n\n{}\n",
        lines.join("\n")
    )
}

fn millis(duration: Duration) -> f64 {
    duration.as_secs_f64() * 1_000.0
}

/// La figure qui représente une mesure : la médiane chaude, ou la médiane froide sans chaud.
fn typical(measurement: &Measurement) -> Duration {
    measurement
        .warm
        .map_or(measurement.cold.median, |warm| warm.median)
}

/// La référence chiffrée, en JSON, à versionner.
pub(crate) fn reference_json(run: &Run) -> String {
    let mut measures = Vec::new();
    for size in &run.sizes {
        for m in &size.measurements {
            measures.push(json!({
                "taille": size.notes,
                "id": m.id,
                "froid_ms": millis(m.cold.median),
                "mediane_ms": millis(typical(m)),
                "p95_ms": m.warm.map(|w| millis(w.p95)),
                "max_ms": m.warm.map(|w| millis(w.max)),
            }));
        }
    }
    let document = json!({
        "date": run.conditions.date,
        "commit": run.conditions.commit,
        "machine": format!("{}, {} cœurs, {} Gio, {}", run.conditions.processor, run.conditions.cores, run.conditions.memory_gib, run.conditions.system),
        "graine": run.seed,
        "mesures": measures,
    });
    format!(
        "{}\n",
        serde_json::to_string_pretty(&document).unwrap_or_default()
    )
}

/// Les médianes d'une référence, par (taille, identifiant), en millisecondes.
pub(crate) type Reference = HashMap<(usize, String), f64>;

/// Lit une référence écrite par [`reference_json`].
///
/// # Errors
///
/// Le texte de l'erreur si le JSON est illisible ou n'a pas la forme attendue.
pub(crate) fn parse_reference(text: &str) -> Result<Reference, String> {
    let document: Value =
        serde_json::from_str(text).map_err(|e| format!("référence illisible : {e}"))?;
    let measures = document["mesures"]
        .as_array()
        .ok_or("référence : « mesures » manque")?;
    let mut reference = Reference::new();
    for measure in measures {
        let size = measure["taille"]
            .as_u64()
            .and_then(|n| usize::try_from(n).ok());
        let (Some(size), Some(id), Some(median)) =
            (size, measure["id"].as_str(), measure["mediane_ms"].as_f64())
        else {
            return Err("référence : une mesure est incomplète".to_owned());
        };
        reference.insert((size, id.to_owned()), median);
    }
    Ok(reference)
}

/// Les avertissements : une mesure dont la médiane a dépassé [`WARNING_RATIO`] fois celle de la
/// référence (et de plus de [`WARNING_MIN_GAP`] ms), et la charge si elle pollue la série.
pub(crate) fn warnings(run: &Run, reference: &Reference) -> Vec<String> {
    let mut found = Vec::new();
    if let Some((one, _, _)) = run.conditions.load {
        let cores = run.conditions.cores.parse::<f64>().unwrap_or(1.0);
        if one > cores * BUSY_LOAD_PER_CORE {
            found.push(format!(
                "la charge de la machine au départ ({}) est élevée pour {cores:.0} cœurs : les mesures sont probablement polluées",
                decimal(one, 1)
            ));
        }
    }
    for size in &run.sizes {
        for m in &size.measurements {
            let Some(before) = reference.get(&(size.notes, m.id.clone())) else {
                continue;
            };
            let now = millis(typical(m));
            if now > before * WARNING_RATIO && now - before > WARNING_MIN_GAP {
                found.push(format!(
                    "{} ({} notes) : {} contre {} dans la référence (×{})",
                    m.label,
                    thousands(size.notes),
                    format_duration(typical(m)),
                    format_duration(Duration::from_secs_f64(before / 1_000.0)),
                    decimal(now / before, 1)
                ));
            }
        }
    }
    found
}

#[cfg(test)]
#[path = "report_tests.rs"]
mod tests;
