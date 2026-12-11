// Présentation d'un cahier de recherche dans l'éditeur (fiche 0131) : un badge à la place de l'en-tête, un intertitre
// par jour à la place des titres d'année, de mois et de jour, l'heure en marge à la place du début `- HH:MM - `.
// Ce ne sont que des décors : le texte du cahier, lu et écrit, n'en est pas changé.
import { EditorState, type Range, type StateField, type Text } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { t } from "../i18n";
import { longDateText, upperFirst } from "../i18n/dates";
import { typeColorVariable } from "../state/type-colors";
import { frontMatterEnd } from "./front-matter";

/** Un jour du calendrier : l'année, le mois (de 1 à 12) et le jour du mois. */
export interface Day {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** Ce que la présentation lit d'une entrée : où elle commence dans le texte, et son jour. */
export interface ReadingSpan {
  readonly from: number;
  readonly to: number;
  readonly day: Day | null;
}

/** Le jour d'une ancre d'entrée (`2026-11-20-09h42`) ; rien si l'ancre n'a pas cette forme. */
export function dayOfAnchor(anchor: string): Day | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})-/.exec(anchor);
  if (parts === null) return null;
  return { year: Number(parts[1]), month: Number(parts[2]), day: Number(parts[3]) };
}

const sameDay = (a: Day | null, b: Day | null): boolean =>
  a !== null && b !== null && a.year === b.year && a.month === b.month && a.day === b.day;

/**
 * Le jour en toutes lettres, comme l'intertitre le dit : « Vendredi 20 novembre », avec l'année quand ce n'est pas
 * celle de `today`. Le jour de la semaine et le mois suivent la langue de l'interface.
 */
function dayHeadingText(day: Day, today: Date): string {
  const date = new Date(day.year, day.month - 1, day.day);
  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(day.year === today.getFullYear() ? {} : { year: "numeric" }),
  };
  return upperFirst(longDateText(date, options));
}

/** Le badge du cahier : sa pastille de type, puis le nombre d'entrées et « lecture seule » quand le nombre est connu. */
class NotebookBadge extends WidgetType {
  constructor(private readonly count: number | null) {
    super();
  }

  override eq(other: NotebookBadge): boolean {
    return other.count === this.count;
  }

  override toDOM(): HTMLElement {
    const badge = document.createElement("div");
    badge.className = "notebook-badge";
    const type = document.createElement("span");
    type.className = "notebook-badge-type";
    type.style.setProperty("--type-color", typeColorVariable("researchNotebook"));
    type.textContent = t("commun-type-cahier-de-recherche");
    badge.append(type);
    if (this.count !== null) {
      const state = document.createElement("span");
      state.className = "notebook-badge-state";
      state.textContent = t("cahier-de-recherche-badge-etat", { nombre: this.count });
      badge.append(state);
    }
    return badge;
  }
}

/** L'intertitre d'un jour : le jour en toutes lettres (mis en petites majuscules par le style). */
class DayHeading extends WidgetType {
  constructor(private readonly text: string) {
    super();
  }

  override eq(other: DayHeading): boolean {
    return other.text === this.text;
  }

  override toDOM(): HTMLElement {
    const heading = document.createElement("div");
    heading.className = "notebook-day";
    heading.textContent = this.text;
    return heading;
  }
}

/** L'heure d'une entrée, en marge de son texte. */
class EntryTime extends WidgetType {
  constructor(private readonly time: string) {
    super();
  }

  override eq(other: EntryTime): boolean {
    return other.time === this.time;
  }

  override toDOM(): HTMLElement {
    const time = document.createElement("span");
    time.className = "entry-time";
    time.textContent = this.time;
    return time;
  }
}

const BLANK = /^\s*$/;
// Les titres d'année, de mois et de jour du format (§ 3) : la marque puis une espace, jamais une tabulation, comme
// tout titre que Rust lit (`doc/format/note.md`, « Titre »). Les noms des mois sont ceux de Rust (`ui/test-support/notebook-months.json`).
const DAY_TITLE = /^#### /;
const YEAR_TITLE = /^## [ \t]*\d{4}[ \t]*$/;
export const MONTH_TITLE =
  /^### [ \t]*(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)[ \t]*$/i;
