//! Données échangées avec l'interface ; leurs types TypeScript sont générés par `cargo test`.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

mod agenda_12;
mod agenda_12_change;
mod annotations;
mod build;
mod canvas;
mod claude;
mod claude_load;
mod codex;
mod connection;
mod content_type;
mod crm;
mod crm_change;
mod favorites;
mod health;
mod history;
mod in_out;
mod inbox;
mod links;
mod mcp_servers;
mod meaning;
mod menu;
mod mind_map;
mod reporting;
mod templates;
mod turn_event;
mod turn_settings;
mod voice;
mod warnings;
mod writing;

pub use agenda_12::{
    Agenda12CellItem, Agenda12ClosedItem, Agenda12EndItem, Agenda12EventDetailItem,
    Agenda12EventItem, Agenda12Item, Agenda12LineItem, CountryItem, YearToneItem,
};
pub use agenda_12_change::{Agenda12ClosingItem, Agenda12EventChangeItem, Agenda12LayoutItem};
pub(crate) use agenda_12_change::{
    columns as agenda_12_columns, country as agenda_12_country, month as agenda_12_month,
};
pub use annotations::{
    AnnotatedPassageItem, AnnotationItem, AnnotationOutcomeItem, AnnotationRefusalItem,
    AnnotationTargetItem, AnnotationTextChangeItem, AnnotationsItem, TextSpanItem,
};
pub(crate) use annotations::{
    annotating_outcome, annotations_item, bytes_of, change_outcome, not_annotable_item,
    refused_outcome, target_item,
};
pub use build::AppBuildItem;
pub use canvas::{CanvasArrowItem, CanvasCardItem, CanvasExtraItem, CanvasFileItem, CanvasItem};
pub use claude::{ActionKindItem, AgentStateItem, ClaudeEventItem, ClaudeStatusItem};
pub(crate) use codex::codex_turn_settings;
pub use codex::{CodexEffortItem, CodexModelItem, CodexStatusItem, CodexTurnSettingsItem};
pub use connection::{AiWorkspaceItem, AppToolItem, ConnectionInfo, ConnectionKeyItem};
pub use content_type::ContentTypeItem;
pub use crm::{
    ActionPersonItem, ChecklistEntryItem, ChecklistItem, ColumnItem, CommentItem, CrmActionItem,
    CrmCompanyItem, CrmItem, CrmPersonItem, CrmProjectItem, NoDataItem, PassageItem, TallyItem,
    UrgencyItem, WeekDayItem, WeekItem,
};
pub(crate) use crm_change::day as crm_day;
pub use crm_change::{
    BodyChangeItem, CompanyChoiceItem, CrmActionChangeItem, CrmActionDraftItem,
    CrmCompanyChangeItem, CrmFiltersItem, CrmPersonChangeItem, CrmProjectChangeItem, PlacementItem,
    StageChangeItem,
};
pub use favorites::{FavoritesNoteItem, RemovedLineItem};
pub use health::{ComponentHealthItem, ComponentItem, HealthReasonItem, HealthStatusItem};
pub use history::{DifferenceItem, DifferenceKind, VersionItem};
pub use in_out::{
    InOrOutDraftItem, InOrOutItem, InOrOutKindItem, InOutItem, InOutMonthItem, InOutPeriodItem,
    InOutSettingsItem, InOutSizeItem, InOutTallyItem, InOutUnreadableItem, InOutWeightsItem,
};
pub use inbox::{
    InboxItemItem, InboxKindItem, InboxSettingsItem, InboxUnreadableItem, InboxViewItem,
    InboxWeekItem,
};
pub use links::{LinkResolutionItem, LinkableItem};
pub use mcp_servers::{McpServerItem, McpServersItem, ServerStateItem};
pub use meaning::{
    MeaningOverviewItem, MeaningProgressItem, MeaningSearchItem, MeaningUseItem, ModelDownloadItem,
    ModelOverviewItem,
};
pub use menu::{AppMenu, MenuEntryItem, MenuRoleItem, StandardItem};
pub use mind_map::{
    MindMapDropItem, MindMapEditItem, MindMapGestureItem, MindMapItem, MindNodeItem, PlaceItem,
};
pub use reporting::{ReportingSettingsItem, WeeklyReportingItem};
pub use templates::TemplatesFolderItem;
pub use turn_event::{TurnEventItem, TurnStartItem};
pub use turn_settings::{ClaudeModelItem, EffortItem, TurnSettingsItem};
pub(crate) use turn_settings::{continued_conversation, turn_settings};
pub use voice::{
    VoiceAccessItem, VoiceEventItem, VoiceInputStatusItem, VoiceLanguageItem, VoiceSettingsItem,
};
pub use warnings::AppWarningsItem;
pub use writing::{AssistantStatus, ProposalItem, WritingActionItem};

