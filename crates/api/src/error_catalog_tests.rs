//! Contrat des erreurs (fiche 0118) : chaque clé que Rust envoie à l'interface est dans
//! `locales/fr/erreurs.ftl`, avec les mêmes paramètres, et le texte français du catalogue est
//! celui que Rust garde pour les outils des IA. Chaque erreur que l'utilisateur peut lire a son
//! exemple ici ; le catalogue n'a aucune clé sans exemple.

use std::collections::{BTreeMap, BTreeSet};

use application::use_cases::{MeaningUse, ServersUnavailable};
use application::{
    AppError, AssistError, AssistantError, ClaudeAccount, ClaudeStatus, CodexAccount, CodexStatus,
    EmptyLocation, MeaningError, MeaningIndexError, StoreError, Unavailability,
};
use domain::agenda_12::{DateError, EventUnreadable, TitleError};
use domain::assistant::Assistant;
use domain::crm::{BodyError, InvalidDay, NameError, StageError};
use domain::export::InvalidExportDestination;
use domain::history::{InvalidVersion, Version};
use domain::in_out::InOutError;
use domain::inbox::InboxError;
use domain::voice_input::VoiceFailure;
use domain::voice_shortcut::ShortcutError;
use domain::{
    ContentType, Folder, InvalidFileName, InvalidFingerprint, InvalidFolderName, MeaningModel,
    ModelFile, NotePath, RefusedAttachment,
};

use crate::ApiError;

const CATALOG: &str = include_str!("../../../locales/fr/erreurs.ftl");

/// Les textes du catalogue : clé, puis texte (une ligne par clé).
fn catalog() -> BTreeMap<String, String> {
    CATALOG
        .lines()
        .filter(|line| !line.starts_with('#') && !line.trim().is_empty())
        .map(|line| {
            let (key, text) = line.split_once(" = ").expect("une ligne `clé = texte`");
            (key.to_owned(), text.to_owned())
        })
        .collect()
}

/// Les noms des paramètres (`{ $nom }`) d'un texte du catalogue.
fn variables(text: &str) -> BTreeSet<String> {
    text.split("{ $")
        .skip(1)
        .map(|rest| {
            rest.split(" }")
                .next()
                .expect("un paramètre fermé")
                .to_owned()
        })
        .collect()
}

/// Le texte du catalogue rempli avec les paramètres de l'erreur.
fn rendered(catalog: &BTreeMap<String, String>, error: &ApiError) -> String {
    let mut text = catalog
        .get(&error.key)
        .unwrap_or_else(|| panic!("la clé {} n'est pas dans erreurs.ftl", error.key))
        .clone();
    for (name, value) in &error.params {
        // L'interface écrit le moment d'une version dans sa langue ; ici, comme Rust le dit en français.
        let value = if error.key == "erreurs-version-disparue" {
            Version::parse(value)
                .expect("un identifiant de version")
                .label()
        } else {
            value.clone()
        };
        text = text.replace(&format!("{{ ${name} }}"), &value);
    }
    text
}

fn note() -> NotePath {
    NotePath::parse("a/note.md").unwrap()
}

fn folder() -> Folder {
    Folder::parse("a/b").unwrap()
}

