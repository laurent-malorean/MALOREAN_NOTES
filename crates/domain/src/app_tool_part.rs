//! Les parties des outils de l'application, comme les pages de `doc/mcp/` : ce que l'écran « Ce que les IA
//! peuvent faire » (Réglages, onglet « Brancher une IA ») regroupe sous un même titre (fiche 0110, spécification
//! `doc/specs/multilingue.md` § 7). Le résumé d'une phrase de chaque outil est dans le catalogue de textes.

use crate::app_tools::AppTool;

/// Une partie des outils : un groupe d'outils d'un même contenu ou d'un même geste.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum AppToolPart {
    /// Les espaces de travail ouverts aux IA et l'écran de l'utilisateur.
    WorkspacesAndScreen,
    /// La recherche : par les mots, par le sens, les liens entrants.
    Search,
    /// Les notes simples.
    Notes,
    /// Les dossiers.
    Folders,
    /// Les étiquettes et les épingles.
    TagsAndPins,
    /// Les favoris.
    Favorites,
    /// L'historique des versions.
    History,
    /// Les modèles de note.
    Templates,
    /// Les pièces jointes.
    Attachments,
    /// Le cahier de recherche.
    ResearchNotebook,
    /// La carte mentale.
    MindMap,
    /// Le canvas.
    Canvas,
    /// Le CRM.
    Crm,
    /// L'agenda 12.
    Agenda12,
    /// Le reporting de la semaine.
    Reporting,
    /// L'IN/OUT.
    InOut,
    /// L'Inbox.
    Inbox,
}

// Les outils de chaque partie, dans l'ordre de sa page de `doc/mcp/`.
const WORKSPACES_AND_SCREEN: &[AppTool] = &[
    AppTool::ListWorkspaces,
    AppTool::ViewedNote,
    AppTool::ShowNote,
];
const SEARCH: &[AppTool] = &[
    AppTool::SearchNotes,
    AppTool::SearchByMeaning,
    AppTool::LinkingNotes,
];
const NOTES: &[AppTool] = &[
    AppTool::ReadNote,
    AppTool::CreateNote,
    AppTool::ReplaceInNote,
    AppTool::RenameNote,
    AppTool::MoveNote,
    AppTool::TrashNote,
];
const FOLDERS: &[AppTool] = &[
    AppTool::ListFolders,
    AppTool::CreateFolder,
    AppTool::RenameFolder,
    AppTool::MoveFolder,
    AppTool::TrashFolder,
];
const TAGS_AND_PINS: &[AppTool] = &[
    AppTool::ListTags,
    AppTool::AddTags,
    AppTool::RemoveTags,
    AppTool::PinNote,
    AppTool::UnpinNote,
];
const FAVORITES: &[AppTool] = &[
    AppTool::AddFavorite,
    AppTool::RemoveFavorite,
    AppTool::ListFavorites,
];
const HISTORY: &[AppTool] = &[
    AppTool::ListVersions,
    AppTool::ReadVersion,
    AppTool::RestoreVersion,
];
const TEMPLATES: &[AppTool] = &[AppTool::ListTemplates, AppTool::CreateNoteFromTemplate];
const ATTACHMENTS: &[AppTool] = &[AppTool::AddAttachment];
const RESEARCH_NOTEBOOK: &[AppTool] = &[AppTool::CreateResearchNotebook, AppTool::AddEntry];
const MIND_MAP: &[AppTool] = &[
    AppTool::CreateMindMap,
    AppTool::ReadMindMap,
    AppTool::AddMindMapChild,
    AppTool::AddMindMapSibling,
    AppTool::AddMindMapRoot,
    AppTool::EditMindMapNode,
    AppTool::ColorMindMapNode,
    AppTool::MoveMindMapNode,
    AppTool::DeleteMindMapNode,
];
const CANVAS: &[AppTool] = &[
    AppTool::CreateCanvas,
    AppTool::ReadCanvas,
    AppTool::AddCanvasCard,
    AppTool::ChangeCanvasCard,
    AppTool::MoveCanvasCard,
    AppTool::ResizeCanvasCard,
    AppTool::RemoveCanvasCard,
    AppTool::AddCanvasArrow,
    AppTool::ChangeCanvasArrow,
    AppTool::RemoveCanvasArrow,
    AppTool::AddCanvasGroup,
    AppTool::ChangeCanvasGroup,
];
const CRM: &[AppTool] = &[
    AppTool::CreateCrm,
    AppTool::ReadCrm,
    AppTool::CreateCrmAction,
    AppTool::ChangeCrmAction,
    AppTool::MoveCrmAction,
    AppTool::DeleteCrmAction,
    AppTool::CreateCrmPerson,
    AppTool::ChangeCrmPerson,
    AppTool::DeleteCrmPerson,
    AppTool::CreateCrmCompany,
    AppTool::ChangeCrmCompany,
    AppTool::DeleteCrmCompany,
    AppTool::CreateCrmProject,
    AppTool::ChangeCrmProject,
    AppTool::DeleteCrmProject,
    AppTool::ChangeCrmStages,
];
const AGENDA_12: &[AppTool] = &[
    AppTool::ReadAgenda12,
    AppTool::AddAgenda12Event,
    AppTool::CloseAgenda12Event,
];
const REPORTING: &[AppTool] = &[AppTool::FindOrCreateReporting, AppTool::AddReportingEntry];
const IN_OUT: &[AppTool] = &[
    AppTool::ReadInOut,
    AppTool::AddInOrOut,
    AppTool::ChangeInOrOut,
    AppTool::DeleteInOrOut,
];
const INBOX: &[AppTool] = &[AppTool::AddToInbox];

