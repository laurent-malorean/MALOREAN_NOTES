//! Ce que la vérification de l'état des composants (fiche 0169) demande au Mac et que l'application
//! ne peut pas voir elle-même : la prise des outils des IA, le dossier du journal technique, les
//! lignes récentes du journal. Rien ici n'écrit, rien n'a d'effet sur les notes.

use std::fmt::Debug;

use domain::health::{LogFolder, ToolsServer};

/// Ce qui regarde, sur demande, le Mac et les fichiers de l'application.
pub trait HealthProbes: Send + Sync + Debug {
    /// La prise des outils des IA répond-elle ? Une connexion y est tentée puis lâchée aussitôt,
    /// sans rien envoyer.
    fn tools_server(&self) -> ToolsServer;

    /// Le dossier du journal technique existe-t-il, peut-il être écrit ? Rien n'y est écrit.
    fn technical_log(&self) -> LogFolder;

    /// Les `count` dernières lignes du journal technique, des plus anciennes aux plus récentes,
    /// telles qu'écrites ; aucune si le journal est muet ou illisible.
    fn recent_log_lines(&self, count: usize) -> Vec<String>;
}