/// L'espace de travail ouvert.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WorkspaceInfo {
    /// Le nom de l'espace de travail, montré par le sélecteur et à la racine des dossiers.
    pub name: String,
    /// L'emplacement complet de son dossier, pour charger les images des notes.
    pub path: String,
}

/// Un espace de travail de la liste, désigné par son nom.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WorkspaceItem {
    /// Le nom de l'espace de travail.
    pub name: String,
    /// Vrai pour l'espace de travail ouvert.
    pub active: bool,
}

/// Le dossier choisi pour un nouvel espace de travail, et le nom qu'on lui propose.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ChosenFolder {
    /// Le nom du dossier, proposé pour l'espace de travail.
    pub name: String,
    /// L'emplacement complet du dossier.
    pub path: String,
}

/// Une ligne de la liste des notes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NoteListItem {
    /// Le chemin de la note depuis l'espace de travail : `dossier/nom.md`.
    pub path: String,
    /// Le titre affiché.
    pub title: String,
    /// Millisecondes depuis le 1er janvier 1970.
    #[ts(type = "number")]
    pub modified: u64,
    /// La note est épinglée en tête de liste.
    pub pinned: bool,
    /// Les étiquettes de son en-tête, dans l'ordre où elles sont écrites.
    pub tags: Vec<String>,
    /// Son type de contenu, que l'index garde : l'interface en tire le repère de type.
    pub content_type: ContentTypeItem,
}

/// Le tri de la liste choisi dans l'interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum NoteOrderItem {
    /// La plus récemment modifiée d'abord.
    Modified,
    /// Par titre, de A à Z.
    Title,
}

impl From<NoteOrderItem> for domain::NoteOrder {
    fn from(order: NoteOrderItem) -> Self {
        match order {
            NoteOrderItem::Modified => Self::Modified,
            NoteOrderItem::Title => Self::Title,
        }
    }
}

/// Une entrée d'un cahier de recherche.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct EntryItem {
    /// Son ancre, qui la désigne dans un lien : `2026-11-20-09h42`.
    pub anchor: String,
    /// Son moment tel qu'on le lit : `20 novembre 2026 à 09:42`.
    pub label: String,
    /// Son texte, ses lignes sans retrait.
    pub text: String,
    /// Le numéro de sa première ligne dans le cahier, à partir de 0.
    #[ts(type = "number")]
    pub line: usize,
    /// Son numéro d'entrée : sa position dans le cahier, à partir de 1 (`1` pour `0001`).
    #[ts(type = "number")]
    pub number: usize,
}

impl From<domain::research_notebook::Entry> for EntryItem {
    fn from(entry: domain::research_notebook::Entry) -> Self {
        Self {
            anchor: entry.anchor(),
            label: entry.label(),
            text: entry.text().to_owned(),
            line: entry.line(),
            number: entry.number(),
        }
    }
}

/// Le format d'export choisi dans l'interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ExportFormatItem {
    /// La note mise en forme, en pages.
    Pdf,
    /// Le fichier de la note tel quel.
    Markdown,
    /// L'image d'une carte mentale entière.
    Png,
}