fn app_errors() -> Vec<AppError> {
    vec![
        AppError::NoWorkspaceOpen,
        AppError::NoteNotFound(note()),
        AppError::NameTaken(note()),
        AppError::NoFreeNumber(domain::NoFreeNumber("plan.md".into())),
        AppError::EmptyTitle,
        AppError::FicheNamedInItsScreen,
        AppError::NoteUnreadable(note()),
        AppError::FolderNotFound(folder()),
        AppError::FolderNameTaken(folder()),
        AppError::FolderInsideItself(folder()),
        AppError::RootIsFixed,
        AppError::RootCannotBeTrashed,
        AppError::AttachmentRefused(RefusedAttachment::UnsupportedType("a.txt".into())),
        AppError::AttachmentTooLarge {
            limit_megabytes: 50,
        },
        AppError::AttachmentNameTaken("a.png".into()),
        AppError::AttachmentNotFound("a.pdf".into()),
        AppError::NotAnAttachment("https://a.fr".into()),
        AppError::EmptyWorkspaceName,
        AppError::WorkspaceNotFound("Perso".into()),
        AppError::WorkspaceNameTaken("Notes".into()),
        AppError::WorkspaceFolderTaken("Notes".into()),
        AppError::OpenWorkspaceKept("Notes".into()),
        AppError::VersionNotFound(Version::parse("2026-11-18 14h30").unwrap()),
        AppError::StorageUnavailable("disque plein".into()),
        AppError::IndexNotOpened,
        AppError::SelectionTooLong { limit: 5000 },
        AppError::AssistantRefused,
        AppError::AssistantFailed("trop long".into()),
        AppError::NotAMindMap,
        domain::mind_map_editing::RefusedMindMapEdit::EmptyTitle.into(),
        AppError::NotACanvas,
        AppError::NotACrm,
        AppError::FicheGone,
        AppError::InvalidReference("x".into()),
        AppError::UnknownColor("rose".into()),
        AppError::UnknownChannel("pigeon".into()),
        AppError::UnknownStatus("Perdu".into()),
        AppError::InvalidServerName("a b".into()),
        AppError::NoFavoritesNote,
        AppError::NotAFavoritesNote,
        AppError::FavoritesNoteIsNoFavorite,
        AppError::FicheHasNoStar,
        AppError::EventHasNoStar,
        AppError::NotAnAgenda12,
        AppError::NotAnAgenda12Event,
        AppError::UnknownMonth(13),
        AppError::UnknownCountry("XX".into()),
        AppError::UnknownColumns(5),
        AppError::EventGone,
        AppError::EventAlreadyClosed,
        AppError::EventNotClosed,
        AppError::EmptyQuestion,
    ]
}

/// Les refus réservés aux outils des IA : dits tels quels.
fn tool_only_errors() -> Vec<AppError> {
    vec![
        AppError::WorkspaceNotAllowed {
            name: "Perso".into(),
            allowed: vec!["Notes".into(), "Travail".into()],
        },
        domain::replacing::RefusedReplacement::EmptyText.into(),
        domain::reporting::RefusedReportingLine::Empty.into(),
        InOutError::UnknownKind("x".into()).into(),
        InOutError::UnknownSize("x".into()).into(),
        InOutError::WeightOutOfRange(0).into(),
        InOutError::UnknownPeriod("x".into()).into(),
    ]
}

/// Les refus du dossier des fiches (fiches 0158 et 0163) qui ne se lisent qu'avec un type de contenu.
fn filled_folder_errors() -> Vec<AppError> {
    vec![
        AppError::FolderAlreadyHoldsNotes(folder(), ContentType::Crm),
        AppError::FolderAlreadyHoldsNotes(folder(), ContentType::Agenda12),
    ]
}

fn voice_and_crm_errors() -> Vec<AppError> {
    let mut errors: Vec<AppError> = Vec::new();
    for failure in [
        VoiceFailure::SystemTooOld,
        VoiceFailure::EngineMissing,
        VoiceFailure::AccessDenied,
        VoiceFailure::NoMicrophone,
        VoiceFailure::Stopped,
        VoiceFailure::LanguageUnsupported,
        VoiceFailure::LanguageDownload,
        VoiceFailure::AlreadyListening,
        VoiceFailure::LanguageLocked,
    ] {
        errors.push(failure.into());
    }
    for shortcut in [
        ShortcutError::NoControlOrCommand,
        ShortcutError::NoKey,
        ShortcutError::UnknownKey,
        ShortcutError::TooManyKeys,
        ShortcutError::FnKey,
    ] {
        errors.push(shortcut.into());
    }
    errors.push(domain::research_notebook::RefusedEntry::NotANotebook.into());
    errors.push(domain::research_notebook::RefusedEntry::Empty.into());
    errors.push(domain::canvas::CanvasError("la racine n'est pas un objet".into()).into());
    errors.push(InvalidDay("hier".into()).into());
    errors.push(AppError::FicheFolderProtected(folder()));
    errors.push(AppError::OnlyFichesInTheirFolder(folder()));
    errors.push(AppError::FicheStaysWithItsCrm(
        NotePath::parse("a/b.md").unwrap(),
    ));
    for name in [NameError::Empty, NameError::NotOneLine, NameError::Taken] {
        errors.push(name.into());
    }
    for stage in [
        StageError::Empty,
        StageError::NotOneLine,
        StageError::TooLong,
        StageError::FixedName,
        StageError::Taken,
        StageError::Unknown,
    ] {
        errors.push(stage.into());
    }
    for body in [
        BodyError::Empty,
        BodyError::NotOneLine,
        BodyError::NoSuchChecklist,
        BodyError::NoSuchItem,
        BodyError::NoSuchComment,
    ] {
        errors.push(body.into());
    }
    errors
}

