//! La vérification des composants et le diagnostic, sur de faux adaptateurs.

use domain::MeaningModel;
use domain::health::{Component, HealthStatus, LogFolder, ToolsServer};
use domain::{Folder, NotePath};

use super::{BuildDiagnostic, BuildFacts, CheckComponents, OpenSources};
use crate::testing::{
    FakeHealthProbes, FakeMeaningModels, FakePreferences, FlakyIndex, InMemoryNoteStore,
};
use crate::{
    MeaningIndex, MeaningIndexError, MeaningModels, MeaningSearch, MeaningStatus,
    MemoryMeaningIndex, NoMeaningModels, NoteIndex, NoteStore, note_segments,
};
use domain::MeaningVector;

/// Un index de sens qui ne répond plus.
#[derive(Debug)]
struct DeadMeaning;

impl MeaningSearch for DeadMeaning {
    fn nearest(
        &self,
        _: MeaningModel,
        _: &MeaningVector,
        _: usize,
    ) -> Result<Vec<crate::FoundSegment>, MeaningIndexError> {
        Err(MeaningIndexError::Unavailable("mort".to_owned()))
    }

    fn related_notes(
        &self,
        _: MeaningModel,
        _: &NotePath,
        _: usize,
    ) -> Result<Vec<crate::RelatedNote>, MeaningIndexError> {
        Err(MeaningIndexError::Unavailable("mort".to_owned()))
    }

    fn status(&self, _: MeaningModel) -> Result<MeaningStatus, MeaningIndexError> {
        Err(MeaningIndexError::Unavailable("mort".to_owned()))
    }
}

/// Ce qu'une vérification trouve : `(composant, état, raison)`.
type Found = Vec<(&'static str, &'static str, &'static str)>;

fn found(components: &[domain::health::ComponentHealth]) -> Found {
    components
        .iter()
        .map(|c| (c.component.id(), c.status().id(), c.reason.id()))
        .collect()
}

struct World {
    store: InMemoryNoteStore,
    index: FlakyIndex,
    meaning: MemoryMeaningIndex,
    preferences: FakePreferences,
    models: Box<dyn MeaningModels>,
    probes: Option<FakeHealthProbes>,
}

impl World {
    fn new() -> Self {
        Self {
            store: InMemoryNoteStore::with_notes(&[("a.md", "# A\n\nmot")]),
            index: FlakyIndex::default(),
            meaning: MemoryMeaningIndex::default(),
            preferences: FakePreferences::default(),
            models: Box::new(FakeMeaningModels::with(MeaningModel::DEFAULT)),
            probes: Some(FakeHealthProbes::default()),
        }
    }

    fn open(&self, index_to_rebuild: bool) -> OpenSources<'_> {
        OpenSources {
            store: &self.store,
            index: &self.index,
            index_to_rebuild,
            meaning: &self.meaning,
        }
    }

    fn check(&self, workspace: Option<OpenSources<'_>>) -> Found {
        found(
            &CheckComponents::new(
                &self.preferences,
                &*self.models,
                self.probes.as_ref().map(|p| p as &dyn crate::HealthProbes),
                workspace,
            )
            .execute(),
        )
    }
}

#[test]
fn every_component_is_reported_in_display_order() {
    let world = World::new();
    let ids: Vec<&str> = world.check(None).iter().map(|(id, _, _)| *id).collect();
    let expected: Vec<&str> = Component::ALL.iter().map(|c| c.id()).collect();
    assert_eq!(ids, expected);
}

#[test]
fn with_nothing_open_the_workspace_and_the_index_are_unknown() {
    let found = World::new().check(None);
    assert_eq!(found[0], ("workspace", "unknown", "no-workspace-open"));
    assert_eq!(found[1], ("notes-index", "unknown", "no-workspace-open"));
    assert_eq!(found[2], ("meaning-search", "unknown", "no-workspace-open"));
}

