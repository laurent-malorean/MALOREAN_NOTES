// Le pont vers ce que l'application dit d'elle-même (fiche 0153) : ses avertissements du moment, son journal technique, et sa version avec le commit dont elle est construite (fiche 0165).
import { invoke } from "@tauri-apps/api/core";
import type { AppBuildItem } from "./generated/AppBuildItem";
import type { AppWarningsItem } from "./generated/AppWarningsItem";

export type { AppBuildItem, AppWarningsItem };

/** Les avertissements du moment : l'index de l'espace de travail ouvert est à reconstruire, des préférences illisibles ont été mises de côté. */
export const appWarnings = () => invoke<AppWarningsItem>("app_warnings");
/** Le chemin du dossier du journal technique, tel que le Finder le montre ; une erreur si le journal est muet. */
export const technicalLogFolder = () => invoke<string>("technical_log_folder");
/** Ouvre le dossier du journal technique dans le Finder. */
export const openTechnicalLogFolder = () => invoke<null>("open_technical_log_folder");
/** Le numéro de version et le commit Git exact dont l'application est construite, fixés à la compilation. */
export const appBuildInfo = () => invoke<AppBuildItem>("app_build_info");
