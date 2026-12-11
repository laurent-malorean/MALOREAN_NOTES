//! Ce que l'interface traduit pour dire chaque erreur des cas d'usage : une clé de `erreurs.ftl`
//! et ses paramètres (fiche 0118). Les refus réservés aux outils des IA (remplacement, lecture,
//! gestes sur une carte mentale ou un canvas, espace non autorisé) ne sont jamais traduits : leur
//! phrase est dite telle quelle.

use domain::{ContentType, ErrorText, HasErrorText, RefusedAttachment};

use crate::error::folder_name;
use crate::use_cases::ServersUnavailable;
use crate::{
    AppError, ClaudeError, ClaudeStatus, CodexError, CodexStatus, EmptyLocation, MeaningError,
    MeaningIndexError, Unavailability,
};

impl HasErrorText for AppError {
    #[expect(
        clippy::too_many_lines,
        reason = "une ligne par variante de l'erreur : la table des clés, sans logique à découper"
    )]
    fn error_text(&self) -> ErrorText {
        match self {
            Self::NoWorkspaceOpen => ErrorText::new("erreurs-aucun-espace-ouvert"),
            Self::NoteNotFound(path) => {
                ErrorText::new("erreurs-note-introuvable").with("chemin", path.to_path())
            }
            Self::NameTaken(path) => {
                ErrorText::new("erreurs-nom-pris").with("chemin", path.to_path())
            }
            Self::EmptyTitle => ErrorText::new("erreurs-renommage-titre-vide"),
            Self::FicheNamedInItsScreen => ErrorText::new("erreurs-fiche-renommee-dans-son-ecran"),
            Self::NoteUnreadable(path) => {
                ErrorText::new("erreurs-note-illisible").with("chemin", path.to_path())
            }
            Self::FolderNotFound(folder) => {
                ErrorText::new("erreurs-dossier-introuvable").with("chemin", folder.to_path())
            }
            Self::FolderNameTaken(folder) => {
                ErrorText::new("erreurs-dossier-existe").with("chemin", folder.to_path())
            }
            Self::FolderInsideItself(folder) => {
                ErrorText::new("erreurs-dossier-dans-lui-meme").with("chemin", folder.to_path())
            }
            Self::FicheFolderProtected(folder) => {
                ErrorText::new("erreurs-dossier-fiches-protege").with("chemin", folder.to_path())
            }
            Self::OnlyFichesInTheirFolder(folder) => {
                ErrorText::new("erreurs-dossier-fiches-reserve").with("chemin", folder.to_path())
            }
            Self::FolderAlreadyHoldsNotes(folder, ContentType::Agenda12) => {
                ErrorText::new("erreurs-dossier-deja-rempli-agenda")
                    .with("nom", folder_name(folder))
            }
            Self::FolderAlreadyHoldsNotes(folder, _) => {
                ErrorText::new("erreurs-dossier-deja-rempli-crm").with("nom", folder_name(folder))
            }
            Self::FicheStaysWithItsCrm(note) => {
                ErrorText::new("erreurs-fiche-reste-avec-son-crm").with("chemin", note.to_path())
            }
            Self::RootIsFixed => ErrorText::new("erreurs-racine-fixe"),
            Self::RootCannotBeTrashed => ErrorText::new("erreurs-racine-pas-a-la-corbeille"),
            Self::AttachmentRefused(RefusedAttachment::UnsupportedType(kind)) => {
                ErrorText::new("erreurs-piece-jointe-refusee").with("type", kind)
            }
            Self::AttachmentTooLarge { limit_megabytes } => {
                ErrorText::new("erreurs-piece-jointe-trop-grande").with("limite", limit_megabytes)
            }
            Self::AttachmentNameTaken(name) => {
                ErrorText::new("erreurs-piece-jointe-existe").with("nom", name)
            }
            Self::AttachmentNotFound(name) => {
                ErrorText::new("erreurs-piece-jointe-introuvable").with("nom", name)
            }
            Self::NotAnAttachment(link) => {
                ErrorText::new("erreurs-pas-une-piece-jointe").with("lien", link)
            }
            Self::EmptyWorkspaceName => ErrorText::new("erreurs-espace-nom-vide"),
            Self::WorkspaceNotFound(name) => {
                ErrorText::new("erreurs-espace-introuvable").with("nom", name)
            }
            Self::WorkspaceNameTaken(name) => {
                ErrorText::new("erreurs-espace-nom-pris").with("nom", name)
            }
            Self::WorkspaceFolderTaken(name) => {
                ErrorText::new("erreurs-espace-dossier-pris").with("nom", name)
            }
            Self::OpenWorkspaceKept(name) => {
                ErrorText::new("erreurs-espace-ouvert-a-garder").with("nom", name)
            }
            Self::VersionNotFound(version) => {
                ErrorText::new("erreurs-version-disparue").with("version", version.id())
            }
            Self::IndexNotOpened => ErrorText::new("erreurs-index-non-ouvert"),
            Self::StorageUnavailable(reason) => {
                ErrorText::new("erreurs-stockage-indisponible").with("raison", reason)
            }
            Self::SelectionTooLong { limit } => {
                ErrorText::new("erreurs-selection-trop-longue").with("limite", limit)
            }
            Self::AssistantRefused => ErrorText::new("erreurs-assistant-refus"),
            Self::AssistantFailed(reason) => {
                ErrorText::new("erreurs-assistant-echec").with("raison", reason)
            }
            Self::NotAMindMap => ErrorText::new("erreurs-pas-une-carte-mentale"),
            Self::MindMapEditRefused(refused) => {
                ErrorText::new("erreurs-carte-mentale-geste-refuse").with("detail", refused)
            }
            Self::NotACanvas => ErrorText::new("erreurs-pas-un-canvas"),
            Self::NotACrm => ErrorText::new("erreurs-pas-un-crm"),
            Self::FicheGone => ErrorText::new("erreurs-fiche-disparue"),
            Self::InvalidReference(reference) => {
                ErrorText::new("erreurs-reference-invalide").with("reference", reference)
            }
            Self::UnknownColor(color) => {
                ErrorText::new("erreurs-couleur-inconnue").with("couleur", color)
            }
            Self::UnknownChannel(channel) => {
                ErrorText::new("erreurs-canal-inconnu").with("canal", channel)
            }
            Self::UnknownStatus(status) => {
                ErrorText::new("erreurs-colonne-inconnue").with("colonne", status)
            }
            Self::InvalidServerName(name) => {
                ErrorText::new("erreurs-nom-de-serveur-invalide").with("nom", name)
            }
            Self::NoFavoritesNote => ErrorText::new("erreurs-favoris-aucune-note"),
            Self::NotAFavoritesNote => ErrorText::new("erreurs-favoris-pas-une-note-simple"),
            Self::FavoritesNoteIsNoFavorite => ErrorText::new("erreurs-favoris-note-pas-favorite"),
            Self::FicheHasNoStar => ErrorText::new("erreurs-favoris-fiche-sans-etoile"),
            Self::EventHasNoStar => ErrorText::new("erreurs-favoris-evenement-sans-etoile"),
            Self::NotAnAgenda12 => ErrorText::new("erreurs-pas-un-agenda-12"),
            Self::NotAnAgenda12Event => ErrorText::new("erreurs-pas-un-evenement-d-agenda-12"),
            Self::UnknownMonth(month) => ErrorText::new("erreurs-mois-inconnu").with("mois", month),
            Self::UnknownCountry(country) => {
                ErrorText::new("erreurs-pays-inconnu").with("pays", country)
            }
            Self::UnknownColumns(columns) => {
                ErrorText::new("erreurs-colonnes-inconnues").with("colonnes", columns)
            }
            Self::EventGone => ErrorText::new("erreurs-evenement-disparu"),
            Self::EventAlreadyClosed => ErrorText::new("erreurs-evenement-deja-clos"),
            Self::EventNotClosed => ErrorText::new("erreurs-evenement-pas-clos"),
            Self::EmptyQuestion => ErrorText::new("erreurs-question-vide"),
            Self::AssistantUnavailable(reason) => reason.error_text(),
            Self::Voice(error) => error.error_text(),
            Self::VoiceShortcut(error) => error.error_text(),
            Self::EntryRefused(error) => error.error_text(),
            Self::NoFreeNumber(error) => error.error_text(),
            Self::InvalidCanvas(error) => error.error_text(),
            Self::CrmDay(error) => error.error_text(),
            Self::CrmName(error) => error.error_text(),
            Self::CrmStage(error) => error.error_text(),
            Self::CrmBody(error) => error.error_text(),
            Self::EventUnreadable(error) => error.error_text(),
            Self::EventTitle(error) => error.error_text(),
            Self::EventDate(error) => error.error_text(),
            Self::InOut(error) => error.error_text(),
            Self::Inbox(error) => error.error_text(),
            Self::Meaning(error) => error.error_text(),
            Self::MeaningIndex(error) => error.error_text(),
            Self::WorkspaceNotAllowed { .. }
            | Self::ReplacementRefused(_)
            | Self::ReportingLineRefused(_)
            | Self::ReadingRefused(_)
            | Self::CanvasEditRefused(_) => ErrorText::detail(self),
        }
    }
}