impl From<ExportFormatItem> for domain::export::ExportFormat {
    fn from(format: ExportFormatItem) -> Self {
        match format {
            ExportFormatItem::Pdf => Self::Pdf,
            ExportFormatItem::Markdown => Self::Markdown,
            ExportFormatItem::Png => Self::Png,
        }
    }
}

/// Le fichier exporté choisi dans la fenêtre d'enregistrement.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ExportFile {
    /// L'emplacement complet du fichier à écrire.
    pub path: String,
    /// Le dossier qui le contient, où s'ouvrira la fenêtre d'enregistrement suivante.
    pub folder: String,
}

/// Une étiquette de la liste des étiquettes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TagItem {
    /// L'étiquette, telle qu'écrite dans les en-têtes.
    pub name: String,
    /// Le nombre de notes qui la portent.
    #[ts(type = "number")]
    pub count: usize,
}

/// Le nombre de notes d'un dossier, pour les compteurs de la liste des dossiers.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FolderCountItem {
    /// Le chemin du dossier depuis l'espace de travail (`""` pour la racine).
    pub folder: String,
    /// Le nombre de notes qu'il contient directement, sous-dossiers non comptés.
    #[ts(type = "number")]
    pub count: usize,
}

/// Une note trouvée par la recherche.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SearchResultItem {
    /// Le chemin de la note depuis l'espace de travail : `dossier/nom.md`.
    pub path: String,
    /// Le titre affiché.
    pub title: String,
    /// Le dossier de la note : `""` pour la racine.
    pub folder: String,
    /// Son type de contenu.
    pub content_type: ContentTypeItem,
    /// Le chemin de l'élément auquel elle appartient (le cahier d'une entrée) ; `null` pour
    /// une note.
    pub container: Option<String>,
    /// Le titre affiché de son conteneur ; `null` sans conteneur.
    pub container_title: Option<String>,
    /// Le chemin du nœud d'une carte mentale qu'elle désigne (`1.0.2`) ; `null` sinon.
    pub node: Option<String>,
    /// Millisecondes depuis le 1er janvier 1970.
    #[ts(type = "number")]
    pub modified: u64,
    /// L'extrait, en morceaux : les mots trouvés sont marqués.
    pub excerpt: Vec<ExcerptPartItem>,
    /// Le début du contenu en texte propre, pour l'aperçu du résultat choisi.
    pub preview: String,
    /// Le texte de l'annotation trouvée quand le résultat vient d'une annotation (« Dans une
    /// annotation ») : des mots cherchés ne sont que dans les annotations de la note ; `null`
    /// sinon.
    pub in_annotation: Option<String>,
}

/// Un morceau d'extrait.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ExcerptPartItem {
    /// Le texte du morceau, tel qu'il est écrit dans la note.
    pub text: String,
    /// Vrai si c'est un mot cherché, à mettre en évidence.
    pub matched: bool,
}

/// Une note ouverte dans l'éditeur.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NoteContent {
    /// Le chemin de la note depuis l'espace de travail : `dossier/nom.md`.
    pub path: String,
    /// Le contenu Markdown complet.
    pub content: String,
    /// Le titre affiché : le titre `#`, ou le nom du fichier sans `.md`, ou « Sans titre » pour une note neuve.
    pub title: String,
    /// L'empreinte de ce contenu, à renvoyer à l'enregistrement : si le fichier a changé
    /// ailleurs entre-temps, sa version est gardée dans une copie de conflit.
    pub fingerprint: String,
}

