// Reporting de la semaine : les réglages de l'espace de travail (dossier, premier jour de la semaine, jours actifs),
// leurs règles (au moins un jour actif, jours présentés à partir du premier jour) et les noms des jours. Les réglages
// vivent dans Rust (le même endroit pour l'interface, la commande et l'outil des IA) ; ici, seulement leur forme.
import type { ReportingSettingsItem } from "../bridge";
import { t } from "../i18n";

/** Les sept jours, du lundi au dimanche : les noms que Rust garde (`monday`…). */
export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

/** Les réglages par défaut, comme ceux de Rust : `agenda52`, lundi, du lundi au vendredi. */
export function defaultReporting(): ReportingSettingsItem {
  return {
    folder: "agenda52",
    weekStart: "monday",
    activeDays: WEEKDAYS.slice(0, 5),
  };
}

/** Les noms des jours, du lundi au dimanche, dans la langue de l'interface (le catalogue que Rust lit aussi). */
export function weekdayNames(): readonly string[] {
  return t("fichiers-reporting-jours").split(" ");
}

/** Le nom d'un jour dans la langue de l'interface. */
export function weekdayName(day: Weekday): string {
  return weekdayNames()[WEEKDAYS.indexOf(day)] ?? day;
}

/** Les sept jours présentés à partir du premier jour de la semaine : mardi donne mardi… dimanche, lundi. */
export function daysFrom(start: string): Weekday[] {
  const first = Math.max(WEEKDAYS.indexOf(start as Weekday), 0);
  return [...WEEKDAYS.slice(first), ...WEEKDAYS.slice(0, first)];
}

/** Ce jour est-il le seul jour actif ? Sa case ne se décoche pas. */
export function isOnlyActiveDay(settings: ReportingSettingsItem, day: Weekday): boolean {
  return settings.activeDays.length === 1 && settings.activeDays[0] === day;
}

/** Les réglages où ce jour est actif ou non ; inchangés si c'était le dernier jour actif. Les jours restent du lundi au dimanche. */
export function withDay(
  settings: ReportingSettingsItem,
  day: Weekday,
  active: boolean,
): ReportingSettingsItem {
  if (!active && isOnlyActiveDay(settings, day)) return settings;
  const days = WEEKDAYS.filter((one) => (one === day ? active : settings.activeDays.includes(one)));
  return { ...settings, activeDays: days };
}
