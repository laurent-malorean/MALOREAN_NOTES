//! Les essais d'attaque du serveur MCP (fiche 0156) : une IA, même malveillante ou trompée par un
//! texte piégé, ne contourne pas les règles de l'application. Chaque essai lance l'attaque par le
//! protocole MCP d'une IA branchée contre la vraie session de l'application (vrais adaptateurs)
//! sur un dossier temporaire isolé, et vérifie les effets réels sur le disque.
//!
//! Un seul programme de test pour toute la crate (doc/developpement/code.md, « Peu de programmes
//! de test par crate ») ; un module par sujet.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test ; déclaré une fois pour tout ce programme de test, `unwrap` reste refusé dans le code de production (doc/developpement/code.md, « Exceptions aux règles »)"
)]

mod arguments;
mod atelier;
mod bords;
mod champs;
mod charges;
mod chemins;
mod concordance;
mod disque;
mod espaces;
mod exceptions;
mod exports;
mod fiches;
mod fidelite;
mod liens;
mod noms;
mod types;
mod verdict;
mod verrou;