fn in_out_errors() -> Vec<AppError> {
    [
        InOutError::Inactive,
        InOutError::FutureMonth,
        InOutError::TooOldMonth,
        InOutError::InvalidMonth,
        InOutError::NotAnInOrOut,
        InOutError::Gone,
    ]
    .into_iter()
    .map(AppError::from)
    .collect()
}

fn inbox_errors() -> Vec<AppError> {
    [
        InboxError::Inactive,
        InboxError::EmptyText,
        InboxError::RefusedFile("liste.zip".into()),
        InboxError::NotAnItem,
        InboxError::Gone,
        InboxError::NotAText,
        InboxError::NotPastableHere,
    ]
    .into_iter()
    .map(AppError::from)
    .collect()
}

fn agenda_and_meaning_errors() -> Vec<AppError> {
    let mut errors: Vec<AppError> = Vec::new();
    for unreadable in [
        EventUnreadable::WrongType,
        EventUnreadable::NoTitle,
        EventUnreadable::NoMonth,
    ] {
        errors.push(unreadable.into());
    }
    errors.push(TitleError::Empty.into());
    errors.push(TitleError::NotOneLine.into());
    for date in [
        DateError::YearOutOfRange,
        DateError::NoSuchDay,
        DateError::EndWithoutDay,
        DateError::EndBeforeStart,
    ] {
        errors.push(date.into());
    }
    errors.push(MeaningError::ModelMissing(MeaningModel::Small).into());
    errors.push(
        MeaningError::DownloadFailed {
            model: MeaningModel::Large,
            reason: "pas de réseau".into(),
        }
        .into(),
    );
    errors.push(MeaningError::DownloadInterrupted(MeaningModel::Small).into());
    errors.push(
        MeaningError::FileRefused {
            model: MeaningModel::Small,
            file: ModelFile::Weights,
        }
        .into(),
    );
    errors.push(
        MeaningError::RemovalFailed {
            model: MeaningModel::Small,
            reason: "droits".into(),
        }
        .into(),
    );
    errors.push(MeaningError::ComputationFailed("boum".into()).into());
    errors.push(MeaningIndexError::Unavailable("disque plein".into()).into());
    errors.push(
        MeaningIndexError::WrongDimensions {
            model: MeaningModel::Small,
            expected: 384,
            found: 3,
        }
        .into(),
    );
    errors
}

fn assistant_errors() -> Vec<AppError> {
    let mut errors: Vec<AppError> = Vec::new();
    for unavailable in [
        Unavailability::DeviceNotEligible,
        Unavailability::SystemTooOld,
        Unavailability::AppleIntelligenceDisabled,
        Unavailability::ModelNotReady,
        Unavailability::AssistantMissing,
    ] {
        errors.push(AssistError::Unavailable(unavailable).into());
    }
    errors.push(StoreError::Unavailable("x".into()).into());
    errors
}

/// Les états que l'interface lit sans que ce soit une erreur : Claude Code, la liste des serveurs
/// MCP, le sens d'une recherche, dits par les mêmes textes (fiche 0118).
fn state_texts() -> Vec<ApiError> {
    let mut states = vec![
        ApiError::from(ClaudeStatus::Ready(ClaudeAccount::default())),
        ApiError::from(ClaudeStatus::Missing),
        ApiError::from(ClaudeStatus::LoggedOut),
        ApiError::from(ClaudeStatus::Incompatible("--mcp-config".into())),
        ApiError::from(ClaudeStatus::Failed),
        ApiError::from(CodexStatus::Ready(CodexAccount::default())),
        ApiError::from(CodexStatus::Missing),
        ApiError::from(CodexStatus::LoggedOut),
        ApiError::from(CodexStatus::Failed),
        ApiError::from(ServersUnavailable::NotInstalled),
        ApiError::from(ServersUnavailable::LoggedOut),
        ApiError::from(ServersUnavailable::NotAnswering),
        ApiError::from(ServersUnavailable::ListFailed("délai dépassé".into())),
        ApiError::from(ServersUnavailable::CodexNotInstalled),
        ApiError::from(ServersUnavailable::CodexLoggedOut),
        ApiError::from(ServersUnavailable::CodexNotAnswering),
        ApiError::from(ServersUnavailable::CodexListFailed("délai dépassé".into())),
    ];
    for meaning in [
        MeaningUse::ModelMissing(MeaningModel::Small),
        MeaningUse::NotComputed(MeaningModel::Large),
        MeaningUse::Failed("disque plein".into()),
    ] {
        let text = meaning.reason_text().unwrap();
        states.push(ApiError::said(&text, meaning.reason().unwrap()));
    }
    states
}

