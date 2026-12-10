//! Commandes des annotations d'une note : lire celles du texte montré, trouver la cible d'une
//! sélection, annoter, changer le texte d'une annotation, la supprimer.
//!
//! Aucune ne lit ni n'écrit rien : le texte est celui que montre l'écran (pas celui du disque), les
//! positions sont en unités UTF-16, et un refus est rendu dans la réponse comme un code.

use std::sync::Arc;

use super::{SharedSession, in_background};
use crate::{AnnotationOutcomeItem, AnnotationTargetItem, AnnotationsItem, ApiError};

/// Les annotations du texte montré, dans l'ordre de leurs passages ; aucune, et `annotable` faux,
/// pour un contenu qui ne s'annote pas.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : seulement si le travail en arrière-plan échoue.
#[tauri::command]
pub async fn read_annotations(
    session: SharedSession<'_>,
    text: String,
) -> Result<AnnotationsItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.read_annotations(&text))).await
}

/// Ce que donnerait « Annoter » sur la sélection de `from` à `to` : un passage neuf, une annotation
/// existante, ou le code du refus.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : seulement si le travail en arrière-plan échoue.
#[tauri::command]
pub async fn annotation_target(
    session: SharedSession<'_>,
    text: String,
    from: usize,
    to: usize,
) -> Result<AnnotationTargetItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.annotation_target(&text, from, to))).await
}

/// Annote la sélection de `from` à `to` avec `remark` : les changements à appliquer au texte, ou
/// le code du refus. Rien n'est écrit.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : seulement si le travail en arrière-plan échoue.
#[tauri::command]
pub async fn annotate_selection(
    session: SharedSession<'_>,
    text: String,
    from: usize,
    to: usize,
    remark: String,
) -> Result<AnnotationOutcomeItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.annotate_selection(&text, from, to, &remark))).await
}

/// Change le texte de l'annotation `id` en `remark` : le changement à appliquer au texte, ou le
/// code du refus. Rien n'est écrit.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : seulement si le travail en arrière-plan échoue.
#[tauri::command]
pub async fn change_annotation(
    session: SharedSession<'_>,
    text: String,
    id: String,
    remark: String,
) -> Result<AnnotationOutcomeItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.change_annotation(&text, &id, &remark))).await
}

/// Supprime l'annotation `id` : les changements à appliquer au texte (le texte du passage reste),
/// ou le code du refus. Rien n'est écrit.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : seulement si le travail en arrière-plan échoue.
#[tauri::command]
pub async fn remove_annotation(
    session: SharedSession<'_>,
    text: String,
    id: String,
) -> Result<AnnotationOutcomeItem, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || Ok(session.remove_annotation(&text, &id))).await
}

/// Vrai si le panneau des annotations est montré (pour toutes les notes) ; vrai tant que rien
/// n'est choisi.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir [`crate::Session::annotations_panel_shown`].
#[tauri::command]
pub async fn annotations_panel_shown(session: SharedSession<'_>) -> Result<bool, ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.annotations_panel_shown()).await
}

/// Montre (`true`) ou masque (`false`) le panneau des annotations, pour toutes les notes ; le choix
/// est gardé d'un lancement à l'autre.
///
/// # Errors
///
/// Le message de l'erreur, prêt à afficher : voir
/// [`crate::Session::choose_annotations_panel_shown`].
#[tauri::command]
pub async fn choose_annotations_panel_shown(
    session: SharedSession<'_>,
    shown: bool,
) -> Result<(), ApiError> {
    let session = Arc::clone(&session);
    in_background(move || session.choose_annotations_panel_shown(shown)).await
}
