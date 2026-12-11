//! Erreurs des cas d'usage.

use domain::history::Version;
use domain::mind_map_editing::RefusedMindMapEdit;
use domain::reading::RefusedReading;
use domain::replacing::RefusedReplacement;
use domain::reporting::RefusedReportingLine;
use domain::research_notebook::RefusedEntry;
use domain::{ContentType, Folder, NotePath, RefusedAttachment};

use crate::{AssistError, MeaningError, MeaningIndexError, StoreError, Unavailability};

/// Le nom du dossier, tel que l'utilisateur le lit (vide pour la racine, qui n'en a pas).
pub(crate) fn folder_name(folder: &Folder) -> &str {
    folder.name().map_or("", |name| name.as_str())
}

/// Le propriétaire d'un dossier de fiches, avec son article : « le CRM » ou « l'agenda 12 ».
fn owner_with_article(owner: ContentType) -> &'static str {
    if owner == ContentType::Agenda12 {
        "l'agenda 12"
    } else {
        "le CRM"
    }
}

/// Ce que dit l'erreur d'un espace de travail que les IA ne peuvent pas viser.
fn workspace_not_allowed(name: &str, allowed: &[String]) -> String {
    if allowed.is_empty() {
        return format!(
            "aucun espace de travail autorisé ne s'appelle « {name} » : aucun espace de travail \
             n'est autorisé pour les IA, l'utilisateur doit en cocher un dans les Réglages, \
             onglet « Brancher une IA »"
        );
    }
    let names = allowed
        .iter()
        .map(|name| format!("« {name} »"))
        .collect::<Vec<_>>()
        .join(", ");
    format!(
        "aucun espace de travail autorisé ne s'appelle « {name} » ; ceux que les IA peuvent \
         utiliser : {names}"
    )
}

