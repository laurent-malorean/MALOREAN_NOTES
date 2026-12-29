//! Pont entre l'interface et Rust : une commande Tauri par intention.
//! Lit la requête, appelle un cas d'usage, met la réponse en forme. Aucune règle métier.

pub mod commands;
mod dto;
mod error;
#[cfg(test)]
mod error_catalog_tests;
#[cfg(target_os = "macos")]
mod pdf;
// Jamais livré : seulement pour tester l'api sous Linux (fiche 0184).
#[cfg(not(target_os = "macos"))]
#[path = "pdf_outside_macos.rs"]
mod pdf;
mod session;

pub use dto::{
    ActionKindItem, ActionPersonItem, Agenda12CellItem, Agenda12ClosedItem, Agenda12ClosingItem,
    Agenda12EndItem, Agenda12EventChangeItem, Agenda12EventDetailItem, Agenda12EventItem,
    Agenda12Item, Agenda12LayoutItem, Agenda12LineItem, AgentStateItem, AiWorkspaceItem,
    AnnotatedPassageItem, AnnotationItem, AnnotationOutcomeItem, AnnotationRefusalItem,
    AnnotationTargetItem, AnnotationTextChangeItem, AnnotationsItem, AppBuildItem, AppMenu,
    AppToolItem, AppWarningsItem, AssistantStatus, AttachedFile, BodyChangeItem, CanvasArrowItem,
    CanvasCardItem, CanvasExtraItem, CanvasFileItem, CanvasItem, ChecklistEntryItem, ChecklistItem,
    ChosenFolder, ClaudeEventItem, ClaudeModelItem, ClaudeStatusItem, CodexEffortItem,
    CodexModelItem, CodexStatusItem, CodexTurnSettingsItem, ColumnItem, CommentItem,
    CompanyChoiceItem, ComponentHealthItem, ComponentItem, ConnectionInfo, ConnectionKeyItem,
    ContentTypeItem, CountryItem, CrmActionChangeItem, CrmActionDraftItem, CrmActionItem,
    CrmCompanyChangeItem, CrmCompanyItem, CrmFiltersItem, CrmItem, CrmPersonChangeItem,
    CrmPersonItem, CrmProjectChangeItem, CrmProjectItem, DifferenceItem, DifferenceKind,
    EffortItem, EntryItem, ExcerptPartItem, ExportFile, ExportFormatItem, FavoritesNoteItem,
    FolderCountItem, HealthReasonItem, HealthStatusItem, InOrOutDraftItem, InOrOutItem,
    InOrOutKindItem, InOutItem, InOutMonthItem, InOutPeriodItem, InOutSettingsItem, InOutSizeItem,
    InOutTallyItem, InOutUnreadableItem, InOutWeightsItem, InboxItemItem, InboxKindItem,
    InboxSettingsItem, InboxUnreadableItem, InboxViewItem, InboxWeekItem, IndexOverviewItem,
    LinkResolutionItem, LinkableItem, LinkingNoteItem, McpServerItem, McpServersItem,
    MeaningOverviewItem, MeaningProgressItem, MeaningSearchItem, MeaningUseItem, MenuEntryItem,
    MenuRoleItem, MindMapDropItem, MindMapEditItem, MindMapGestureItem, MindMapItem, MindNodeItem,
    ModelDownloadItem, ModelOverviewItem, NoDataItem, NoteContent, NoteListItem, NoteOrderItem,
    NoteTrashed, PassageItem, PlaceItem, PlacementItem, ProposalItem, RemovedLineItem,
    ReportingSettingsItem, SaveResult, SavedNote, SearchResultItem, ServerStateItem,
    StageChangeItem, StandardItem, TagItem, TallyItem, TemplatesFolderItem, TextSpanItem,
    TrashInfo, TrashedNoteItem, TurnEventItem, TurnSettingsItem, TurnStartItem, UrgencyItem,
    VersionItem, VoiceAccessItem, VoiceEventItem, VoiceInputStatusItem, VoiceLanguageItem,
    VoiceSettingsItem, WeekDayItem, WeekItem, WeeklyReportingItem, WorkspaceChanged, WorkspaceInfo,
    WorkspaceItem, WorkspaceNoteItem, WritingActionItem, YearToneItem,
};
pub use error::ApiError;
pub use session::{AppScreen, MeaningEvents, Session};
