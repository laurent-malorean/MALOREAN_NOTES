// Le pont vers ce que l'application dit d'elle-même (fiche 0153) : ses avertissements du moment, son journal technique, et sa version avec le commit dont elle est construite (fiche 0165).
import { invoke } from "@tauri-apps/api/core";
import type { AppBuildItem } from "./generated/AppBuildItem";
import type { AppWarningsItem } from "./generated/AppWarningsItem";
import type { ComponentHealthItem } from "./generated/ComponentHealthItem";
import type { ComponentItem } from "./generated/ComponentItem";
import type { HealthReasonItem } from "./generated/HealthReasonItem";
import type { HealthStatusItem } from "./generated/HealthStatusItem";

export type {
  AppBuildItem,
  AppWarningsItem,
  ComponentHealthItem,
  ComponentItem,
  HealthReasonItem,
  HealthStatusItem,
};

/** Les avertissements du moment : l'index de l'espace de travail ouvert est à reconstruire, des préférences illisibles ont été mises de côté. */
export const appWarnings = () => invoke<AppWarningsItem>("app_warnings");
/** Le chemin du dossier du journal technique, tel que le Finder le montre ; une erreur si le journal est muet. */
export const technicalLogFolder = () => invoke<string>("technical_log_folder");
/** Ouvre le dossier du journal technique dans le Finder. */
export const openTechnicalLogFolder = () => invoke<null>("open_technical_log_folder");
/** Le numéro de version et le commit Git exact dont l'application est construite, fixés à la compilation. */
export const appBuildInfo = () => invoke<AppBuildItem>("app_build_info");
/** L'état de chaque composant, vérifié maintenant (fiche 0169) : à la demande seulement. */
export const componentsHealth = () => invoke<ComponentHealthItem[]>("components_health");
/** Le texte du diagnostic local, à montrer avant tout enregistrement. */
export const buildDiagnostic = () => invoke<string>("build_diagnostic");
/** Fait choisir un fichier dans la fenêtre d'enregistrement du Mac et y écrit ce texte ; rien (`null`) si l'utilisateur annule, sinon l'emplacement écrit. */
export const saveDiagnostic = (text: string) => invoke<string | null>("save_diagnostic", { text });