fn api_errors() -> Vec<ApiError> {
    let mut errors: Vec<ApiError> = app_errors().into_iter().map(ApiError::from).collect();
    errors.extend(tool_only_errors().into_iter().map(ApiError::from));
    errors.extend(state_texts());
    errors.extend(voice_and_crm_errors().into_iter().map(ApiError::from));
    errors.extend(filled_folder_errors().into_iter().map(ApiError::from));
    errors.extend(agenda_and_meaning_errors().into_iter().map(ApiError::from));
    errors.extend(in_out_errors().into_iter().map(ApiError::from));
    errors.extend(inbox_errors().into_iter().map(ApiError::from));
    errors.extend(assistant_errors().into_iter().map(ApiError::from));
    errors.extend([
        ApiError::from(AssistantError::Missing(Assistant::ClaudeCode)),
        ApiError::from(AssistantError::Busy(Assistant::ClaudeCode)),
        ApiError::from(AssistantError::Stopped(Assistant::ClaudeCode)),
        ApiError::from(AssistantError::Failed(
            Assistant::ClaudeCode,
            "coupé".into(),
        )),
        ApiError::from(AssistantError::LogoutFailed(Assistant::ClaudeCode)),
        ApiError::from(AssistantError::LoginFailed(Assistant::ClaudeCode)),
        ApiError::from(AssistantError::Missing(Assistant::Codex)),
        ApiError::from(AssistantError::Busy(Assistant::Codex)),
        ApiError::from(AssistantError::Stopped(Assistant::Codex)),
        ApiError::from(AssistantError::Failed(Assistant::Codex, "coupé".into())),
        ApiError::from(AssistantError::LogoutFailed(Assistant::Codex)),
        ApiError::from(AssistantError::LoginFailed(Assistant::Codex)),
        ApiError::unknown_codex_model(),
        ApiError::from(EmptyLocation),
        ApiError::from(InvalidFingerprint("zz".into())),
        ApiError::from(InvalidFileName("a/b".into())),
        ApiError::from(InvalidFolderName(".caché".into())),
        ApiError::from(InvalidVersion("hier".into())),
        ApiError::from(InvalidExportDestination("a.md".into())),
        ApiError::unreadable_folder_name(std::path::Path::new("/a/b")),
        ApiError::incomplete_attachment(),
        ApiError::incomplete_export_image(),
        ApiError::unknown_conversation(),
        ApiError::exports_unavailable(),
        ApiError::export_not_chosen("/a/b.md"),
        ApiError::clipboard_unavailable(),
        ApiError::pdf_failed("pas prête"),
        ApiError::print_failed("pas prête"),
        ApiError::menu_failed(&"refus"),
        ApiError::privacy_settings_failed(&"refus"),
        ApiError::connection_unavailable(),
        ApiError::not_a_web_address("a b"),
        ApiError::unknown_meaning_model("e5-xl"),
        ApiError::unknown_interface_language("de"),
        ApiError::download_running(MeaningModel::Small),
        ApiError::removing_while_downloading(MeaningModel::Large),
        ApiError::internal(&"tâche interrompue"),
        ApiError::technical_log_unavailable(),
    ]);
    errors
}

#[test]
fn every_error_is_said_in_the_catalog_as_rust_says_it_for_the_ais() {
    let catalog = catalog();
    for error in api_errors() {
        assert_eq!(rendered(&catalog, &error), error.message, "{}", error.key);
    }
}

#[test]
fn an_error_sends_exactly_the_parameters_its_text_names() {
    let catalog = catalog();
    for error in api_errors() {
        let sent: BTreeSet<String> = error.params.keys().cloned().collect();
        assert_eq!(sent, variables(&catalog[&error.key]), "{}", error.key);
    }
}

#[test]
fn the_catalog_has_no_key_that_no_error_uses() {
    let used: BTreeSet<String> = api_errors().into_iter().map(|error| error.key).collect();
    let written: BTreeSet<String> = catalog().into_keys().collect();
    assert_eq!(written, used);
}
