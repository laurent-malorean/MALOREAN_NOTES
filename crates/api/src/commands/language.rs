//! La langue de travail de Rust : celle des noms par défaut qu'il écrit dans les fichiers de
//! l'utilisateur (« Sans titre », fiche 0119). L'interface la fixe au démarrage, d'après sa propre langue.

/// Fixe la langue de travail (`fr`, `en`, `pt-BR`) et rend celle qui est prise : une langue que le
/// catalogue des noms par défaut n'a pas donne le français, la langue de référence.
#[tauri::command]
#[must_use]
pub fn set_working_language(language: String) -> String {
    domain::default_names::set_working_language(&language).to_owned()
}
