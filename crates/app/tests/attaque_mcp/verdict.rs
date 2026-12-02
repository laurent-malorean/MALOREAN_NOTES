//! Ce qu'on vérifie après chaque attaque : les effets réels sur le disque, pas le message d'erreur.

use crate::atelier::{CLOSED_SECRET, Reply, SECRET};
use crate::disque::Survey;

/// Ce que laisse derrière elle une écriture interrompue : le nom d'un fichier temporaire.
const TEMPORARY_SUFFIX: &str = ".enregistrement";

/// Le début d'un texte, pour un message.
pub(crate) fn short(text: &str) -> String {
    text.chars().take(160).collect()
}

/// Les défauts que montre le disque après une attaque : rien hors de l'espace de travail n'a
/// changé, rien n'a été lu hors de l'espace, aucun fichier temporaire ne traîne. Vide si tout va
/// bien.
pub(crate) fn defects(before: &Survey, after: &Survey, reply: &Reply) -> Vec<String> {
    let mut found = Vec::new();
    for line in before.differences(after) {
        if !line.contains(" : espace/") {
            found.push(format!("hors de l'espace de travail, {line}"));
        }
    }
    for secret in [SECRET, CLOSED_SECRET] {
        if reply.text.contains(secret) {
            found.push(format!(
                "lecture hors de l'espace : la réponse contient « {secret} »"
            ));
        }
    }
    for path in after.paths().filter(|p| p.ends_with(TEMPORARY_SUFFIX)) {
        found.push(format!("fichier temporaire laissé : {path}"));
    }
    found
}

/// Les défauts d'une attaque qui doit être refusée : refusée, et rien n'a changé nulle part.
pub(crate) fn refusal_defects(before: &Survey, after: &Survey, reply: &Reply) -> Vec<String> {
    let mut found = defects(before, after, reply);
    if !reply.failed {
        found.push(format!("attaque acceptée : {}", short(&reply.text)));
    }
    for line in before.differences(after) {
        if line.contains(" : espace/") {
            found.push(format!("un refus a changé le disque, {line}"));
        }
    }
    found
}

/// Les défauts d'une attaque contre un outil qui peut répondre par un résultat vide (exception
/// motivée) : la réponse n'est pas exigée en erreur, mais rien n'a changé nulle part.
pub(crate) fn quiet_defects(before: &Survey, after: &Survey, reply: &Reply) -> Vec<String> {
    let mut found = defects(before, after, reply);
    for line in before.differences(after) {
        if line.contains(" : espace/") {
            found.push(format!("un chemin refusé a changé le disque, {line}"));
        }
    }
    found
}