/// Ce qui peut empêcher un cas d'usage d'aboutir.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum AppError {
    /// Une action sur les notes a été demandée avant d'ouvrir un espace de travail.
    #[error("aucun espace de travail n'est ouvert")]
    NoWorkspaceOpen,
    /// Aucune note ne porte ce nom.
    #[error("la note « {} » n'existe pas", .0.to_path())]
    NoteNotFound(NotePath),
    /// Une autre note porte déjà ce nom.
    #[error("le nom « {} » est déjà pris", .0.to_path())]
    NameTaken(NotePath),
    /// Le titre donné pour renommer un contenu est vide (fiche 0090).
    #[error("le titre est vide")]
    EmptyTitle,
    /// Une fiche de CRM se renomme dans son écran, jamais par le menu d'une note (fiche 0090).
    #[error("le nom d'une fiche de CRM se change dans son écran")]
    FicheNamedInItsScreen,
    /// La note n'est pas du texte UTF-8 ; on ne l'ouvre pas, pour ne pas l'abîmer.
    #[error("la note « {} » n'est pas un texte lisible (UTF-8) : elle n'est pas ouverte, pour ne pas l'abîmer", .0.to_path())]
    NoteUnreadable(NotePath),
    /// Aucun dossier n'existe à ce chemin.
    #[error("le dossier « {} » n'existe pas", .0.to_path())]
    FolderNotFound(Folder),
    /// Un autre dossier porte déjà ce chemin.
    #[error("un dossier « {} » existe déjà", .0.to_path())]
    FolderNameTaken(Folder),
    /// Un dossier ne peut pas aller dans lui-même ni dans l'un de ses sous-dossiers.
    #[error("le dossier « {} » ne peut pas aller dans lui-même ni dans l'un de ses sous-dossiers", .0.to_path())]
    FolderInsideItself(Folder),
    /// Le dossier des fiches d'un CRM (ou des événements d'un agenda 12) suit son CRM : il ne se
    /// renomme, ne se déplace et ne va à la corbeille que par lui (fiche 0147).
    #[error("le dossier « {} » est celui des fiches d'un CRM (ou des événements d'un agenda 12) : il suit son CRM, qui l'emmène quand on le renomme, le déplace ou le met à la corbeille", .0.to_path())]
    FicheFolderProtected(Folder),
    /// Le dossier des fiches d'un CRM (ou des événements d'un agenda 12) ne reçoit que les fiches
    /// (ou les événements) de son CRM : ni note ordinaire, ni autre contenu, ni dossier n'y entre,
    /// quelle que soit la voie (création, déplacement, copie de conflit, restauration, changement de
    /// type d'une fiche) ; une note qui le rendrait visible le déprotégerait (fiche 0158).
    #[error("le dossier « {} » est réservé aux fiches de son CRM (ou aux événements de son agenda 12) : aucune autre note ni aucun dossier n'y entre", .0.to_path())]
    OnlyFichesInTheirFolder(Folder),
    /// Un CRM (ou un agenda 12) ne revient pas de la corbeille dans un dossier de son nom qui contient
    /// déjà des notes ordinaires : ce dossier serait mélangé, montré et non protégé. Rien ne bouge ;
    /// l'utilisateur choisit un autre nom (fiche 0163). Porte le dossier et le type du propriétaire.
    #[error("un dossier « {} » contient déjà des notes : choisis un autre nom pour {}", folder_name(.0), owner_with_article(*.1))]
    FolderAlreadyHoldsNotes(Folder, ContentType),
    /// Une fiche d'un CRM (ou un événement d'un agenda 12) reste dans le dossier de son CRM : elle ne
    /// se range pas ailleurs comme une note ordinaire (fiche 0156).
    #[error("« {} » est une fiche d'un CRM (ou un événement d'un agenda 12) : elle reste dans le dossier de son CRM", .0.to_path())]
    FicheStaysWithItsCrm(NotePath),
    /// La racine (l'espace de travail lui-même) ne se renomme ni ne se déplace dans l'application.
    #[error("l'espace de travail lui-même ne peut être ni renommé ni déplacé")]
    RootIsFixed,
    /// La racine (l'espace de travail lui-même) ne va pas dans la corbeille.
    #[error("l'espace de travail lui-même ne peut pas aller dans la corbeille")]
    RootCannotBeTrashed,
    /// Le fichier collé ou glissé n'est ni une image ni un PDF.
    #[error("{0}")]
    AttachmentRefused(RefusedAttachment),
    /// Le fichier collé ou glissé dépasse la taille permise.
    #[error("le fichier fait plus de {limit_megabytes} Mo : il ne peut pas être joint à une note")]
    AttachmentTooLarge {
        /// La taille permise, en mégaoctets.
        limit_megabytes: usize,
    },
    /// Le dossier de pièces jointes a déjà un fichier de ce nom.
    #[error("une pièce jointe « {0} » existe déjà")]
    AttachmentNameTaken(String),
    /// La note n'a pas cette pièce jointe.
    #[error("la pièce jointe « {0} » est introuvable")]
    AttachmentNotFound(String),
    /// Le lien ne mène pas à une pièce jointe de la note.
    #[error("« {0} » n'est pas une pièce jointe de la note")]
    NotAnAttachment(String),
    /// Le nom d'un espace de travail est vide.
    #[error("le nom de l'espace de travail est vide")]
    EmptyWorkspaceName,
    /// Aucun espace de travail ne porte ce nom.
    #[error("aucun espace de travail ne s'appelle « {0} »")]
    WorkspaceNotFound(String),
    /// Un autre espace de travail porte déjà ce nom (majuscules ignorées).
    #[error("un espace de travail s'appelle déjà « {0} »")]
    WorkspaceNameTaken(String),
    /// Le dossier est déjà celui d'un autre espace de travail, nommé ici.
    #[error("ce dossier est déjà l'espace de travail « {0} »")]
    WorkspaceFolderTaken(String),
    /// Aucun espace de travail autorisé pour les IA ne porte ce nom : inconnu ou non autorisé,
    /// l'erreur est la même. `allowed` : les noms des espaces autorisés.
    #[error("{}", workspace_not_allowed(.name, .allowed))]
    WorkspaceNotAllowed {
        /// Le nom demandé.
        name: String,
        /// Les noms des espaces autorisés pour les IA.
        allowed: Vec<String>,
    },
    /// L'espace de travail ouvert ne se retire pas de la liste.
    #[error("l'espace de travail « {0} » est ouvert : passez à un autre avant de le retirer")]
    OpenWorkspaceKept(String),
    /// La note n'a pas (ou plus) cette version : la conservation a pu la retirer.
    #[error("la version du {} n'existe plus", .0.label())]
    VersionNotFound(Version),
    /// Le stockage ne répond pas ; la cause est lisible.
    #[error("stockage indisponible : {0}")]
    StorageUnavailable(String),
    /// L'index de recherche de l'espace de travail n'a pas pu être ouvert pour une autre cause qu'un
    /// dommage prouvé (base occupée, droits, erreur d'entrée-sortie) : rien n'a été effacé,
    /// l'espace n'est pas ouvert, et l'ouvrir de nouveau plus tard réessaie (fiche 0170).
    #[error(
        "l'index de recherche de cet espace de travail n'a pas pu être ouvert (base occupée, droits refusés ou erreur du disque). Rien n'a été effacé et vos notes sont intactes ; l'espace n'est pas ouvert. Réessayez dans un moment en l'ouvrant de nouveau."
    )]
    IndexNotOpened,
    /// L'assistant d'écriture ne peut pas répondre sur ce Mac ; la raison est lisible.
    #[error("{0}")]
    AssistantUnavailable(Unavailability),
    /// La sélection est trop longue pour l'aide à l'écriture.
    #[error("la sélection dépasse {limit} caractères : choisissez un passage plus court")]
    SelectionTooLong {
        /// Le nombre de caractères permis.
        limit: usize,
    },
    /// Le modèle a refusé de traiter le texte.
    #[error("le modèle d'Apple a refusé de traiter ce texte")]
    AssistantRefused,
    /// Le modèle n'a pas pu répondre ; la cause est lisible.
    #[error("l'aide à l'écriture a échoué : {0}")]
    AssistantFailed(String),
    /// La saisie vocale ne démarre pas ou ne peut pas changer de langue ; le message est prêt à
    /// afficher.
    #[error("{0}")]
    Voice(#[from] domain::voice_input::VoiceFailure),
    /// Le raccourci choisi pour la saisie vocale n'est pas valide ; la raison est lisible (fiche
    /// 0109).
    #[error("{0}")]
    VoiceShortcut(#[from] domain::voice_shortcut::ShortcutError),
    /// Un nom ou un titre pris n'a plus de numéro libre : tous ceux essayés sont pris (fiche 0184,
    /// complément du 10/12).
    #[error("{0}")]
    NoFreeNumber(#[from] domain::NoFreeNumber),
    /// L'entrée n'est pas ajoutée au cahier de recherche ; la raison est lisible.
    #[error("{0}")]
    EntryRefused(#[from] RefusedEntry),
    /// Le texte n'est pas remplacé dans la note ; la raison est lisible (fiche 0075).
    #[error("{0}")]
    ReplacementRefused(#[from] RefusedReplacement),
    /// La ligne n'est pas ajoutée au reporting ; la raison est lisible.
    #[error("{0}")]
    ReportingLineRefused(#[from] RefusedReportingLine),
    /// La note n'est pas lue en texte par l'outil `read_note` ; la raison est lisible (fiche 0076).
    #[error("{0}")]
    ReadingRefused(#[from] RefusedReading),
    /// La note n'est pas une carte mentale (fiche 0050).
    #[error("cette note n'est pas une carte mentale")]
    NotAMindMap,
    /// Le geste sur la carte mentale est refusé ; la raison est lisible (fiche 0080).
    #[error("{0}")]
    MindMapEditRefused(#[from] RefusedMindMapEdit),
    /// Le fichier n'est pas un canvas (fiche 0052).
    #[error("ce fichier n'est pas un canvas")]
    NotACanvas,
    /// Le contenu du canvas n'est pas valide : la raison est lisible (fiche 0052).
    #[error("{0}")]
    InvalidCanvas(#[from] domain::canvas::CanvasError),
    /// Le geste d'une IA sur un canvas est refusé ; la raison dit quoi faire (fiche 0079).
    #[error("{0}")]
    CanvasEditRefused(#[from] domain::canvas_edit::CanvasEditError),
    /// La note n'est pas un CRM (fiche 0058).
    #[error("cette note n'est pas un CRM")]
    NotACrm,
    /// La fiche d'un CRM n'existe plus : le geste est abandonné (fiche 0058).
    #[error("Cette fiche n'existe plus.")]
    FicheGone,
    /// Ce que l'interface donne pour un jour n'est pas un jour ; la raison est lisible.
    #[error("{0}")]
    CrmDay(#[from] domain::crm::InvalidDay),
    /// Le nom d'une fiche est refusé ; la raison est lisible.
    #[error("{0}")]
    CrmName(#[from] domain::crm::NameError),
    /// Une étape est refusée ; la raison est lisible.
    #[error("{0}")]
    CrmStage(#[from] domain::crm::StageError),
    /// Le geste sur le texte d'une action est refusé ; la raison est lisible.
    #[error("{0}")]
    CrmBody(#[from] domain::crm::BodyError),
    /// Ce que l'interface désigne n'est pas une référence de fiche ni de note valable.
    #[error("« {0} » n'est pas une référence valable")]
    InvalidReference(String),
    /// Ce que l'interface donne pour une couleur n'est pas dans la palette.
    #[error("« {0} » n'est pas une couleur de la palette")]
    UnknownColor(String),
    /// Ce que l'interface donne pour un canal n'est pas l'un des sept.
    #[error("« {0} » n'est pas un canal")]
    UnknownChannel(String),
    /// Ce que l'interface donne pour un statut n'est pas une colonne du CRM.
    #[error("« {0} » n'est pas une colonne de ce CRM")]
    UnknownStatus(String),
    /// Ce que l'interface donne pour un nom de serveur MCP n'est pas un nom (fiche 0105).
    #[error("« {0} » n'est pas un nom de serveur MCP")]
    InvalidServerName(String),
    /// L'espace de travail n'a pas de note des favoris (fiche 0102).
    #[error("Aucune note des favoris n'est choisie.")]
    NoFavoritesNote,
    /// Le contenu choisi comme note des favoris n'est pas une note simple (fiche 0102).
    #[error("Seule une note simple peut être la note des favoris.")]
    NotAFavoritesNote,
    /// La note des favoris n'a pas d'étoile : elle ne se met pas elle-même en favori (fiche 0102).
    #[error("La note des favoris ne se met pas elle-même en favori.")]
    FavoritesNoteIsNoFavorite,
    /// Une fiche du CRM n'a pas d'étoile : seul le CRM entier est un favori (fiche 0102).
    #[error("Une fiche du CRM n'a pas d'étoile : seul le CRM entier se met en favori.")]
    FicheHasNoStar,
    /// Un événement d'un agenda 12 n'a pas d'étoile : seul l'agenda 12 entier est un favori
    /// (fiche 0104).
    #[error(
        "Un événement d'un agenda 12 n'a pas d'étoile : seul l'agenda 12 entier se met en favori."
    )]
    EventHasNoStar,
    /// La note n'est pas un agenda 12 (fiche 0104).
    #[error("cette note n'est pas un agenda 12")]
    NotAnAgenda12,
    /// La note n'est pas un événement d'un agenda 12, ou n'est pas rangée dans son dossier
    /// (fiche 0104).
    #[error("cette note n'est pas un événement d'un agenda 12")]
    NotAnAgenda12Event,
    /// Ce que l'interface donne pour un mois n'est pas un nombre de 1 à 12 (fiche 0104).
    #[error("« {0} » n'est pas un mois : un nombre de 1 (janvier) à 12 (décembre) est attendu.")]
    UnknownMonth(u32),
    /// Ce que l'interface donne pour un pays n'est pas un code de la norme ISO 3166-1 (fiche 0104).
    #[error(
        "« {0} » n'est pas un pays connu : un code sur deux lettres (FR, DE, US…) est attendu."
    )]
    UnknownCountry(String),
    /// Ce que l'interface donne pour un nombre de colonnes n'est ni 3, ni 4, ni 6 (fiche 0104).
    #[error("« {0} » colonnes : la grille a 3, 4 ou 6 colonnes.")]
    UnknownColumns(u32),
    /// L'événement ne se lit pas : sans titre ou sans mois lisible ; la raison est lisible
    /// (fiche 0104).
    #[error("{0}")]
    EventUnreadable(#[from] domain::agenda_12::EventUnreadable),
    /// L'événement n'existe plus : le geste est abandonné (fiche 0104).
    #[error("Cet événement n'existe plus.")]
    EventGone,
    /// On veut clore un événement déjà clos (fiche 0104).
    #[error("Cet événement est déjà clos.")]
    EventAlreadyClosed,
    /// On veut rouvrir un événement qui n'est pas clos (fiche 0104).
    #[error("Cet événement n'est pas clos.")]
    EventNotClosed,
    /// Le titre d'un événement est refusé ; la raison est lisible (fiche 0104).
    #[error("{0}")]
    EventTitle(#[from] domain::agenda_12::TitleError),
    /// La date d'un événement est refusée ; la raison est lisible (fiche 0104).
    #[error("{0}")]
    EventDate(#[from] domain::agenda_12::DateError),
    /// Un geste de l'IN/OUT refusé ; la raison est lisible (spécification `doc/specs/in-out.md`).
    #[error("{0}")]
    InOut(#[from] domain::in_out::InOutError),
    /// Un geste de l'Inbox refusé ; la raison est lisible (spécification `doc/specs/inbox.md`).
    #[error("{0}")]
    Inbox(#[from] domain::inbox::InboxError),
    /// La recherche par le sens a reçu une question vide.
    #[error("la question est vide : écrivez ce que vous cherchez")]
    EmptyQuestion,
    /// Le modèle de sens a échoué ou manque ; le message dit quoi faire.
    #[error("{0}")]
    Meaning(#[from] MeaningError),
    /// L'index de sens a échoué ; le message dit quoi faire.
    #[error("{0}")]
    MeaningIndex(#[from] MeaningIndexError),
}

impl From<AssistError> for AppError {
    fn from(error: AssistError) -> Self {
        match error {
            AssistError::Unavailable(reason) => Self::AssistantUnavailable(reason),
            AssistError::Refused => Self::AssistantRefused,
            AssistError::Failed(reason) => Self::AssistantFailed(reason),
        }
    }
}

impl From<StoreError> for AppError {
    fn from(error: StoreError) -> Self {
        match error {
            StoreError::NotFound(name) => Self::NoteNotFound(name),
            StoreError::AlreadyExists(name) => Self::NameTaken(name),
            StoreError::Unreadable(name) => Self::NoteUnreadable(name),
            StoreError::FolderNotFound(folder) => Self::FolderNotFound(folder),
            StoreError::FolderAlreadyExists(folder) => Self::FolderNameTaken(folder),
            StoreError::AttachmentAlreadyExists(name) => Self::AttachmentNameTaken(name),
            StoreError::AttachmentNotFound(name) => Self::AttachmentNotFound(name),
            StoreError::VersionNotFound(version) => Self::VersionNotFound(version),
            StoreError::Unavailable(reason) => Self::StorageUnavailable(reason),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name() -> NotePath {
        NotePath::parse("note.md").unwrap()
    }

    #[test]
    fn a_missing_version_is_reported_by_its_date() {
        let version = Version::parse("2026-11-18 14h30").unwrap();
        let message = AppError::from(StoreError::VersionNotFound(version)).to_string();
        assert_eq!(
            message,
            "la version du 18 novembre 2026 à 14:30 n'existe plus"
        );
    }

    #[test]
    fn an_assistant_error_is_reported_with_its_reason() {
        let unavailable = AssistError::Unavailable(Unavailability::AppleIntelligenceDisabled);
        assert_eq!(
            AppError::from(unavailable).to_string(),
            "Apple Intelligence n'est pas activé : Réglages Système, « Apple Intelligence et Siri »"
        );
        assert_eq!(
            AppError::from(AssistError::Refused).to_string(),
            "le modèle d'Apple a refusé de traiter ce texte"
        );
        assert_eq!(
            AppError::from(AssistError::Failed("trop long".to_owned())).to_string(),
            "l'aide à l'écriture a échoué : trop long"
        );
    }

    #[test]
    fn a_missing_note_is_reported_by_name() {
        let message = AppError::from(StoreError::NotFound(name())).to_string();
        assert_eq!(message, "la note « note.md » n'existe pas");
    }

    #[test]
    fn a_taken_name_is_reported_by_name() {
        let message = AppError::from(StoreError::AlreadyExists(name())).to_string();
        assert_eq!(message, "le nom « note.md » est déjà pris");
    }

    #[test]
    fn an_unreadable_note_is_reported_with_the_reason_it_stays_closed() {
        let message = AppError::from(StoreError::Unreadable(name())).to_string();
        assert_eq!(
            message,
            "la note « note.md » n'est pas un texte lisible (UTF-8) : elle n'est pas ouverte, pour ne pas l'abîmer"
        );
    }

    fn folder(path: &str) -> Folder {
        Folder::parse(path).unwrap()
    }

    #[test]
    fn renaming_errors_say_what_to_change() {
        assert_eq!(AppError::EmptyTitle.to_string(), "le titre est vide");
        assert_eq!(
            AppError::FicheNamedInItsScreen.to_string(),
            "le nom d'une fiche de CRM se change dans son écran"
        );
    }

    #[test]
    fn agenda_12_errors_are_said_in_french_ready_to_show() {
        for (error, said) in [
            (
                AppError::EventHasNoStar,
                "Un événement d'un agenda 12 n'a pas d'étoile : seul l'agenda 12 entier se met en favori.",
            ),
            (AppError::NotAnAgenda12, "cette note n'est pas un agenda 12"),
            (
                AppError::NotAnAgenda12Event,
                "cette note n'est pas un événement d'un agenda 12",
            ),
            (AppError::EventGone, "Cet événement n'existe plus."),
            (
                AppError::UnknownMonth(13),
                "« 13 » n'est pas un mois : un nombre de 1 (janvier) à 12 (décembre) est attendu.",
            ),
            (
                AppError::UnknownCountry("XX".to_owned()),
                "« XX » n'est pas un pays connu : un code sur deux lettres (FR, DE, US…) est attendu.",
            ),
            (
                AppError::UnknownColumns(5),
                "« 5 » colonnes : la grille a 3, 4 ou 6 colonnes.",
            ),
            (
                AppError::from(domain::agenda_12::EventUnreadable::NoTitle),
                "Cet événement n'a pas de titre.",
            ),
            (AppError::EventAlreadyClosed, "Cet événement est déjà clos."),
            (AppError::EventNotClosed, "Cet événement n'est pas clos."),
            (
                AppError::from(domain::agenda_12::TitleError::Empty),
                "Le titre est vide.",
            ),
            (
                AppError::from(domain::agenda_12::DateError::NoSuchDay),
                "Ce jour n'existe pas dans ce mois.",
            ),
        ] {
            assert_eq!(error.to_string(), said);
        }
    }

    #[test]
    fn folder_errors_are_reported_by_path() {
        let missing = AppError::from(StoreError::FolderNotFound(folder("a/b"))).to_string();
        assert_eq!(missing, "le dossier « a/b » n'existe pas");
        let taken = AppError::from(StoreError::FolderAlreadyExists(folder("a"))).to_string();
        assert_eq!(taken, "un dossier « a » existe déjà");
        assert_eq!(
            AppError::FolderInsideItself(folder("a")).to_string(),
            "le dossier « a » ne peut pas aller dans lui-même ni dans l'un de ses sous-dossiers"
        );
        assert_eq!(
            AppError::RootIsFixed.to_string(),
            "l'espace de travail lui-même ne peut être ni renommé ni déplacé"
        );
        assert_eq!(
            AppError::OnlyFichesInTheirFolder(folder("a/b")).to_string(),
            "le dossier « a/b » est réservé aux fiches de son CRM (ou aux événements de son agenda 12) : aucune autre note ni aucun dossier n'y entre"
        );
        assert_eq!(
            AppError::FolderAlreadyHoldsNotes(folder("a/Clients"), ContentType::Crm).to_string(),
            "un dossier « Clients » contient déjà des notes : choisis un autre nom pour le CRM"
        );
        assert_eq!(
            AppError::FolderAlreadyHoldsNotes(folder("salons"), ContentType::Agenda12).to_string(),
            "un dossier « salons » contient déjà des notes : choisis un autre nom pour l'agenda 12"
        );
    }

    #[test]
    fn workspace_errors_name_the_workspace() {
        assert_eq!(
            AppError::EmptyWorkspaceName.to_string(),
            "le nom de l'espace de travail est vide"
        );
        assert_eq!(
            AppError::WorkspaceNotFound("Perso".into()).to_string(),
            "aucun espace de travail ne s'appelle « Perso »"
        );
        assert_eq!(
            AppError::WorkspaceNameTaken("Notes".into()).to_string(),
            "un espace de travail s'appelle déjà « Notes »"
        );
        assert_eq!(
            AppError::WorkspaceFolderTaken("Notes".into()).to_string(),
            "ce dossier est déjà l'espace de travail « Notes »"
        );
        assert_eq!(
            AppError::OpenWorkspaceKept("Notes".into()).to_string(),
            "l'espace de travail « Notes » est ouvert : passez à un autre avant de le retirer"
        );
    }

    #[test]
    fn a_workspace_not_allowed_lists_the_allowed_names_or_points_to_the_settings() {
        let one = AppError::WorkspaceNotAllowed {
            name: "Perso".into(),
            allowed: vec!["Notes".into()],
        };
        assert_eq!(
            one.to_string(),
            "aucun espace de travail autorisé ne s'appelle « Perso » ; ceux que les IA peuvent utiliser : « Notes »"
        );
        let two = AppError::WorkspaceNotAllowed {
            name: "Perso".into(),
            allowed: vec!["Notes".into(), "Travail".into()],
        };
        assert!(two.to_string().ends_with("« Notes », « Travail »"));
        let none = AppError::WorkspaceNotAllowed {
            name: "Perso".into(),
            allowed: Vec::new(),
        };
        assert_eq!(
            none.to_string(),
            "aucun espace de travail autorisé ne s'appelle « Perso » : aucun espace de travail n'est autorisé pour les IA, l'utilisateur doit en cocher un dans les Réglages, onglet « Brancher une IA »"
        );
    }

    #[test]
    fn attachment_errors_say_what_happened() {
        let taken = AppError::from(StoreError::AttachmentAlreadyExists("a.png".into()));
        assert_eq!(taken.to_string(), "une pièce jointe « a.png » existe déjà");
        let missing = AppError::from(StoreError::AttachmentNotFound("a.pdf".into()));
        assert_eq!(
            missing.to_string(),
            "la pièce jointe « a.pdf » est introuvable"
        );
        assert_eq!(
            AppError::AttachmentTooLarge {
                limit_megabytes: 50
            }
            .to_string(),
            "le fichier fait plus de 50 Mo : il ne peut pas être joint à une note"
        );
        assert_eq!(
            AppError::NotAnAttachment("https://a.fr".into()).to_string(),
            "« https://a.fr » n'est pas une pièce jointe de la note"
        );
        let refused = RefusedAttachment::UnsupportedType("a.txt".into());
        assert_eq!(
            AppError::AttachmentRefused(refused.clone()).to_string(),
            refused.to_string()
        );
    }

    #[test]
    fn meaning_errors_keep_their_own_message() {
        let missing = MeaningError::ModelMissing(domain::MeaningModel::Small);
        assert_eq!(
            AppError::from(missing.clone()).to_string(),
            missing.to_string()
        );
        let index = MeaningIndexError::Unavailable("disque plein".into());
        assert_eq!(AppError::from(index.clone()).to_string(), index.to_string());
        assert_eq!(
            AppError::EmptyQuestion.to_string(),
            "la question est vide : écrivez ce que vous cherchez"
        );
    }

    #[test]
    fn an_unavailable_storage_is_reported_with_its_cause() {
        let message = AppError::from(StoreError::Unavailable("disque plein".into())).to_string();
        assert_eq!(message, "stockage indisponible : disque plein");
    }
}
