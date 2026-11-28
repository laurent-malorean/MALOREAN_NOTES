// L'agenda 12 à l'écran (fiche 0104) : ce que l'interface sait d'un agenda 12 et d'un événement sans écran.
// Les règles (ordre d'une case, ligne, validité des dates) sont calculées par Rust ; ici, seulement ce
// qui se lit, se filtre et se formate pour l'affichage.
import type { Agenda12EventItem, CountryItem } from "../bridge";
import { t } from "../i18n";
import { countryName } from "../i18n/countries";
import { dayOfMonthText, monthName as monthNameOf, upperFirst } from "../i18n/dates";
import { declaredType } from "./declared-type";
import { formatDate } from "./date-picker";

/** Les valeurs de `type:` d'un agenda 12 et d'un événement, comme Rust les écrit. */
const AGENDA_TYPE = "agenda-12";
const EVENT_TYPE = "agenda-12-evenement";

/** La note est un agenda 12 : son en-tête le déclare, comme Rust le lit. */
export const isAgenda12Content = (content: string): boolean =>
  declaredType(content) === AGENDA_TYPE;

/** La note est un événement d'un agenda 12. */
export const isAgenda12EventContent = (content: string): boolean =>
  declaredType(content) === EVENT_TYPE;

/** Les nombres de colonnes de la grille (spécification § 5.1). */
export const COLUMN_CHOICES = [3, 4, 6] as const;

/** Les deux vues d'un agenda 12 : la grille et la liste (spécification § 5.5). */
export const LAYOUT_CHOICES = ["grid", "list"] as const;

/** Le dossier des événements d'un agenda 12 : celui qui porte son nom de fichier (`pro/salons.md` : `pro/salons/`). */
export const agenda12Folder = (path: string): string => `${path.replace(/\.md$/i, "")}/`;

/** Un des fichiers annoncés est l'agenda 12 `path` ou l'un de ses événements (archives comprises). */
export function touchesAgenda12(path: string, changed: readonly string[]): boolean {
  const folder = agenda12Folder(path);
  return changed.some((file) => file === path || file.startsWith(folder));
}

/** Le nom d'un mois (1 à 12), avec sa majuscule : « Février ». */
export const monthName = (month: number): string => upperFirst(monthNameOf(month));

/** Sans majuscule ni accent, pour chercher en tapant. */
const folded = (text: string): string => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Les pays dont le nom contient ce qui est tapé (ou dont le code est exactement cela), dans l'ordre de la liste. */
export function matchingCountries(countries: readonly CountryItem[], query: string): CountryItem[] {
  const wanted = folded(query.trim());
  if (wanted === "") return [...countries];
  return countries.filter(
    (country) =>
      folded(countryName(country)).includes(wanted) || country.code.toLowerCase() === wanted,
  );
}

/** Le pays tel que le champ le montre : « 🇩🇪 Allemagne ». */
export const countryText = (country: CountryItem): string =>
  `${country.flag} ${countryName(country)}`;

/** Le jour de clôture tel qu'on le lit : `27/11/2026`. */
export const closedDay = (closedOn: string): string => formatDate(closedOn);

/** « 5 octobre » ; l'année suit, si elle est donnée (« 5 octobre 2026 »). */
function dayMonth(day: number, month: number, year: number | null): string {
  const params = { jour: dayOfMonthText(day), mois: monthNameOf(month) };
  return year === null
    ? t("agenda-date-jour-mois", params)
    : t("agenda-date-jour-mois-annee", { ...params, annee: String(year) });
}

/** « 5 – 11 octobre » ; l'année suit, si elle est donnée (« 5 – 11 octobre 2026 »). */
function dayRange(start: number, end: number, month: number, year: number | null): string {
  const params = {
    debut: dayOfMonthText(start),
    fin: dayOfMonthText(end),
    mois: monthNameOf(month),
  };
  return year === null
    ? t("agenda-date-jours-mois", params)
    : t("agenda-date-jours-mois-annee", { ...params, annee: String(year) });
}

/** La date de l'événement en toutes lettres : « 5 – 11 octobre 2026 », « 30 janvier – 2 février 2027 », « octobre 2026 ». */
export function summaryDate({ month, day, year, end }: Agenda12EventItem): string {
  if (day === null) {
    return year === null
      ? monthNameOf(month)
      : t("agenda-date-mois-annee", { mois: monthNameOf(month), annee: String(year) });
  }
  if (end === null) return dayMonth(day, month, year);
  if (end.month === month) return dayRange(day, end.day, month, year);
  // Une fin dans un mois antérieur tombe l'année suivante : les deux années se disent.
  const [startYear, endYear] = year !== null && end.month < month ? [year, year + 1] : [null, year];
  return t("agenda-date-intervalle", {
    debut: dayMonth(day, month, startYear),
    fin: dayMonth(end.day, end.month, endYear),
  });
}

/** Le résumé d'un événement : sa date puis son lieu (« Lisbonne, Portugal »), séparés par « · ». */
export function eventSummary(event: Agenda12EventItem): string {
  const place = [event.city, event.country != null ? countryName(event.country) : null].filter(
    (part) => part != null && part !== "",
  );
  return [summaryDate(event), place.join(", ")].filter((part) => part !== "").join(" · ");
}
