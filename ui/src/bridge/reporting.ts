// Le pont vers le reporting de la semaine (`doc/specs/reporting-hebdomadaire.md`) : les réglages de l'espace de
// travail ouvert, et l'ouverture du reporting de la semaine d'aujourd'hui ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import type { ReportingSettingsItem } from "./generated/ReportingSettingsItem";
import type { WeeklyReportingItem } from "./generated/WeeklyReportingItem";

export type { ReportingSettingsItem, WeeklyReportingItem };

/** Les réglages des reportings de l'espace de travail ouvert : dossier, premier jour de la semaine, jours actifs. */
export const reportingSettings = () => invoke<ReportingSettingsItem>("reporting_settings");
/** Choisit les réglages des reportings de l'espace de travail ouvert ; aucun reporting existant n'est touché. */
export const setReportingSettings = (settings: ReportingSettingsItem) =>
  invoke<null>("set_reporting_settings", { settings });
/** Le reporting de la semaine d'aujourd'hui : son chemin, créé par Rust seulement s'il n'existe pas. */
export const openWeeklyReporting = () => invoke<WeeklyReportingItem>("open_weekly_reporting");
