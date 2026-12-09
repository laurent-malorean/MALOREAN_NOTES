//! Traduction des erreurs pour l'interface : le seul endroit où cela se fait. Une erreur arrive à
//! l'interface comme une clé du catalogue de textes et ses paramètres (fiche 0118) ; l'interface
//! la traduit. Le texte français que Rust garde ne sert qu'aux outils des IA, aux journaux et aux
//! tests : il n'est jamais envoyé à l'interface.

use std::collections::BTreeMap;
use std::fmt::Display;

use application::use_cases::ServersUnavailable;
use application::{
    AppError, ClaudeError, ClaudeStatus, CodexError, CodexStatus, EmptyLocation, Unavailability,
};
use domain::export::InvalidExportDestination;
use domain::history::InvalidVersion;
use domain::voice_input::VoiceFailure;
use domain::{ErrorText, HasErrorText, InvalidFileName, InvalidFingerprint, InvalidFolderName};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Erreur rendue à l'interface : la clé du texte qui la dit (`erreurs-…`, dans `locales/`) et les
/// valeurs que ce texte nomme `{ $nom }`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ApiError {
    /// Le texte lisible en français, pour les outils des IA, les journaux et les tests ; jamais
    /// envoyé à l'interface.
    #[serde(skip)]
    #[ts(skip)]
    pub message: String,
    /// La clé du texte de l'erreur dans le catalogue (`erreurs-note-introuvable`).
    pub key: String,
    /// Les valeurs du texte (le nom de la note, un nombre), par nom de paramètre.
    #[ts(type = "Record<string, string>")]
    pub params: BTreeMap<String, String>,
}

impl ApiError {
    /// L'erreur dite par `text`, avec `message` pour les IA et les journaux.
    pub(crate) fn said(text: &ErrorText, message: String) -> Self {
        log_failure(text);
        Self {
            message,
            key: text.key().to_owned(),
            params: text
                .params()
                .iter()
                .map(|(name, value)| ((*name).to_owned(), value.clone()))
                .collect(),
        }
    }

    /// Le dossier choisi a un nom qui n'est pas du texte lisible : on ne peut pas s'en souvenir.
    pub(crate) fn unreadable_folder_name(path: &std::path::Path) -> Self {
        let path = path.display();
        Self::said(
            &ErrorText::new("erreurs-nom-de-dossier-illisible").with("chemin", &path),
            format!("le nom du dossier « {path} » est illisible"),
        )
    }

    /// L'interface a envoyé une pièce jointe sans son contenu ou sans dire à quelle note elle va.
    pub(crate) fn incomplete_attachment() -> Self {
        Self::said(
            &ErrorText::new("erreurs-piece-jointe-incomplete"),
            "le fichier à joindre n'a pas été reçu en entier".to_owned(),
        )
    }

    /// L'interface a envoyé l'image d'une carte sans son contenu ou sans dire où l'écrire.
    pub(crate) fn incomplete_export_image() -> Self {
        Self::said(
            &ErrorText::new("erreurs-image-incomplete"),
            "l'image à enregistrer n'a pas été reçue en entier".to_owned(),
        )
    }

    /// L'interface demande de continuer une conversation dont l'identifiant ne ressemble pas à
    /// ceux de Claude Code.
    pub(crate) fn unknown_conversation() -> Self {
        Self::said(
            &ErrorText::new("erreurs-conversation-inconnue"),
            "la conversation à continuer est inconnue : commencez-en une nouvelle".to_owned(),
        )
    }

    /// L'interface demande à Codex un modèle dont le nom ne ressemble pas à ceux de Codex.
    pub(crate) fn unknown_codex_model() -> Self {
        Self::said(
            &ErrorText::new("erreurs-modele-codex-inconnu"),
            "ce modèle de Codex est inconnu : choisissez-en un autre".to_owned(),
        )
    }

    /// La session n'a pas de quoi écrire les exports.
    pub(crate) fn exports_unavailable() -> Self {
        Self::said(
            &ErrorText::new("erreurs-export-indisponible"),
            "l'export n'est pas disponible".to_owned(),
        )
    }

    /// L'export vise un emplacement que l'utilisateur n'a pas choisi dans la fenêtre
    /// d'enregistrement (ou qu'un export a déjà utilisé) : rien n'est écrit.
    pub(crate) fn export_not_chosen(location: &str) -> Self {
        Self::said(
            &ErrorText::new("erreurs-export-non-choisi").with("emplacement", location),
            format!(
                "l'emplacement « {location} » n'a pas été choisi dans la fenêtre d'enregistrement : rien n'est écrit"
            ),
        )
    }

    /// La session n'a pas de presse-papiers où copier.
    pub(crate) fn clipboard_unavailable() -> Self {
        Self::said(
            &ErrorText::new("erreurs-presse-papiers-indisponible"),
            "le presse-papiers n'est pas disponible".to_owned(),
        )
    }