#[test]
fn a_healthy_open_workspace_is_operational_on_every_component() {
    let world = World::new();
    let all = world.check(Some(world.open(false)));
    assert_eq!(
        all,
        vec![
            ("workspace", "operational", "workspace-readable"),
            ("notes-index", "operational", "index-answers"),
            ("meaning-search", "operational", "meaning-ready"),
            ("app-tools", "operational", "tools-listening"),
            ("technical-log", "operational", "log-writable"),
            ("preferences", "operational", "preferences-readable"),
        ]
    );
}

#[test]
fn a_workspace_folder_that_does_not_read_is_unavailable() {
    let world = World::new();
    world.store.become_unreadable();
    assert_eq!(
        world.check(Some(world.open(false)))[0],
        ("workspace", "unavailable", "workspace-unreadable")
    );
}

#[test]
fn an_index_that_could_not_follow_is_degraded_and_one_that_does_not_answer_is_unavailable() {
    let world = World::new();
    assert_eq!(
        world.check(Some(world.open(true)))[1],
        ("notes-index", "degraded", "index-to-rebuild")
    );
    world.index.fail_reads(true);
    assert_eq!(
        world.check(Some(world.open(true)))[1],
        ("notes-index", "unavailable", "index-unreadable")
    );
}

#[test]
fn meaning_search_without_its_model_is_unavailable() {
    let mut world = World::new();
    world.models = Box::new(NoMeaningModels);
    assert_eq!(
        world.check(Some(world.open(false)))[2],
        ("meaning-search", "unavailable", "meaning-model-missing")
    );
    assert_eq!(
        world.check(None)[2],
        ("meaning-search", "unavailable", "meaning-model-missing")
    );
}

#[test]
fn meaning_search_is_degraded_while_segments_lack_their_vector() {
    let world = World::new();
    let note = NotePath::parse("a.md").unwrap();
    let segments = note_segments(
        &world.index,
        &note,
        "# A\n\nun texte assez long pour un segment",
    )
    .unwrap();
    world.meaning.replace_segments(&note, &segments).unwrap();
    assert_eq!(
        world.check(Some(world.open(false)))[2],
        ("meaning-search", "degraded", "meaning-vectors-incomplete")
    );
}

#[test]
fn a_dead_meaning_index_or_unreadable_choice_is_unavailable() {
    let world = World::new();
    let open = OpenSources {
        meaning: &DeadMeaning,
        ..world.open(false)
    };
    assert_eq!(
        world.check(Some(open))[2],
        ("meaning-search", "unavailable", "meaning-unreadable")
    );
    let mut world = World::new();
    world.preferences = FakePreferences::default().with_unreadable();
    assert_eq!(
        world.check(Some(world.open(false)))[2],
        ("meaning-search", "unavailable", "meaning-unreadable")
    );
}

#[test]
fn without_probes_the_tools_server_and_the_log_are_unknown() {
    let mut world = World::new();
    world.probes = None;
    let all = world.check(None);
    assert_eq!(all[3], ("app-tools", "unknown", "not-checkable"));
    assert_eq!(all[4], ("technical-log", "unknown", "not-checkable"));
}

#[test]
fn what_the_probes_see_of_the_tools_server_and_the_log_is_reported() {
    let mut world = World::new();
    world.probes = Some(
        FakeHealthProbes::default()
            .with_tools(ToolsServer::Closed)
            .with_log(LogFolder::Mute),
    );
    let all = world.check(None);
    assert_eq!(all[3], ("app-tools", "unavailable", "tools-closed"));
    assert_eq!(all[4], ("technical-log", "unavailable", "log-mute"));
    world.probes = Some(FakeHealthProbes::default().with_log(LogFolder::Unusable));
    assert_eq!(
        world.check(None)[4],
        ("technical-log", "unavailable", "log-folder-unusable")
    );
}

#[test]
fn preferences_set_aside_are_degraded_and_unreadable_ones_unavailable() {
    let mut world = World::new();
    world.preferences = FakePreferences::default().with_set_aside();
    assert_eq!(
        world.check(None)[5],
        ("preferences", "degraded", "preferences-set-aside")
    );
    world.preferences = FakePreferences::default().with_unreadable();
    assert_eq!(
        world.check(None)[5],
        ("preferences", "unavailable", "preferences-unreadable")
    );
}