impl HasErrorText for Unavailability {
    fn error_text(&self) -> ErrorText {
        ErrorText::new(match self {
            Self::DeviceNotEligible => "erreurs-apple-intelligence-materiel",
            Self::SystemTooOld => "erreurs-apple-intelligence-systeme-trop-ancien",
            Self::AppleIntelligenceDisabled => "erreurs-apple-intelligence-desactive",
            Self::ModelNotReady => "erreurs-apple-intelligence-pas-pret",
            Self::AssistantMissing => "erreurs-assistant-introuvable",
        })
    }
}

impl HasErrorText for ClaudeError {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::Missing => ErrorText::new("erreurs-claude-introuvable"),
            Self::Busy => ErrorText::new("erreurs-claude-occupe"),
            Self::Stopped => ErrorText::new("erreurs-claude-arrete"),
            Self::Failed(reason) => {
                ErrorText::new("erreurs-claude-sans-reponse").with("raison", reason)
            }
            Self::LogoutFailed => ErrorText::new("erreurs-claude-deconnexion-echouee"),
            Self::LoginFailed => ErrorText::new("erreurs-claude-connexion-echouee"),
        }
    }
}

impl HasErrorText for CodexError {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::Missing => ErrorText::new("erreurs-codex-introuvable"),
            Self::Busy => ErrorText::new("erreurs-codex-occupe"),
            Self::Stopped => ErrorText::new("erreurs-codex-arrete"),
            Self::Failed(reason) => {
                ErrorText::new("erreurs-codex-sans-reponse").with("raison", reason)
            }
            Self::LogoutFailed => ErrorText::new("erreurs-codex-deconnexion-echouee"),
            Self::LoginFailed => ErrorText::new("erreurs-codex-connexion-echouee"),
        }
    }
}

