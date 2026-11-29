//! La langue de travail de Rust : celle des noms par défaut qu'il écrit dans les fichiers de
//! l'utilisateur (« Sans titre », fiche 0119). L'interface la fixe au démarrage, d'après sa propre langue.

/// Fixe la langue de travail (`fr`, `en`, `pt-BR`) et rend celle qui est prise : une langue que le
/// catalogue des noms par défaut n'a pas donne le français, la langue de référence.
#[tauri::command]
#[must_use]
pub fn set_working_language(language: String) -> String {
    domain::default_names::set_working_language(&language).to_owned()
}

/// Les noms du journal (le dossier et le modèle de sa note du jour) : celui de la langue de travail d'abord, puis ceux
/// des autres langues du catalogue, qui servent à reconnaître un modèle écrit dans une autre langue.
#[tauri::command]
#[must_use]
pub fn journal_names() -> Vec<String> {
    domain::default_names::journal_names()
        .into_iter()
        .map(str::to_owned)
        .collect()
}
