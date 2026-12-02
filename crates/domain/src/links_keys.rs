//! Les liens que porte un contenu, rangés par clé : l'index garde, pour chaque contenu, ce que ses
//! liens écrivent, et retrouve par la clé d'un nom les liens qui peuvent le désigner, sans résoudre
//! tous les liens de l'espace de travail (fiche 0159).
//!
//! La clé d'un nom : ses mots sans majuscule ni accent, séparés par une espace, précédés de
//! `canvas:` pour un canvas. Un lien qui désigne un contenu porte toujours la clé de son nom ; deux
//! contenus de même nom ont la même clé : la clé trouve les candidats, la résolution (la même qu'à
//! l'écran, [`LinkIndex::resolve`]) tranche.

use std::collections::BTreeSet;

use super::{LinkIndex, Target, entry_number_in, linked_targets};
use crate::NotePath;
use crate::crm::action_links;

/// Le début de la clé d'un canvas.
const CANVAS_KEY: &str = "canvas:";

fn key_of_name(words: &[String], canvas: bool) -> String {
    let name = words.join(" ");
    if canvas {
        format!("{CANVAS_KEY}{name}")
    } else {
        name
    }
}

/// Les cibles des liens entre notes que `content` écrit, dans l'ordre : celles de tout son texte
/// pour une note ; pour une action du CRM seulement ses notes liées, sa description et ses
/// commentaires (spécification du CRM, § 12). C'est la seule règle de ce que « lie » un contenu.
#[must_use]
pub fn written_targets(content: &str) -> Vec<String> {
    action_links(content).unwrap_or_else(|| {
        linked_targets(content)
            .into_iter()
            .map(str::to_owned)
            .collect()
    })
}

/// Les clés des noms que la cible `target` d'un lien peut désigner : son nom, le texte entier
/// quand un titre contient un `/`, et le cahier d'un lien vers une entrée (`Cahier#0007`).
#[must_use]
pub fn link_keys(target: &str) -> Vec<String> {
    let mut texts = vec![target];
    if let Some((notebook, _)) = entry_number_in(target) {
        texts.push(notebook);
    }
    let keys: BTreeSet<String> = texts
        .into_iter()
        .flat_map(|text| {
            let parsed = Target::parse(text);
            [
                key_of_name(&parsed.name, parsed.canvas),
                key_of_name(&parsed.whole, parsed.canvas),
            ]
        })
        .collect();
    keys.into_iter().collect()
}

/// Ce que l'index garde des liens de `content` : chaque cible écrite (une fois) avec chacune de ses
/// clés.
#[must_use]
pub fn indexed_links(content: &str) -> Vec<(String, String)> {
    let targets: BTreeSet<String> = written_targets(content).into_iter().collect();
    targets
        .into_iter()
        .flat_map(|target| {
            link_keys(&target)
                .into_iter()
                .map(move |key| (target.clone(), key))
        })
        .collect()
}

impl LinkIndex {
    /// La clé du nom du contenu `path` ; `None` si `path` n'est pas un contenu connu.
    #[must_use]
    pub fn key_of(&self, path: &NotePath) -> Option<String> {
        let entry = self.entries.iter().find(|entry| entry.path == *path)?;
        Some(key_of_name(&entry.name, entry.canvas))
    }
}

#[cfg(test)]
#[path = "links_keys_tests.rs"]
mod tests;