impl HasErrorText for CodexStatus {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::Ready(_) => ErrorText::new("erreurs-codex-pret"),
            Self::Missing => ErrorText::new("erreurs-codex-pas-installe"),
            Self::LoggedOut => ErrorText::new("erreurs-codex-pas-connecte"),
            Self::Failed => ErrorText::new("erreurs-codex-statut-inconnu"),
        }
    }
}

impl HasErrorText for EmptyLocation {
    fn error_text(&self) -> ErrorText {
        ErrorText::new("erreurs-emplacement-vide")
    }
}

impl HasErrorText for MeaningError {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::ModelMissing(model) => {
                ErrorText::new("erreurs-modele-absent").with("modele", model.label())
            }
            Self::DownloadFailed { model, reason } => {
                ErrorText::new("erreurs-modele-telechargement-echoue")
                    .with("modele", model.label())
                    .with("raison", reason)
            }
            Self::DownloadInterrupted(model) => {
                ErrorText::new("erreurs-modele-telechargement-interrompu")
                    .with("modele", model.label())
            }
            Self::FileRefused { model, file } => ErrorText::new("erreurs-modele-fichier-refuse")
                .with("fichier", file.name())
                .with("modele", model.label()),
            Self::RemovalFailed { model, reason } => {
                ErrorText::new("erreurs-modele-suppression-echouee")
                    .with("modele", model.label())
                    .with("raison", reason)
            }
            Self::ComputationFailed(reason) => {
                ErrorText::new("erreurs-modele-calcul-echoue").with("raison", reason)
            }
        }
    }
}

