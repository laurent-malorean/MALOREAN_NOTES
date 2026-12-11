// L'IN/OUT, côté écran (spécification `doc/specs/in-out.md`) : le choix de la période gardé d'une ouverture à l'autre,
// la liste groupée par mois et filtrée, les mois proposés à la fenêtre d'ajout, et la géométrie des deux graphiques.
// Les chiffres eux-mêmes (points, parts, mois futurs) viennent de Rust : rien n'est recalculé ici.
import type {
  InOrOutItem,
  InOrOutKindItem,
  InOutMonthItem,
  InOutPeriodItem,
  InOutSizeItem,
} from "../bridge";
import type { PreferenceStorage } from "./focus-preference";

/** Le choix de la période : une année (la valeur `null` : l'année en cours), ou 3, 6 ou 12 mois glissants. */
export type PeriodChoice =
  | { readonly kind: "year"; readonly year: number | null }
  | { readonly kind: "rolling"; readonly months: 3 | 6 | 12 };

/** Les nombres de mois glissants proposés. */
export const ROLLING_MONTHS = [3, 6, 12] as const;

/** Les tailles, dans l'ordre de l'écran et des nombres par taille que Rust donne. */
export const SIZES: readonly InOutSizeItem[] = ["small", "medium", "large"];

/** Le filtre de la liste : il ne change que la liste. */
export type ListFilter = "all" | InOrOutKindItem;

const PERIOD_KEY = "malorean.in-out-period";

/** Le choix de la période par défaut : l'année en cours. */
export const CURRENT_YEAR: PeriodChoice = { kind: "year", year: null };

/** La période demandée à Rust ; `null` : l'année civile en cours. */
export function periodItem(choice: PeriodChoice): InOutPeriodItem | null {
  if (choice.kind === "rolling") return { kind: "rolling", months: choice.months };
  return choice.year === null ? null : { kind: "year", year: choice.year };
}

/** Le texte gardé d'un choix : `year`, `year:2025`, `rolling:3`. */
export function periodText(choice: PeriodChoice): string {
  if (choice.kind === "rolling") return `rolling:${choice.months}`;
  return choice.year === null ? "year" : `year:${choice.year}`;
}

/** Le choix que dit un texte gardé ; l'année en cours s'il est illisible. */
export function periodOfText(text: string | null): PeriodChoice {
  const rolling = /^rolling:(\d+)$/.exec(text ?? "");
  if (rolling !== null) {
    const months = ROLLING_MONTHS.find((count) => count === Number(rolling[1]));
    return months === undefined ? CURRENT_YEAR : { kind: "rolling", months };
  }
  const year = /^year:(\d{4})$/.exec(text ?? "");
  return year === null ? CURRENT_YEAR : { kind: "year", year: Number(year[1]) };
}

/** Le dernier choix de la période ; l'année en cours si rien n'est gardé ou si le stockage est refusé. */
export function loadPeriod(storage: PreferenceStorage): PeriodChoice {
  try {
    return periodOfText(storage.getItem(PERIOD_KEY));
  } catch {
    return CURRENT_YEAR;
  }
}

/** Garde le choix de la période ; sans effet si le stockage est refusé. */
export function savePeriod(storage: PreferenceStorage, choice: PeriodChoice): void {
  try {
    storage.setItem(PERIOD_KEY, periodText(choice));
  } catch {
    // Préférence de confort : la perdre n'empêche rien.
  }
}

/** Un mois de la liste : son année, son mois, ses chiffres, et ses IN et OUT que le filtre garde. */
export interface ListedMonth {
  readonly month: InOutMonthItem;
  readonly entries: readonly InOrOutItem[];
}

/**
 * La liste groupée par mois, du plus récent au plus ancien ; un mois sans IN ni OUT, ou dont le filtre ne garde rien,
 * n'apparaît pas. Les chiffres de chaque mois restent ceux de tous ses IN et OUT.
 */
export function listedMonths(
  months: readonly InOutMonthItem[],
  entries: readonly InOrOutItem[],
  filter: ListFilter,
): ListedMonth[] {
  return [...months]
    .reverse()
    .map((month) => ({
      month,
      entries: entries.filter(
        (entry) =>
          entry.year === month.year &&
          entry.month === month.month &&
          (filter === "all" || entry.kind === filter),
      ),
    }))
    .filter((listed) => listed.month.tally !== null && listed.entries.length > 0);
}

