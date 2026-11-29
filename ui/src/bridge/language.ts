// Le pont vers la langue de travail de Rust (fiche 0119) : celle des noms par défaut qu'il écrit dans les fichiers.
import { invoke } from "@tauri-apps/api/core";

/**
 * Dit à Rust la langue de l'interface : celle des noms par défaut qu'il écrit dans les fichiers (« Sans titre »,
 * fiche 0119). Rend la langue qu'il a prise (le français si le catalogue des noms n'a pas celle-là).
 */
export const setWorkingLanguage = (language: string) =>
  invoke<string>("set_working_language", { language });