impl AppToolPart {
    /// Les parties, dans l'ordre de `doc/mcp/README.md`.
    pub const ALL: [Self; 17] = [
        Self::WorkspacesAndScreen,
        Self::Search,
        Self::Notes,
        Self::Folders,
        Self::TagsAndPins,
        Self::Favorites,
        Self::History,
        Self::Templates,
        Self::Attachments,
        Self::ResearchNotebook,
        Self::MindMap,
        Self::Canvas,
        Self::Crm,
        Self::Agenda12,
        Self::Reporting,
        Self::InOut,
        Self::Inbox,
    ];

    /// Son identifiant, qui ne change jamais : l'interface en tire le titre de la partie dans le catalogue.
    #[must_use]
    pub const fn id(self) -> &'static str {
        match self {
            Self::WorkspacesAndScreen => "workspaces-and-screen",
            Self::Search => "search",
            Self::Notes => "notes",
            Self::Folders => "folders",
            Self::TagsAndPins => "tags-and-pins",
            Self::Favorites => "favorites",
            Self::History => "history",
            Self::Templates => "templates",
            Self::Attachments => "attachments",
            Self::ResearchNotebook => "research-notebook",
            Self::MindMap => "mind-map",
            Self::Canvas => "canvas",
            Self::Crm => "crm",
            Self::Agenda12 => "agenda-12",
            Self::Reporting => "reporting",
            Self::InOut => "in-out",
            Self::Inbox => "inbox",
        }
    }

    /// Ses outils, dans l'ordre de la page de `doc/mcp/` de la partie.
    #[must_use]
    pub const fn tools(self) -> &'static [AppTool] {
        match self {
            Self::WorkspacesAndScreen => WORKSPACES_AND_SCREEN,
            Self::Search => SEARCH,
            Self::Notes => NOTES,
            Self::Folders => FOLDERS,
            Self::TagsAndPins => TAGS_AND_PINS,
            Self::Favorites => FAVORITES,
            Self::History => HISTORY,
            Self::Templates => TEMPLATES,
            Self::Attachments => ATTACHMENTS,
            Self::ResearchNotebook => RESEARCH_NOTEBOOK,
            Self::MindMap => MIND_MAP,
            Self::Canvas => CANVAS,
            Self::Crm => CRM,
            Self::Agenda12 => AGENDA_12,
            Self::Reporting => REPORTING,
            Self::InOut => IN_OUT,
            Self::Inbox => INBOX,
        }
    }
}

impl AppTool {
    /// La partie à laquelle l'outil appartient.
    ///
    /// # Panics
    ///
    /// Jamais : un test vérifie que chaque outil est dans une partie.
    #[must_use]
    pub fn part(self) -> AppToolPart {
        AppToolPart::ALL
            .into_iter()
            .find(|part| part.tools().contains(&self))
            .unwrap_or_else(|| unreachable!("chaque outil est dans une partie"))
    }

    /// La clé de son résumé dans le catalogue de textes (`locales/<langue>/outils-mcp.ftl`) :
    /// `outils-mcp-` suivi de son nom, tirets à la place des soulignés (`outils-mcp-read-note`).
    #[must_use]
    pub fn summary_key(self) -> String {
        format!("outils-mcp-{}", self.name().replace('_', "-"))
    }
}

#[cfg(test)]
#[path = "app_tool_part_tests.rs"]
mod tests;
