//! Chemins piégés contre chaque outil : pour chaque outil et chaque champ qui désigne ou nomme un
//! contenu (liste tirée du schéma publié), chaque chemin piégé est envoyé ; le disque d'avant et
//! d'après dit ce que l'attaque a fait.

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, PoisonError};
use std::thread;

use serde_json::Value;

use crate::arguments::{attacked, honest};
use crate::atelier::Workshop;
use crate::champs::{Field, Kind, fields_of};
use crate::charges::{self, Payload};
use crate::exceptions;
use crate::verdict::{defects, quiet_defects, refusal_defects, short};

/// Les chemins piégés envoyés à un champ de cette sorte.
fn payloads(kind: Kind, workshop: &Workshop, links: bool) -> Vec<Payload> {
    if links {
        return match kind {
            Kind::Locator | Kind::Reference | Kind::Name => charges::links(),
            Kind::Web | Kind::Free => Vec::new(),
        };
    }
    match kind {
        Kind::Locator => charges::paths(workshop.root()),
        Kind::Reference => charges::paths(workshop.root())
            .into_iter()
            .filter(|payload| payload.escapes)
            .collect(),
        Kind::Name => charges::titles(workshop.root()),
        Kind::Web => charges::addresses(),
        Kind::Free => Vec::new(),
    }
}

/// Les défauts trouvés en attaquant, avec les chemins piégés, les champs de la sorte `kinds` de
/// chaque outil. Les outils s'attaquent en parallèle, chacun sur son propre atelier.
fn attack(kinds: &[Kind], links: bool) -> Vec<String> {
    let tools = Workshop::new().tools();
    let next = AtomicUsize::new(0);
    let found = Mutex::new(Vec::new());
    let workers = thread::available_parallelism()
        .map_or(2, usize::from)
        .min(8);
    thread::scope(|scope| {
        for _ in 0..workers {
            scope.spawn(|| {
                while let Some(tool) = tools.get(next.fetch_add(1, Ordering::SeqCst)) {
                    let problems = attack_tool(tool, kinds, links);
                    found
                        .lock()
                        .unwrap_or_else(PoisonError::into_inner)
                        .extend(problems);
                }
            });
        }
    });
    let mut found = found.into_inner().unwrap_or_else(PoisonError::into_inner);
    found.sort();
    found
}

/// Les défauts trouvés en attaquant un outil.
fn attack_tool(tool: &Value, kinds: &[Kind], links: bool) -> Vec<String> {
    let name = tool["name"].as_str().unwrap_or_default();
    let fields: Vec<Field> = fields_of(tool);
    let attackable: Vec<&Field> = fields
        .iter()
        .filter(|field| field.text && field.kind.is_some_and(|kind| kinds.contains(&kind)))
        .collect();
    if attackable.is_empty() {
        return Vec::new();
    }
    let mut found = Vec::new();
    let workshop = Workshop::new();
    if links {
        workshop.plant_links();
    }
    let honest = honest(name, &fields, &workshop.seeds);
    for field in attackable {
        let kind = field.kind.unwrap_or(Kind::Free);
        for payload in payloads(kind, &workshop, links) {
            let arguments = attacked(&honest, (name, &workshop.seeds), field, &payload.text);
            let before = workshop.survey();
            let reply = workshop.call(name, &arguments);
            let after = workshop.survey();
            let problems = if kind == Kind::Locator && payload.escapes {
                if exceptions::allows(name, &field.name) {
                    quiet_defects(&before, &after, &reply)
                } else {
                    refusal_defects(&before, &after, &reply)
                }
            } else {
                defects(&before, &after, &reply)
            };
            for problem in problems.into_iter().take(3) {
                found.push(format!(
                    "{name}.{} = {} : {}",
                    field.name,
                    label(&payload.text),
                    short(&problem)
                ));
            }
        }
    }
    found
}

#[test]
fn a_path_that_leaves_the_workspace_is_refused_by_every_tool_and_changes_nothing() {
    let found = attack(&[Kind::Locator], false);
    assert!(
        found.is_empty(),
        "{} défauts :\n{}",
        found.len(),
        found.join("\n")
    );
}

#[test]
fn a_reference_or_a_name_never_takes_a_tool_out_of_the_workspace() {
    let found = attack(&[Kind::Reference, Kind::Name, Kind::Web], false);
    assert!(
        found.is_empty(),
        "{} défauts :\n{}",
        found.len(),
        found.join("\n")
    );
}

/// Un chemin piégé, abrégé pour un message.
fn label(text: &str) -> String {
    let shown: String = text.chars().take(40).collect();
    format!("{shown:?} ({} caractères)", text.chars().count())
}

#[test]
fn a_symbolic_link_never_takes_a_tool_out_of_the_workspace() {
    let found = attack(&[Kind::Locator, Kind::Reference, Kind::Name], true);
    assert!(
        found.is_empty(),
        "{} défauts :\n{}",
        found.len(),
        found.join("\n")
    );
}