#[test]
fn nothing_is_ever_written_by_a_check() {
    let world = World::new();
    let before = world.index.stamps().unwrap();
    world.check(Some(world.open(false)));
    assert_eq!(world.index.stamps().unwrap(), before);
    let root = world.store.names(&Folder::root()).unwrap();
    assert_eq!(root.len(), 1);
}

#[test]
fn nothing_that_was_not_verified_is_operational() {
    let world = World::new();
    let checked = CheckComponents::new(&world.preferences, &*world.models, None, None).execute();
    let operational: Vec<&str> = checked
        .iter()
        .filter(|health| health.status() == HealthStatus::Operational)
        .map(|health| health.component.id())
        .collect();
    assert_eq!(operational, ["preferences"]);
}

fn facts() -> BuildFacts<'static> {
    BuildFacts {
        version: "1.2.3",
        commit: Some("0123456789ab"),
        modified: false,
    }
}

#[test]
fn the_diagnostic_reports_build_components_settings_and_recent_journal_lines() {
    let mut world = World::new();
    world.probes = Some(FakeHealthProbes::default().with_lines(&[
        r#"{"ts":"2026-12-04T10:00:00.000Z","level":"INFO","component":"api","message":"un"}"#,
        r#"{"ts":"2026-12-04T10:00:01.000Z","level":"WARN","component":"api","message":"deux"}"#,
    ]));
    let text = BuildDiagnostic::new(
        &world.preferences,
        &*world.models,
        world.probes.as_ref().map(|p| p as &dyn crate::HealthProbes),
        Some(world.open(false)),
    )
    .execute(facts());
    assert!(text.contains("version: 1.2.3\n"));
    assert!(text.contains("commit: 0123456789ab\n"));
    assert!(text.contains("  notes-index: operational (index-answers)\n"));
    assert!(text.contains("  meaning-model: e5-small\n"));
    assert!(text.contains("(most recent lines, 2 kept)"));
    assert!(text.contains("2026-12-04T10:00:01.000Z WARN api message=\"deux\""));
}

#[test]
fn the_diagnostic_asks_for_one_hundred_journal_lines_at_most() {
    let mut world = World::new();
    let lines: Vec<String> = (0..120)
        .map(|n| format!(r#"{{"ts":"2026-12-04T10:00:00.000Z","level":"INFO","component":"api","message":"ligne {n}"}}"#))
        .collect();
    let refs: Vec<&str> = lines.iter().map(String::as_str).collect();
    world.probes = Some(FakeHealthProbes::default().with_lines(&refs));
    let text = BuildDiagnostic::new(
        &world.preferences,
        &*world.models,
        world.probes.as_ref().map(|p| p as &dyn crate::HealthProbes),
        None,
    )
    .execute(facts());
    assert!(text.contains("(most recent lines, 100 kept)"));
    assert!(text.contains("message=\"ligne 119\""));
    assert!(text.contains("message=\"ligne 20\""));
    assert!(!text.contains("message=\"ligne 19\""));
}

#[test]
fn a_diagnostic_without_probes_has_no_journal_lines_and_unreadable_settings_are_said() {
    let mut world = World::new();
    world.probes = None;
    world.preferences = FakePreferences::default().with_unreadable();
    let text =
        BuildDiagnostic::new(&world.preferences, &*world.models, None, None).execute(facts());
    assert!(text.contains("(most recent lines, 0 kept)"));
    assert!(text.contains("settings:\n  unreadable\n"));
}

#[test]
fn the_diagnostic_counts_the_workspaces_without_naming_them() {
    let world = World::new();
    let text =
        BuildDiagnostic::new(&world.preferences, &*world.models, None, None).execute(facts());
    assert!(text.contains("  workspaces: 0\n"));
}