/** Les mois que la fenêtre propose pour l'année `year` : tous, sauf ceux qui viennent après le mois courant. */
export function monthsOffered(year: number, currentYear: number, currentMonth: number): number[] {
  const last = year < currentYear ? 12 : year === currentYear ? currentMonth : 0;
  return Array.from({ length: last }, (_, index) => index + 1);
}

/**
 * La première année que la liste des années de la fenêtre propose : copie de la règle de Rust
 * (`YearMonth::OLDEST_YEAR`, qui refuse une année plus ancienne), gardée d'accord par le corpus
 * `test-support/in-out-years.json` joué des deux côtés.
 */
export const OLDEST_YEAR = 1900;

/** Les années que la fenêtre propose, de l'année en cours à 1900, plus `kept` (l'année d'un IN ou d'un OUT plus ancien). */
export function yearsOffered(currentYear: number, kept: number | null = null): number[] {
  const oldest = kept === null ? OLDEST_YEAR : Math.min(OLDEST_YEAR, kept);
  return Array.from({ length: currentYear - oldest + 1 }, (_, index) => currentYear - index);
}

/** Le mois gardé une fois l'année changée : le même, ou le dernier proposé s'il est maintenant futur. */
export function monthKept(month: number, offered: readonly number[]): number {
  return offered.includes(month) ? month : (offered.at(-1) ?? 1);
}

/** La surface des graphiques, en unités de leur `viewBox`. */
export const CHART = { width: 600, height: 190, left: 34, right: 8, top: 10, bottom: 24 } as const;

/** Le milieu horizontal du mois `index` sur `count`. */
export function monthX(count: number, index: number): number {
  return CHART.left + ((CHART.width - CHART.left - CHART.right) * (index + 0.5)) / count;
}

/** La hauteur d'une valeur, de 0 à `max`, sur l'axe vertical. */
export function valueY(value: number, max: number): number {
  const span = CHART.height - CHART.top - CHART.bottom;
  return CHART.height - CHART.bottom - (span * value) / max;
}

/** Un point de la courbe : le mois, sa place, et la part. */
export interface LinePoint {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly percent: number;
}

/**
 * Les morceaux de la courbe de la part `kind` : un mois sans IN ni OUT (ou futur) n'a pas de point et coupe la courbe.
 */
export function lineSegments(
  months: readonly InOutMonthItem[],
  kind: InOrOutKindItem,
): LinePoint[][] {
  const segments: LinePoint[][] = [];
  let current: LinePoint[] = [];
  months.forEach((month, index) => {
    const percent = kind === "in" ? month.tally?.percentIn : month.tally?.percentOut;
    if (month.future || percent === null || percent === undefined) {
      if (current.length > 0) segments.push(current);
      current = [];
      return;
    }
    current.push({ index, x: monthX(months.length, index), y: valueY(percent, 100), percent });
  });
  if (current.length > 0) segments.push(current);
  return segments;
}

/** Le haut de l'axe des barres : le plus grand nombre de points d'un mois, arrondi au nombre pair au-dessus, 2 au moins. */
export function barsMax(months: readonly InOutMonthItem[]): number {
  const most = Math.max(
    1,
    ...months.map((month) => Math.max(month.tally?.pointsIn ?? 0, month.tally?.pointsOut ?? 0)),
  );
  return Math.ceil(most / 2) * 2;
}

/** Une barre : le mois, sa sorte, sa place et sa taille, et ses points. */
export interface Bar {
  readonly index: number;
  readonly kind: InOrOutKindItem;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly points: number;
}

/** Les barres des points IN et OUT de chaque mois ; ni barre pour un mois sans IN ni OUT, ni barre de 0. */
export function bars(months: readonly InOutMonthItem[]): Bar[] {
  const max = barsMax(months);
  const step = (CHART.width - CHART.left - CHART.right) / months.length;
  const width = Math.min(14, step * 0.32);
  return months.flatMap((month, index) => {
    const tally = month.future ? null : month.tally;
    if (tally === null) return [];
    const pairs: [InOrOutKindItem, number, number][] = [
      ["in", tally.pointsIn, -width - 1],
      ["out", tally.pointsOut, 1],
    ];
    return pairs
      .filter(([, points]) => points > 0)
      .map(([kind, points, shift]) => {
        const y = valueY(points, max);
        return {
          ...{ index, kind, points, width, y },
          x: monthX(months.length, index) + shift,
          height: CHART.height - CHART.bottom - y,
        };
      });
  });
}