    /// WebKit n'a pas pu imprimer l'interface en PDF.
    pub(crate) fn pdf_failed(reason: &str) -> Self {
        Self::said(
            &ErrorText::new("erreurs-pdf-echec").with("raison", reason),
            format!("le PDF n'a pas pu être écrit : {reason}"),
        )
    }

    /// WebKit n'a pas pu ouvrir la fenêtre d'impression.
    pub(crate) fn print_failed(reason: &str) -> Self {
        Self::said(
            &ErrorText::new("erreurs-impression-echec").with("raison", reason),
            format!("l'impression n'a pas pu commencer : {reason}"),
        )
    }

    /// Le Mac n'a pas pu construire ou modifier la barre des menus.
    pub(crate) fn menu_failed(reason: &impl Display) -> Self {
        Self::said(
            &ErrorText::new("erreurs-menu-echec").with("raison", reason),
            format!("la barre des menus n'a pas pu être construite : {reason}"),
        )
    }

    /// macOS n'a pas ouvert la page Confidentialité de ses réglages.
    pub(crate) fn privacy_settings_failed(reason: &impl Display) -> Self {
        Self::said(
            &ErrorText::new("erreurs-reglages-macos-pas-ouverts").with("raison", reason),
            format!("les réglages de macOS ne se sont pas ouverts : {reason}"),
        )
    }

    /// Le journal technique n'a pas de dossier : il est muet (fiche 0153).
    pub(crate) fn technical_log_unavailable() -> Self {
        Self::said(
            &ErrorText::new("erreurs-journal-technique-indisponible"),
            "le journal technique n'est pas disponible".to_owned(),
        )
    }

    /// Cette session n'a pas de quoi brancher une IA.
    pub(crate) fn connection_unavailable() -> Self {
        Self::said(
            &ErrorText::new("erreurs-branchement-indisponible"),
            "brancher une IA n'est pas disponible".to_owned(),
        )
    }

    /// L'interface a demandé d'ouvrir dans le navigateur ce qui n'est pas une adresse web.
    pub(crate) fn not_a_web_address(text: &str) -> Self {
        Self::said(
            &ErrorText::new("erreurs-pas-une-adresse-web").with("texte", text),
            format!("« {text} » n'est pas une adresse web"),
        )
    }

    /// L'interface désigne un modèle de sens qui n'existe pas.
    pub(crate) fn unknown_meaning_model(name: &str) -> Self {
        Self::said(
            &ErrorText::new("erreurs-modele-de-sens-inconnu").with("nom", name),
            format!(
                "modèle de sens inconnu : « {name} » ; ceux qui existent : « e5-small », « e5-large »"
            ),
        )
    }

    /// L'interface désigne une langue de l'interface que le catalogue n'a pas.
    pub(crate) fn unknown_interface_language(code: &str) -> Self {
        Self::said(
            &ErrorText::new("erreurs-langue-inconnue").with("nom", code),
            format!("langue de l'interface inconnue : « {code} »"),
        )
    }

    /// Un téléchargement de modèle de sens est déjà en cours : un seul à la fois.
    pub(crate) fn download_running(model: domain::MeaningModel) -> Self {
        let label = model.label();
        Self::said(
            &ErrorText::new("erreurs-telechargement-deja-en-cours").with("modele", label),
            format!(
                "le téléchargement du modèle « {label} » est déjà en cours : attendez qu'il se termine, ou annulez-le"
            ),
        )
    }

    /// L'interface demande de supprimer le modèle de sens qu'elle est en train de télécharger.
    pub(crate) fn removing_while_downloading(model: domain::MeaningModel) -> Self {
        let label = model.label();
        Self::said(
            &ErrorText::new("erreurs-suppression-pendant-telechargement").with("modele", label),
            format!(
                "le modèle « {label} » est en cours de téléchargement : annulez le téléchargement avant de le supprimer"
            ),
        )
    }

    pub(crate) fn internal(reason: &impl Display) -> Self {
        Self::said(
            &ErrorText::new("erreurs-interne").with("raison", reason),
            format!("erreur interne : {reason}"),
        )
    }
}

/// Une erreur rendue à l'interface laisse une trace dans le journal technique : sa clé de
/// catalogue (`code`). Une erreur qui porte une `raison` est un échec du système : avertissement,
/// avec cette phrase du système (`cause`). Les autres sont des refus : information, rien de plus.
/// Jamais les autres paramètres : ils nomment des notes, des dossiers, des termes.
fn log_failure(text: &ErrorText) {
    let key = text.key();
    let cause = text
        .params()
        .iter()
        .find(|(name, _)| *name == "raison")
        .map(|(_, value)| value.as_str());
    if let Some(cause) = cause {
        tracing::warn!(
            operation = "command",
            result = "failed",
            code = key,
            cause,
            "commande en échec"
        );
    } else {
        tracing::info!(
            operation = "command",
            result = "refused",
            code = key,
            "commande refusée"
        );
    }
}

