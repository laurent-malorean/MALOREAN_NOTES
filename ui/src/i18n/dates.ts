// Les dates, les nombres et le tri des textes suivent la langue de l'interface, par `Intl` (spécification multilingue § 4.2,
// fiche 0120) : noms des mois et des jours, jour du mois (« 1er »), date en toutes lettres, nombre, ordre alphabétique.
// Les dates qui entrent dans les fichiers de l'utilisateur ne passent jamais par ici : elles restent en `AAAA-MM-JJ` (`doc/format/`).
import { currentLanguage, t } from "./index";

/** Un mois ou un jour de la semaine, écrit en toutes lettres (`long`), abrégé (`short`) ou par son initiale (`narrow`). */
export type NameStyle = "long" | "short" | "narrow";

const dateFormats = new Map<string, Intl.DateTimeFormat>();

/** Le formateur de dates d'une langue et d'options : un seul par couple, un formateur coûte cher à construire. */
function dateFormat(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const language = currentLanguage();
  const key = `${language}\u0000${JSON.stringify(options)}`;
  let format = dateFormats.get(key);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(language, options);
    dateFormats.set(key, format);
  }
  return format;
}

/** Le texte avec sa première lettre en majuscule, selon les règles de la langue : « février » devient « Février ». */
export function upperFirst(text: string): string {
  const language = currentLanguage();
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}

/** Le texte en minuscules, selon les règles de la langue. */
export const lowerCase = (text: string): string => text.toLocaleLowerCase(currentLanguage());

/** Le nom du mois `month` (de 1 à 12), comme la langue l'écrit : « novembre », « nov. ». */
export function monthName(month: number, style: NameStyle = "long"): string {
  return dateFormat({ month: style, timeZone: "UTC" }).format(Date.UTC(2026, month - 1, 15));
}

/** Le nom du jour de la semaine `index` (0 le lundi, 6 le dimanche) : « lundi », « lun. », « L ». */
export function weekdayName(index: number, style: NameStyle = "long"): string {
  // Le 23 novembre 2026 est un lundi.
  return dateFormat({ weekday: style, timeZone: "UTC" }).format(Date.UTC(2026, 10, 23 + index));
}

/** Le jour du mois comme on le dit : « 1er », puis « 2 », « 3 » en français. */
export function dayOfMonthText(day: number): string {
  // Fluent ne choisit pas un texte par ordinal : la catégorie du jour (`one`, `two`, `few`, `other`) est calculée ici.
  const categorie = new Intl.PluralRules(currentLanguage(), { type: "ordinal" }).select(day);
  return t("commun-jour-du-mois", { jour: day, categorie });
}

/** La date dans la langue de l'interface, selon ces options (`Intl.DateTimeFormat`). */
export const dateText = (date: Date | number, options: Intl.DateTimeFormatOptions): string =>
  dateFormat(options).format(date);

/** Deux dates en une plage, comme la langue l'écrit (« 7–13 décembre », « 30 nov. – 6 déc. ») : `Intl.DateTimeFormat.formatRange`. */
export const dateRangeText = (
  start: Date | number,
  end: Date | number,
  options: Intl.DateTimeFormatOptions,
): string => dateFormat(options).formatRange(start, end);

/** Comme `dateText`, avec le jour du mois dit par la langue (« 1er novembre 2026 » : `Intl` écrit « 1 novembre 2026 »). */
export function longDateText(date: Date | number, options: Intl.DateTimeFormatOptions): string {
  return dateFormat(options)
    .formatToParts(date)
    .map((part) => (part.type === "day" ? dayOfMonthText(Number(part.value)) : part.value))
    .join("");
}

/** Un moment gardé par Rust (`2026-11-18 14h30`, et ` (2)` pour le deuxième de la même minute) : `18 novembre 2026 à 14:30`. */
export function momentText(moment: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2}) (\d{2})h(\d{2})(?: \((\d+)\))?$/.exec(moment);
  if (parts === null) return moment;
  const [year, month, day, hour, minute] = parts.slice(1, 6).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const at = Date.UTC(year, month - 1, day, hour, minute);
  const text = t("commun-date-heure", {
    date: longDateText(at, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    heure: dateText(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" }),
  });
  return parts[6] === undefined ? text : `${text} (${parts[6]})`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();

/** Le formateur de durées relatives d'une langue : un seul par langue. */
function relativeFormat(): Intl.RelativeTimeFormat {
  const language = currentLanguage();
  let format = relativeFormats.get(language);
  if (format === undefined) {
    format = new Intl.RelativeTimeFormat(language, { numeric: "auto", style: "short" });
    relativeFormats.set(language, format);
  }
  return format;
}

/**
 * Une date de modification comme la liste de recherche la dit : « il y a 2 min », « il y a 3 h » (le jour même), « hier »,
 * puis « 24 nov. » (l'année s'ajoute pour une autre année). Jamais de date ISO.
 */
export function relativeDateText(then: number, now: number = Date.now()): string {
  const ago = Math.max(0, now - then);
  const format = relativeFormat();
  if (ago < MINUTE) return format.format(0, "second");
  if (ago < HOUR) return format.format(-Math.floor(ago / MINUTE), "minute");
  const midnight = (moment: number) => new Date(moment).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(then)) / DAY);
  if (days <= 0) return format.format(-Math.floor(ago / HOUR), "hour");
  if (days === 1) return format.format(-1, "day");
  const sameYear = new Date(then).getFullYear() === new Date(now).getFullYear();
  return dateText(then, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

const numberFormats = new Map<string, Intl.NumberFormat>();

/** Un nombre avec les séparateurs de la langue : « 1 234 567,5 » en français. */
export function numberText(value: number): string {
  const language = currentLanguage();
  let format = numberFormats.get(language);
  if (format === undefined) {
    format = new Intl.NumberFormat(language);
    numberFormats.set(language, format);
  }
  return format.format(value);
}

const percentFormats = new Map<string, Intl.NumberFormat>();

/** Une échelle (1 pour 100 %) en pourcentage entier, à la manière de la langue : « 100 % » en français, « 100% » en anglais. */
export function percentText(scale: number): string {
  const language = currentLanguage();
  let format = percentFormats.get(language);
  if (format === undefined) {
    format = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 });
    percentFormats.set(language, format);
  }
  return format.format(scale);
}

const collators = new Map<string, Intl.Collator>();

/** Compare deux textes dans l'ordre alphabétique de la langue (accents et majuscules compris), pour `sort`. */
export function compareText(a: string, b: string): number {
  const language = currentLanguage();
  let collator = collators.get(language);
  if (collator === undefined) {
    collator = new Intl.Collator(language);
    collators.set(language, collator);
  }
  return collator.compare(a, b);
}
