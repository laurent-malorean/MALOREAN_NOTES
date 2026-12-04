//! L'état des composants et le diagnostic local, vus depuis l'interface (fiche 0169). Tout se fait à
//! la demande ; rien ne s'écrit dans les notes ni ne s'envoie : le diagnostic est un texte que
//! l'interface montre, puis que l'utilisateur enregistre où il veut.

use std::path::Path;
use std::sync::Arc;

use application::use_cases::{BuildDiagnostic, BuildFacts, CheckComponents, OpenSources};
use application::{AppError, HealthProbes};
use domain::diagnostic::diagnostic_file_name;
use domain::export::ExportDestination;

use super::{OpenWorkspaceState, Session};
use crate::{ApiError, AppBuildItem, ComponentHealthItem};

impl Session {
    /// La même session, qui vérifie la prise des outils et le journal technique par `probes`.
    #[must_use]
    pub fn with_health_probes(mut self, probes: Arc<dyn HealthProbes>) -> Self {
        self.probes = Some(probes);
        self
    }

    /// L'espace de travail ouvert, tel que la vérification le lit.
    fn open_sources<'a>(&self, opened: Option<&'a OpenWorkspaceState>) -> Option<OpenSources<'a>> {
        opened.map(|state| OpenSources {
            store: &*state.store,
            index: &*state.index,
            index_to_rebuild: state.indexed.index_to_rebuild(),
            meaning: &*state.meaning,
        })
    }

    /// L'état de chaque composant, vérifié maintenant : rien n'est vérifié en arrière-plan, rien
    /// n'est écrit.
    #[must_use]
    pub fn components_health(&self) -> Vec<ComponentHealthItem> {
        let opened = self.opened().ok();
        CheckComponents::new(
            &*self.preferences,
            &*self.meaning_models,
            self.probes.as_deref(),
            self.open_sources(opened.as_ref()),
        )
        .execute()
        .into_iter()
        .map(ComponentHealthItem::from)
        .collect()
    }

    /// Le texte du diagnostic local : version et commit, état des composants (vérifié maintenant),
    /// réglages non sensibles, extraits récents du journal technique, expurgés.
    #[must_use]
    pub fn diagnostic(&self, build: &AppBuildItem) -> String {
        let opened = self.opened().ok();
        BuildDiagnostic::new(
            &*self.preferences,
            &*self.meaning_models,
            self.probes.as_deref(),
            self.open_sources(opened.as_ref()),
        )
        .execute(BuildFacts {
            version: &build.version,
            commit: build.commit.as_deref(),
            modified: build.modified,
        })
    }

    /// Le nom proposé dans la fenêtre d'enregistrement : `malorean-diagnostic-AAAA-MM-JJ.txt`.
    #[must_use]
    pub fn diagnostic_file_name(&self) -> String {
        diagnostic_file_name(&self.clock.now())
    }

    /// Enregistre `text` au fichier choisi dans la fenêtre d'enregistrement ; rien si l'utilisateur
    /// a annulé. Rend l'emplacement écrit.
    ///
    /// # Errors
    ///
    /// Un [`ApiError`] dont le message dit ce qui a échoué : emplacement invalide, export
    /// indisponible, fichier impossible à écrire.
    pub fn save_diagnostic(
        &self,
        file: Option<&Path>,
        text: &str,
    ) -> Result<Option<String>, ApiError> {
        let Some(file) = file else {
            return Ok(None);
        };
        let exports = self
            .exports
            .as_deref()
            .ok_or_else(ApiError::exports_unavailable)?;
        let location = file
            .to_str()
            .ok_or_else(|| ApiError::unreadable_folder_name(file))?;
        let destination = ExportDestination::parse(location)?;
        exports
            .write_text(&destination, text)
            .map_err(AppError::from)?;
        Ok(Some(destination.location().to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use application::testing::{
        FakeHealthProbes, FakeOpener, FakePreferences, FixedClock, InMemoryExportStore,
        InMemoryNoteStore,
    };
    use domain::Moment;
    use domain::health::ToolsServer;

    use super::*;
    use crate::{ComponentItem, HealthReasonItem, HealthStatusItem};

    fn session() -> Session {
        Session::new(
            Arc::new(FakeOpener::new(Arc::new(InMemoryNoteStore::with_notes(&[
                ("a.md", "# A"),
            ])))),
            Arc::new(FakePreferences::default()),
            Arc::new(FixedClock::at(Moment::new(2026, 12, 4, 9, 5).unwrap())),
        )
    }

    fn build() -> AppBuildItem {
        AppBuildItem::new("1.2.3", Some("0123456789ab"), false)
    }

    fn reason_of(items: &[ComponentHealthItem], component: ComponentItem) -> HealthReasonItem {
        items
            .iter()
            .find(|item| item.component == component)
            .unwrap()
            .reason
    }

    #[test]
    fn without_a_workspace_nor_probes_what_cannot_be_seen_is_unknown() {
        let items = session().components_health();
        assert_eq!(items.len(), 6);
        assert_eq!(
            reason_of(&items, ComponentItem::Workspace),
            HealthReasonItem::NoWorkspaceOpen
        );
        assert_eq!(
            reason_of(&items, ComponentItem::AppTools),
            HealthReasonItem::NotCheckable
        );
        assert_eq!(items[0].status, HealthStatusItem::Unknown);
    }

    #[test]
    fn an_open_workspace_and_probes_give_operational_components() {
        let session = session().with_health_probes(Arc::new(FakeHealthProbes::default()));
        session.add_workspace("Notes", "/Users/moi/Notes").unwrap();
        let items = session.components_health();
        assert_eq!(
            reason_of(&items, ComponentItem::Workspace),
            HealthReasonItem::WorkspaceReadable
        );
        assert_eq!(
            reason_of(&items, ComponentItem::NotesIndex),
            HealthReasonItem::IndexAnswers
        );
        assert_eq!(
            reason_of(&items, ComponentItem::AppTools),
            HealthReasonItem::ToolsListening
        );
        assert_eq!(
            reason_of(&items, ComponentItem::TechnicalLog),
            HealthReasonItem::LogWritable
        );
    }

    #[test]
    fn the_probes_are_asked_again_at_every_check() {
        let probes = Arc::new(FakeHealthProbes::default().with_tools(ToolsServer::Closed));
        let session = session().with_health_probes(probes);
        assert_eq!(
            reason_of(&session.components_health(), ComponentItem::AppTools),
            HealthReasonItem::ToolsClosed
        );
    }

    #[test]
    fn the_diagnostic_names_the_build_and_the_components() {
        let text = session().diagnostic(&build());
        assert!(text.contains("version: 1.2.3\n"));
        assert!(text.contains("commit: 0123456789ab\n"));
        assert!(text.contains("  workspace: unknown (no-workspace-open)\n"));
    }

    #[test]
    fn the_proposed_file_name_carries_the_day_of_the_clock() {
        assert_eq!(
            session().diagnostic_file_name(),
            "malorean-diagnostic-2026-12-04.txt"
        );
    }

    #[test]
    fn nothing_is_written_when_the_user_cancels() {
        let exports = Arc::new(InMemoryExportStore::default());
        let session = session().with_exports(exports.clone());
        assert_eq!(session.save_diagnostic(None, "texte").unwrap(), None);
        assert_eq!(exports.file("/Users/moi/Documents/d.txt"), None);
    }

    #[test]
    fn the_diagnostic_is_written_where_the_user_chose() {
        let exports = Arc::new(InMemoryExportStore::default());
        let session = session().with_exports(exports.clone());
        let saved = session
            .save_diagnostic(Some(Path::new("/Users/moi/Documents/d.txt")), "texte")
            .unwrap();
        assert_eq!(saved.as_deref(), Some("/Users/moi/Documents/d.txt"));
        assert_eq!(
            exports.file("/Users/moi/Documents/d.txt"),
            Some(b"texte".to_vec())
        );
    }

    #[test]
    fn saving_without_exports_or_to_a_bad_location_says_so() {
        let without = session().save_diagnostic(Some(Path::new("/Users/moi/d.txt")), "x");
        assert!(without.is_err());
        let session = session().with_exports(Arc::new(InMemoryExportStore::default()));
        assert!(
            session
                .save_diagnostic(Some(Path::new("pas-un-chemin-complet")), "x")
                .is_err()
        );
    }
}