/** Le retrait des lignes d'une entrée après la première (format, § 4.2). */
const CONTINUATION = "  ";
const HIDDEN = Decoration.replace({});
const ENTRY_START = /^- (\d\d:\d\d) - /;

/**
 * Ce que l'intertitre du jour remplace pour l'entrée qui commence à la ligne `first` : son titre de jour (la première
 * ligne non vide au-dessus d'elle) et les lignes vides entre les deux, plus, au-dessus, les lignes vides et les titres
 * d'année et de mois qui le précèdent. Rien si cette entrée n'a pas de titre de jour.
 */
function dayTitleRange(doc: Text, first: number): { from: number; to: number } | null {
  let title = first - 1;
  while (title >= 1 && BLANK.test(doc.line(title).text)) title--;
  if (title < 1 || !DAY_TITLE.test(doc.line(title).text)) return null;
  let start = title;
  for (let n = title - 1; n >= 1; n--) {
    const text = doc.line(n).text;
    if (!BLANK.test(text) && !YEAR_TITLE.test(text) && !MONTH_TITLE.test(text)) break;
    start = n;
  }
  return { from: doc.line(start).from, to: doc.line(first - 1).to };
}

/** Le badge à la place de l'en-tête, s'il y en a un et qu'il n'est pas toute la note. */
function badgeRange(doc: Text, count: number | null): Range<Decoration>[] {
  const end = frontMatterEnd(doc);
  if (end === 0 || end >= doc.length) return [];
  return [Decoration.replace({ widget: new NotebookBadge(count), block: true }).range(0, end)];
}

/** L'intertitre du jour de l'entrée qui commence à la ligne `first`, à la place des titres qui le disent. */
function dayRanges(doc: Text, first: number, day: Day, today: Date): Range<Decoration>[] {
  const title = dayTitleRange(doc, first);
  if (title === null || title.from < frontMatterEnd(doc)) return [];
  const widget = new DayHeading(dayHeadingText(day, today));
  return [Decoration.replace({ widget, block: true }).range(title.from, title.to)];
}

/** L'heure à la place du début de la première ligne de l'entrée, et le retrait des lignes suivantes caché. */
function timeRanges(doc: Text, span: ReadingSpan): Range<Decoration>[] {
  const line = doc.lineAt(span.from);
  const start = ENTRY_START.exec(line.text);
  if (start === null) return [];
  const widget = new EntryTime(start[1] as string);
  const ranges = [Decoration.replace({ widget }).range(line.from, line.from + start[0].length)];
  // Les lignes suivantes perdent le retrait d'écriture du fichier : le style les aligne sur le texte de la première.
  for (let n = line.number + 1; n <= doc.lineAt(span.to).number; n++) {
    const next = doc.line(n);
    if (next.text.startsWith(CONTINUATION))
      ranges.push(HIDDEN.range(next.from, next.from + CONTINUATION.length));
  }
  return ranges;
}

function readingDecorations(
  state: EditorState,
  spans: readonly ReadingSpan[],
  count: number | null,
  today: () => Date,
): DecorationSet {
  const { doc } = state;
  const ranges = badgeRange(doc, count);
  let previous: Day | null = null;
  for (const span of spans) {
    if (span.day !== null && !sameDay(span.day, previous)) {
      ranges.push(...dayRanges(doc, doc.lineAt(span.from).number, span.day, today()));
    }
    previous = span.day;
    ranges.push(...timeRanges(doc, span));
  }
  return Decoration.set(ranges, true);
}

/**
 * La présentation du cahier : le badge, les intertitres de jour et les heures, calculés du texte, des entrées que Rust
 * reconnaît (`spans`) et de leur nombre (`count`, rien tant qu'il n'est pas connu). Une note qui n'est pas un cahier
 * n'est pas touchée (`isNotebook`).
 */
export function notebookReading(
  spans: StateField<readonly ReadingSpan[]>,
  count: StateField<number | null>,
  isNotebook: (state: EditorState) => boolean,
  today: () => Date,
) {
  return EditorView.decorations.compute(["doc", spans, count], (state) =>
    isNotebook(state)
      ? readingDecorations(state, state.field(spans), state.field(count), today)
      : Decoration.none,
  );
}
