use super::*;

fn reason_of(health: ComponentHealth) -> &'static str {
    health.reason.id()
}

#[test]
fn components_are_listed_in_display_order_with_distinct_ids() {
    let ids: Vec<&str> = Component::ALL.iter().map(|c| c.id()).collect();
    assert_eq!(
        ids,
        [
            "workspace",
            "notes-index",
            "meaning-search",
            "app-tools",
            "technical-log",
            "preferences"
        ]
    );
}

#[test]
fn status_ids_are_fixed() {
    assert_eq!(HealthStatus::Operational.id(), "operational");
    assert_eq!(HealthStatus::Degraded.id(), "degraded");
    assert_eq!(HealthStatus::Unavailable.id(), "unavailable");
    assert_eq!(HealthStatus::Unknown.id(), "unknown");
}

/// Toutes les raisons, avec leur identifiant et leur état : la liste fermée est épinglée.
const REASONS: [(HealthReason, &str, HealthStatus); 19] = [
    (
        HealthReason::NoWorkspaceOpen,
        "no-workspace-open",
        HealthStatus::Unknown,
    ),
    (
        HealthReason::WorkspaceReadable,
        "workspace-readable",
        HealthStatus::Operational,
    ),
    (
        HealthReason::WorkspaceUnreadable,
        "workspace-unreadable",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::IndexAnswers,
        "index-answers",
        HealthStatus::Operational,
    ),
    (
        HealthReason::IndexToRebuild,
        "index-to-rebuild",
        HealthStatus::Degraded,
    ),
    (
        HealthReason::IndexUnreadable,
        "index-unreadable",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::MeaningModelMissing,
        "meaning-model-missing",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::MeaningReady,
        "meaning-ready",
        HealthStatus::Operational,
    ),
    (
        HealthReason::MeaningVectorsIncomplete,
        "meaning-vectors-incomplete",
        HealthStatus::Degraded,
    ),
    (
        HealthReason::MeaningUnreadable,
        "meaning-unreadable",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::ToolsListening,
        "tools-listening",
        HealthStatus::Operational,
    ),
    (
        HealthReason::ToolsClosed,
        "tools-closed",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::LogWritable,
        "log-writable",
        HealthStatus::Operational,
    ),
    (HealthReason::LogMute, "log-mute", HealthStatus::Unavailable),
    (
        HealthReason::LogFolderUnusable,
        "log-folder-unusable",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::PreferencesReadable,
        "preferences-readable",
        HealthStatus::Operational,
    ),
    (
        HealthReason::PreferencesSetAside,
        "preferences-set-aside",
        HealthStatus::Degraded,
    ),
    (
        HealthReason::PreferencesUnreadable,
        "preferences-unreadable",
        HealthStatus::Unavailable,
    ),
    (
        HealthReason::NotCheckable,
        "not-checkable",
        HealthStatus::Unknown,
    ),
];

#[test]
fn every_reason_has_its_fixed_id_and_status() {
    for (reason, id, status) in REASONS {
        assert_eq!(reason.id(), id);
        assert_eq!(reason.status(), status, "{id}");
    }
}

#[test]
fn only_a_positive_observation_is_operational() {
    let operational: Vec<&str> = REASONS
        .iter()
        .filter(|(_, _, status)| *status == HealthStatus::Operational)
        .map(|(_, id, _)| *id)
        .collect();
    assert_eq!(
        operational,
        [
            "workspace-readable",
            "index-answers",
            "meaning-ready",
            "tools-listening",
            "log-writable",
            "preferences-readable"
        ]
    );
}

#[test]
fn the_status_of_a_component_is_the_one_of_its_reason() {
    let health = workspace_health(Some(true));
    assert_eq!(health.component, Component::Workspace);
    assert_eq!(health.status(), HealthStatus::Operational);
}

#[test]
fn workspace_health_follows_what_was_read() {
    assert_eq!(reason_of(workspace_health(None)), "no-workspace-open");
    assert_eq!(
        reason_of(workspace_health(Some(true))),
        "workspace-readable"
    );
    assert_eq!(
        reason_of(workspace_health(Some(false))),
        "workspace-unreadable"
    );
}

