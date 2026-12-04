//! Un faux de ce que la vérification demande au Mac (voir `HealthProbes`).

use domain::health::{LogFolder, ToolsServer};

use crate::HealthProbes;

/// Un Mac qui répond ce qu'on lui a fait dire.
#[derive(Debug, Clone)]
pub struct FakeHealthProbes {
    tools: ToolsServer,
    log: LogFolder,
    lines: Vec<String>,
}

impl Default for FakeHealthProbes {
    fn default() -> Self {
        Self {
            tools: ToolsServer::Listening,
            log: LogFolder::Writable,
            lines: Vec::new(),
        }
    }
}

impl FakeHealthProbes {
    /// Le même Mac, dont la prise des outils est dans cet état.
    #[must_use]
    pub fn with_tools(self, tools: ToolsServer) -> Self {
        Self { tools, ..self }
    }

    /// Le même Mac, dont le dossier du journal est dans cet état.
    #[must_use]
    pub fn with_log(self, log: LogFolder) -> Self {
        Self { log, ..self }
    }

    /// Le même Mac, dont le journal contient ces lignes (des plus anciennes aux plus récentes).
    #[must_use]
    pub fn with_lines(self, lines: &[&str]) -> Self {
        Self {
            lines: lines.iter().map(|line| (*line).to_owned()).collect(),
            ..self
        }
    }
}

impl HealthProbes for FakeHealthProbes {
    fn tools_server(&self) -> ToolsServer {
        self.tools
    }

    fn technical_log(&self) -> LogFolder {
        self.log
    }

    fn recent_log_lines(&self, count: usize) -> Vec<String> {
        let skipped = self.lines.len().saturating_sub(count);
        self.lines[skipped..].to_vec()
    }
}
