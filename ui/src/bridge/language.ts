// Le pont vers la langue de travail de Rust (fiche 0119) : celle des noms par défaut qu'il écrit dans les fichiers.
import { invoke } from "@tauri-apps/api/core";

/**
 * Dit à Rust la langue de l'interface : celle des noms par défaut qu'il écrit dans les fichiers (« Sans titre »,
 * fiche 0119). Rend la langue qu'il a prise (le français si le catalogue des noms n'a pas celle-là).
 */
export const setWorkingLanguage = (language: string) =>
  invoke<string>("set_working_language", { language });

/**
 * Les noms du journal (le dossier et le modèle de sa note du jour) : celui de la langue de travail d'abord, puis ceux des
 * autres langues du catalogue (fiche 0119).
 */
export const journalNames = () => invoke<string[]>("journal_names");

/** La langue de l'interface choisie (code du catalogue : `fr`, `en`…) ; `null` : automatique, celle du Mac (fiche 0122). */
export const interfaceLanguage = () => invoke<string | null>("interface_language");

/** Choisit la langue de l'interface ; `null` revient à la langue automatique. Rust refuse une langue que le catalogue n'a pas. */
export const chooseInterfaceLanguage = (language: string | null) =>
  invoke<null>("choose_interface_language", { language });