#[test]
fn index_health_follows_what_the_index_said() {
    let behind = Ok(IndexReading { to_rebuild: true });
    let current = Ok(IndexReading { to_rebuild: false });
    assert_eq!(reason_of(index_health(None)), "no-workspace-open");
    assert_eq!(reason_of(index_health(Some(Err(())))), "index-unreadable");
    assert_eq!(reason_of(index_health(Some(behind))), "index-to-rebuild");
    assert_eq!(reason_of(index_health(Some(current))), "index-answers");
    assert_eq!(index_health(None).component, Component::NotesIndex);
}

fn progress(segments: usize, with_vector: usize) -> Option<Result<MeaningProgress, ()>> {
    Some(Ok(MeaningProgress {
        segments,
        with_vector,
    }))
}

#[test]
fn meaning_search_without_its_model_is_unavailable_whatever_the_index() {
    let missing = MeaningModelReading::NotDownloaded;
    assert_eq!(
        reason_of(meaning_health(missing, None)),
        "meaning-model-missing"
    );
    assert_eq!(
        reason_of(meaning_health(missing, progress(4, 4))),
        "meaning-model-missing"
    );
}

#[test]
fn meaning_search_unreadable_beats_every_other_finding() {
    let unreadable = MeaningModelReading::Unreadable;
    assert_eq!(
        reason_of(meaning_health(unreadable, None)),
        "meaning-unreadable"
    );
    assert_eq!(
        reason_of(meaning_health(unreadable, progress(1, 1))),
        "meaning-unreadable"
    );
    assert_eq!(
        reason_of(meaning_health(
            MeaningModelReading::Downloaded,
            Some(Err(()))
        )),
        "meaning-unreadable"
    );
    assert_eq!(
        reason_of(meaning_health(
            MeaningModelReading::NotDownloaded,
            Some(Err(()))
        )),
        "meaning-unreadable"
    );
}

#[test]
fn meaning_search_with_its_model_needs_an_open_workspace_to_be_judged() {
    let downloaded = MeaningModelReading::Downloaded;
    assert_eq!(
        reason_of(meaning_health(downloaded, None)),
        "no-workspace-open"
    );
    assert_eq!(
        meaning_health(downloaded, None).status(),
        HealthStatus::Unknown
    );
}

#[test]
fn meaning_search_is_degraded_while_a_segment_lacks_its_vector() {
    let downloaded = MeaningModelReading::Downloaded;
    assert_eq!(
        reason_of(meaning_health(downloaded, progress(5, 4))),
        "meaning-vectors-incomplete"
    );
    assert_eq!(
        reason_of(meaning_health(downloaded, progress(5, 5))),
        "meaning-ready"
    );
    assert_eq!(
        reason_of(meaning_health(downloaded, progress(0, 0))),
        "meaning-ready"
    );
    assert_eq!(
        meaning_health(downloaded, progress(0, 0)).component,
        Component::MeaningSearch
    );
}

#[test]
fn the_tools_server_is_unknown_without_a_way_to_check_it() {
    assert_eq!(reason_of(tools_health(None)), "not-checkable");
    assert_eq!(
        reason_of(tools_health(Some(ToolsServer::Closed))),
        "tools-closed"
    );
    assert_eq!(
        reason_of(tools_health(Some(ToolsServer::Listening))),
        "tools-listening"
    );
    assert_eq!(tools_health(None).component, Component::AppTools);
}

#[test]
fn the_log_is_unknown_without_a_way_to_check_it() {
    assert_eq!(reason_of(log_health(None)), "not-checkable");
    assert_eq!(reason_of(log_health(Some(LogFolder::Mute))), "log-mute");
    assert_eq!(
        reason_of(log_health(Some(LogFolder::Unusable))),
        "log-folder-unusable"
    );
    assert_eq!(
        reason_of(log_health(Some(LogFolder::Writable))),
        "log-writable"
    );
    assert_eq!(log_health(None).component, Component::TechnicalLog);
}

#[test]
fn preferences_health_follows_what_was_read() {
    assert_eq!(
        reason_of(preferences_health(PreferencesReading::Unreadable)),
        "preferences-unreadable"
    );
    assert_eq!(
        reason_of(preferences_health(PreferencesReading::SetAside)),
        "preferences-set-aside"
    );
    assert_eq!(
        reason_of(preferences_health(PreferencesReading::Readable)),
        "preferences-readable"
    );
    assert_eq!(
        preferences_health(PreferencesReading::Readable).component,
        Component::Preferences
    );
}