/// Ce qu'a donné l'enregistrement d'une note.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SaveResult {
    /// Le chemin de la note, dont le nom a peut-être changé avec le titre.
    pub path: String,
    /// Le titre affiché de ce qui vient d'être écrit : le titre `#`, ou le nom du fichier sans `.md`, ou « Sans titre » pour une note neuve.
    pub title: String,
    /// L'empreinte de ce qui vient d'être écrit, à renvoyer au prochain enregistrement.
    pub fingerprint: String,
    /// Le chemin de la copie de conflit qui garde la version trouvée sur le disque,
    /// si la note avait changé hors de l'application.
    pub conflict_copy: Option<String>,
    /// Les étiquettes de la note ont changé : la liste des étiquettes est à relire.
    pub tags_changed: bool,
    /// Le nom de fichier que le titre demandait, si le renommage a échoué après l'écriture : le
    /// texte est enregistré et la note garde son ancien chemin. `None` sinon.
    pub renaming_failed: Option<String>,
}

/// Changement fait dans l'espace de travail hors de l'application, annoncé à l'interface.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WorkspaceChanged {
    /// Les chemins des notes créées, modifiées, supprimées ou renommées ; vide si seuls
    /// des dossiers ont changé.
    pub notes: Vec<String>,
}

/// Le chemin d'une note après enregistrement ou création.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SavedNote {
    /// Le chemin de la note, dont le nom a peut-être changé avec le titre.
    pub path: String,
}

/// Une note de l'espace de travail, proposée par l'ouverture rapide.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WorkspaceNoteItem {
    /// Le chemin de la note depuis l'espace de travail : `dossier/nom.md`.
    pub path: String,
    /// Le titre affiché.
    pub title: String,
    /// Le dossier de la note : `""` pour la racine.
    pub folder: String,
}

/// Une note dont un lien désigne la note ouverte (lien entrant).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkingNoteItem {
    /// Le chemin de la note depuis l'espace de travail : `dossier/nom.md`.
    pub path: String,
    /// Le titre affiché.
    pub title: String,
    /// Le dossier de la note : `""` pour la racine.
    pub folder: String,
    /// Son type de contenu, pour le CRM, ses fiches, l'agenda 12 et ses événements seulement
    /// (« Action · titre » à l'écran) ; absent pour une note.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub content_type: Option<ContentTypeItem>,
    /// Pour une fiche d'un CRM, le chemin de son CRM, où l'ouvrir ; absent sinon.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub crm: Option<String>,
    /// Pour un événement d'un agenda 12, le chemin de son agenda 12, où l'ouvrir ; absent sinon.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub agenda: Option<String>,
}

/// Une note de la corbeille.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TrashedNoteItem {
    /// Son chemin dans la corbeille, qui est son chemin d'origine : `dossier/nom.md`.
    pub path: String,
    /// Le titre affiché.
    pub title: String,
}

/// Ce que la mise à la corbeille d'une note a réellement déplacé.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NoteTrashed {
    /// Le chemin de la note dans la corbeille.
    pub path: String,
    /// Les chemins d'origine des fichiers partis : la note et, pour un CRM ou un agenda 12, ses
    /// fiches ou ses événements ; jamais une note ordinaire restée dans leur dossier.
    pub moved: Vec<String>,
}

/// Ce que contient la corbeille.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TrashInfo {
    /// Les dossiers de la corbeille, chacun suivi des siens.
    pub folders: Vec<String>,
    /// Les notes de la corbeille, triées par chemin.
    pub notes: Vec<TrashedNoteItem>,
}

/// Une pièce jointe ajoutée à une note.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AttachedFile {
    /// Le lien Markdown à insérer dans la note, là où le fichier a été collé ou glissé.
    pub markdown: String,
}

/// L'état de l'index de mots de l'espace de travail ouvert, tel que l'écran des réglages le montre.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct IndexOverviewItem {
    /// Le nombre de notes que l'index connaît.
    #[ts(type = "number")]
    pub notes: usize,
    /// Le nombre de notes de l'espace de travail que l'index doit connaître : celles que
    /// l'indexation relit.
    #[ts(type = "number")]
    pub total: usize,
    /// La dernière reconstruction depuis le lancement, par son moment (`2026-11-18 14h30`, que
    /// l'interface écrit dans sa langue) ; rien s'il n'y en a pas eu.
    pub rebuilt: Option<String>,
}
