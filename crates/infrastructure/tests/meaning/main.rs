//! Le moteur de sens et les modèles de sens du disque : le calcul sur de tout petits modèles
//! fabriqués par les tests, le téléchargement contre un serveur local (jamais le vrai réseau),
//! et, quand ce Mac a le vrai modèle, le contrat sur lui. Aussi la lecture d'une page web de
//! l'Inbox (fiche 0186), contre un faux serveur local : ce programme est celui qui ouvre des ports
//! locaux ; celui des adaptateurs prouve qu'il n'en ouvre aucun (`local_socket`).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test ; déclaré une fois pour tout ce programme de test, `unwrap` reste refusé dans le code de production (doc/developpement/code.md, « Exceptions aux règles »)"
)]

mod embedder;
mod folder;
mod http_server;
mod real_download;
mod real_kept;
mod real_model;
mod tiny_model;
mod web_pages;