impl HasErrorText for MeaningIndexError {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::Unavailable(reason) => {
                ErrorText::new("erreurs-index-indisponible").with("raison", reason)
            }
            Self::WrongDimensions {
                model,
                expected,
                found,
            } => ErrorText::new("erreurs-index-dimensions")
                .with("trouvees", found)
                .with("modele", model.label())
                .with("attendues", expected),
        }
    }
}

impl HasErrorText for ClaudeStatus {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::Ready(_) => ErrorText::new("erreurs-claude-pret"),
            Self::Missing => ErrorText::new("erreurs-claude-pas-installe"),
            Self::LoggedOut => ErrorText::new("erreurs-claude-pas-connecte"),
            Self::Incompatible(option) => {
                ErrorText::new("erreurs-claude-incompatible").with("option", option)
            }
            Self::Failed => ErrorText::new("erreurs-claude-statut-inconnu"),
        }
    }
}

impl HasErrorText for ServersUnavailable {
    fn error_text(&self) -> ErrorText {
        match self {
            Self::NotInstalled => ErrorText::new("erreurs-serveurs-mcp-claude-absent"),
            Self::LoggedOut => ErrorText::new("erreurs-serveurs-mcp-claude-deconnecte"),
            Self::NotAnswering => ErrorText::new("erreurs-serveurs-mcp-claude-muet"),
            Self::ListFailed(reason) => {
                ErrorText::new("erreurs-serveurs-mcp-liste-echec").with("raison", reason)
            }
            Self::CodexNotInstalled => ErrorText::new("erreurs-serveurs-mcp-codex-absent"),
            Self::CodexLoggedOut => ErrorText::new("erreurs-serveurs-mcp-codex-deconnecte"),
            Self::CodexNotAnswering => ErrorText::new("erreurs-serveurs-mcp-codex-muet"),
            Self::CodexListFailed(reason) => {
                ErrorText::new("erreurs-serveurs-mcp-codex-liste-echec").with("raison", reason)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::ClaudeAccount;

    use super::*;

    fn said(error: &impl HasErrorText) -> (&'static str, Vec<(&'static str, String)>) {
        let text = error.error_text();
        (text.key(), text.params().to_vec())
    }

    #[test]
    fn each_state_of_claude_code_has_its_text() {
        let keys = [
            (
                ClaudeStatus::Ready(ClaudeAccount::default()),
                "erreurs-claude-pret",
            ),
            (ClaudeStatus::Missing, "erreurs-claude-pas-installe"),
            (ClaudeStatus::LoggedOut, "erreurs-claude-pas-connecte"),
            (ClaudeStatus::Failed, "erreurs-claude-statut-inconnu"),
        ];
        for (status, key) in keys {
            assert_eq!(said(&status), (key, vec![]));
        }
        assert_eq!(
            said(&ClaudeStatus::Incompatible("--mcp-config".into())),
            (
                "erreurs-claude-incompatible",
                vec![("option", "--mcp-config".to_owned())]
            )
        );
    }

    #[test]
    fn each_reason_the_servers_cannot_be_listed_has_its_text() {
        let keys = [
            (
                ServersUnavailable::NotInstalled,
                "erreurs-serveurs-mcp-claude-absent",
            ),
            (
                ServersUnavailable::LoggedOut,
                "erreurs-serveurs-mcp-claude-deconnecte",
            ),
            (
                ServersUnavailable::NotAnswering,
                "erreurs-serveurs-mcp-claude-muet",
            ),
            (
                ServersUnavailable::CodexNotInstalled,
                "erreurs-serveurs-mcp-codex-absent",
            ),
            (
                ServersUnavailable::CodexLoggedOut,
                "erreurs-serveurs-mcp-codex-deconnecte",
            ),
            (
                ServersUnavailable::CodexNotAnswering,
                "erreurs-serveurs-mcp-codex-muet",
            ),
        ];
        for (reason, key) in keys {
            assert_eq!(said(&reason), (key, vec![]));
        }
        assert_eq!(
            said(&ServersUnavailable::ListFailed("coupé".into())),
            (
                "erreurs-serveurs-mcp-liste-echec",
                vec![("raison", "coupé".to_owned())]
            )
        );
        assert_eq!(
            said(&ServersUnavailable::CodexListFailed("coupé".into())),
            (
                "erreurs-serveurs-mcp-codex-liste-echec",
                vec![("raison", "coupé".to_owned())]
            )
        );
    }
}
