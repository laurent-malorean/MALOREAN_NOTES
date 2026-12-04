//! Ce que la vérification de l'état des composants demande au Mac (fiche 0169) : la prise des
//! outils des IA, le dossier du journal technique, ses lignes récentes. Tout se lit à la demande ;
//! rien n'est écrit, aucun fil ne surveille.

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::sync::OnceLock;

use application::HealthProbes;
use domain::health::{LogFolder, ToolsServer};

use crate::TechnicalLog;

/// Le bit d'écriture du propriétaire d'un dossier : le journal est écrit par son propriétaire.
const OWNER_WRITE: u32 = 0o200;

/// Les vérifications du vrai Mac.
#[derive(Debug)]
pub struct SystemProbes {
    log: TechnicalLog,
    tools_socket: OnceLock<PathBuf>,
}

impl SystemProbes {
    /// Les vérifications, sur ce journal ; la prise des outils n'est pas encore ouverte.
    #[must_use]
    pub fn new(log: TechnicalLog) -> Self {
        Self {
            log,
            tools_socket: OnceLock::new(),
        }
    }

    /// Dit où la prise des outils des IA a été ouverte, une fois pour toutes (elle ne l'est qu'après
    /// la session, qui a besoin de ces vérifications).
    pub fn tools_socket_opened(&self, path: PathBuf) {
        // Une seule ouverture au lancement ; une seconde serait une erreur de l'assemblage.
        self.tools_socket.set(path).unwrap_or_default();
    }
}

impl HealthProbes for SystemProbes {
    fn tools_server(&self) -> ToolsServer {
        let Some(path) = self.tools_socket.get() else {
            return ToolsServer::Closed;
        };
        // Une connexion lâchée aussitôt : la prise l'accepte, ne reçoit aucune ligne, ne répond rien.
        match UnixStream::connect(path) {
            Ok(_) => ToolsServer::Listening,
            Err(_) => ToolsServer::Closed,
        }
    }

    fn technical_log(&self) -> LogFolder {
        let Some(folder) = self.log.folder() else {
            return LogFolder::Mute;
        };
        let writable = fs::metadata(&folder)
            .is_ok_and(|meta| meta.is_dir() && meta.permissions().mode() & OWNER_WRITE != 0);
        if writable {
            LogFolder::Writable
        } else {
            LogFolder::Unusable
        }
    }

    fn recent_log_lines(&self, count: usize) -> Vec<String> {
        self.log.recent_lines(count)
    }
}
