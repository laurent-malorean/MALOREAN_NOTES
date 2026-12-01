// Les jours du CRM à l'écran (fiche 0060) : Rust donne des jours écrits `2026-11-24` ; l'écran les
// montre dans la langue de l'interface et passe d'une semaine à l'autre. « Aujourd'hui » vient toujours de Rust.
import { t } from "../i18n";
import { dateText, upperFirst, weekdayName as weekdayNameOf } from "../i18n/dates";

const MS_PER_DAY = 86_400_000;

/** L'année, le mois (1 à 12) et le jour du mois d'un jour `2026-11-24`. */
function parts(day: string): { year: number; month: number; date: number } {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return { year, month, date };
}

/** Le jour de la semaine `index` (0 le lundi) : « Lundi » ; rien hors de 0 à 6. */
export const weekdayName = (index: number): string =>
  index >= 0 && index <= 6 ? upperFirst(weekdayNameOf(index)) : "";

/** Le jour du mois d'un jour : `24`. */
export const dayOfMonth = (day: string): number => parts(day).date;

/** Le jour et le mois d'un jour, abrégés : « 24 nov. » ; l'année suit quand ce n'est pas celle d'aujourd'hui (« 24 nov. 2025 »). */
export function dayMonth(day: string, today: string): string {
  return dayText(day, today, {});
}

/** Un jour, court, avec son jour de la semaine : « jeu. 26 nov. » ; l'année suit quand ce n'est pas celle d'aujourd'hui. Le seul format des dates du CRM (cartes, lignes des listes). */
export function shortDay(day: string, today: string): string {
  return dayText(day, today, { weekday: "short" });
}

function dayText(day: string, today: string, extra: Intl.DateTimeFormatOptions): string {
  const { year, month, date } = parts(day);
  const at = Date.UTC(year, month - 1, date);
  const sameYear = year === parts(today).year;
  return dateText(at, {
    ...extra,
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

/** Le jour `delta` jours plus tard (plus tôt si négatif). */
export function addDays(day: string, delta: number): string {
  const { year, month, date } = parts(day);
  const moved = new Date(Date.UTC(year, month - 1, date) + delta * MS_PER_DAY);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${moved.getUTCFullYear()}-${two(moved.getUTCMonth() + 1)}-${two(moved.getUTCDate())}`;
}

/** Le titre de Ma semaine : « Semaine du 23 nov. au 29 nov. ». */
export function weekTitle(monday: string, sunday: string, today: string): string {
  return t("crm-semaine-titre", { debut: dayMonth(monday, today), fin: dayMonth(sunday, today) });
}

/** Le lundi de la semaine précédente (`-1`) ou suivante (`1`). */
export const weekAround = (monday: string, direction: -1 | 1): string =>
  addDays(monday, direction * 7);