/// Dit une erreur : son texte pour l'interface et sa phrase française pour les IA et les journaux.
macro_rules! said_by_its_text {
    ($($error:ty),+ $(,)?) => {$(
        impl From<$error> for ApiError {
            fn from(error: $error) -> Self {
                Self::said(&error.error_text(), error.to_string())
            }
        }
    )+};
}

said_by_its_text!(
    AppError,
    ClaudeError,
    EmptyLocation,
    InvalidFingerprint,
    InvalidFileName,
    InvalidFolderName,
    InvalidVersion,
    InvalidExportDestination,
    ClaudeStatus,
    CodexError,
    CodexStatus,
    ServersUnavailable,
    Unavailability,
    VoiceFailure,
);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn use_case_errors_reach_the_interface_as_their_message() {
        assert_eq!(
            ApiError::from(AppError::NoWorkspaceOpen).message,
            "aucun espace de travail n'est ouvert"
        );
    }

    #[test]
    fn export_errors_say_what_happened() {
        assert_eq!(
            ApiError::exports_unavailable().message,
            "l'export n'est pas disponible"
        );
        assert_eq!(
            ApiError::clipboard_unavailable().message,
            "le presse-papiers n'est pas disponible"
        );
        assert_eq!(
            ApiError::pdf_failed("la fenêtre n'est pas prête").message,
            "le PDF n'a pas pu être écrit : la fenêtre n'est pas prête"
        );
        assert_eq!(
            ApiError::print_failed("la fenêtre n'est pas prête").message,
            "l'impression n'a pas pu commencer : la fenêtre n'est pas prête"
        );
    }

    #[test]
    fn an_error_reaches_the_interface_as_a_key_and_its_values() {
        let error = ApiError::from(AppError::NoteNotFound(
            domain::NotePath::parse("a/note.md").unwrap(),
        ));
        assert_eq!(error.key, "erreurs-note-introuvable");
        assert_eq!(
            error.params,
            BTreeMap::from([("chemin".to_owned(), "a/note.md".to_owned())])
        );
        let none = ApiError::from(AppError::NoWorkspaceOpen);
        assert_eq!(none.key, "erreurs-aucun-espace-ouvert");
        assert!(none.params.is_empty());
    }

    #[test]
    fn a_nested_error_says_its_own_key() {
        let error = ApiError::from(AppError::from(domain::crm::NameError::Taken));
        assert_eq!(error.key, "erreurs-nom-de-fiche-pris");
        assert_eq!(error.message, "Une autre fiche porte déjà ce nom.");
    }

    #[test]
    fn the_message_for_the_ais_never_goes_to_the_interface() {
        let json = serde_json::to_value(ApiError::exports_unavailable()).unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "key": "erreurs-export-indisponible", "params": {} })
        );
    }

    #[test]
    fn an_error_made_for_the_ais_is_said_as_it_is() {
        let error = ApiError::from(AppError::WorkspaceNotAllowed {
            name: "Perso".to_owned(),
            allowed: Vec::new(),
        });
        assert_eq!(error.key, "erreurs-detail");
        assert_eq!(error.params["detail"], error.message);
    }

    #[test]
    fn internal_errors_say_so() {
        assert_eq!(
            ApiError::internal(&"tâche interrompue").message,
            "erreur interne : tâche interrompue"
        );
    }

    /// Les champs de chaque événement du journal technique que `work` émet, dans l'ordre.
    fn logged(work: impl FnOnce()) -> Vec<(String, Vec<(String, String)>)> {
        application::testing::recorded_events(work)
            .into_iter()
            .map(|event| {
                (
                    event.level.to_string(),
                    event.fields.into_iter().collect::<Vec<_>>(),
                )
            })
            .collect()
    }

    fn field(name: &str, value: &str) -> (String, String) {
        (name.to_owned(), value.to_owned())
    }

    #[test]
    fn a_refusal_leaves_its_key_and_nothing_else_in_the_technical_log() {
        let events = logged(|| {
            drop(ApiError::from(AppError::NoteNotFound(
                domain::NotePath::parse("secret/note.md").unwrap(),
            )));
        });
        assert_eq!(
            events,
            [(
                "INFO".to_owned(),
                vec![
                    field("code", "erreurs-note-introuvable"),
                    field("message", "commande refusée"),
                    field("operation", "command"),
                    field("result", "refused"),
                ]
            )]
        );
    }

    #[test]
    fn a_failure_of_the_system_leaves_its_key_and_its_cause_in_the_technical_log() {
        let events = logged(|| {
            drop(ApiError::internal(&"tâche interrompue"));
        });
        assert_eq!(
            events,
            [(
                "WARN".to_owned(),
                vec![
                    field("cause", "tâche interrompue"),
                    field("code", "erreurs-interne"),
                    field("message", "commande en échec"),
                    field("operation", "command"),
                    field("result", "failed"),
                ]
            )]
        );
    }
}
