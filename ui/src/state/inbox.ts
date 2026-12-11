// L'Inbox sans écran (spécification `doc/specs/inbox.md`) : la semaine ISO d'un jour, les dates d'une semaine, le
// moment d'ajout dit comme on le lit (« aujourd'hui, 09:42 »), le titre et les lignes de la carte d'un élément, son nom
// dans un message, et la façon d'envoyer un fichier collé ou glissé. Le groupement par semaine et l'ordre viennent de
// Rust : rien n'est recalculé ici.
import type { AttachmentOrigin, InboxItemItem, InboxWeekItem } from "../bridge";
import { t } from "../i18n";
import { dateRangeText, dateText } from "../i18n/dates";

const DAY_MS = 86_400_000;

/** Une semaine ISO 8601 : son année (celle de son jeudi) et son numéro. */
export interface IsoWeek {
  readonly year: number;
  readonly number: number;
}

/** La semaine ISO 8601 du jour local `date`. */
export function isoWeekOf(date: Date): IsoWeek {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  // Le jeudi de la même semaine (lundi = 1 … dimanche = 7) donne l'année de la semaine.
  const weekday = new Date(day).getUTCDay() || 7;
  const thursday = new Date(day + (4 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const number = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS)) + 1;
  return { year, number };
}

/** Le lundi de la semaine ISO `week`, à minuit UTC. */
export function mondayOf(week: IsoWeek): number {
  // Le 4 janvier est toujours dans la semaine 1.
  const fourth = Date.UTC(week.year, 0, 4);
  const weekday = new Date(fourth).getUTCDay() || 7;
  return fourth - (weekday - 1) * DAY_MS + (week.number - 1) * 7 * DAY_MS;
}

/** Les jours d'une semaine, du lundi au dimanche : « 7–13 décembre », « 30 novembre – 6 décembre ». */
export function weekDatesText(week: IsoWeek): string {
  const monday = mondayOf(week);
  return dateRangeText(monday, monday + 6 * DAY_MS, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/** La semaine `week` est-elle celle du jour `now` ? */
export function isCurrentWeek(week: Pick<InboxWeekItem, "year" | "number">, now: Date): boolean {
  const current = isoWeekOf(now);
  return current.year === week.year && current.number === week.number;
}

/** Un moment d'ajout gardé par Rust (`2026-12-10T18:30`, heure locale) ; `null` s'il ne se lit pas. */
export function addedDate(added: string): Date | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(added);
  if (parts === null) return null;
  const [year, month, day, hour, minute] = parts.slice(1).map(Number) as number[];
  return new Date(year as number, (month as number) - 1, day, hour, minute);
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Le moment d'ajout comme on le lit : « aujourd'hui, 09:42 », « hier, 21:05 », « mardi 8 déc., 18:30 » (l'année s'ajoute pour une autre année). */
export function addedText(added: string, now: Date): string {
  const date = addedDate(added);
  if (date === null) return added;
  const heure = dateText(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  if (sameDay(date, now)) return t("inbox-aujourd-hui", { heure });
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(date, yesterday)) return t("inbox-hier", { heure });
  const day = dateText(date, {
    weekday: "long",
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
  return t("inbox-moment", { date: day, heure });
}

/** Une ligne de Markdown lue comme un texte : sans marque de titre, de liste ni de citation en tête. */
export function plainLine(line: string): string {
  return line.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+|>\s*)/, "").trim();
}

/** Ce que montre la carte d'un élément : un titre, des lignes, l'adresse ou le site, et si l'aperçu manque. */
export interface CardText {
  readonly title: string;
  readonly lines: readonly string[];
  /** L'adresse ou le nom du site, sous les lignes d'une adresse web. */
  readonly address: string | null;
  /** Une adresse web dont la page n'a pas été lue : l'adresse seule et « Aperçu indisponible… ». */
  readonly unavailable: boolean;
}

/** La carte d'une adresse web : la page lue (titre, résumé, site), ou l'adresse seule si elle ne l'a pas été. */
function webCardText(item: InboxItemItem): CardText {
  const address = item.address ?? "";
  if (item.title === null) return { title: "", lines: [], address, unavailable: true };
  const lines = item.summary === null ? [] : [item.summary];
  return { title: item.title, lines, address: item.site ?? address, unavailable: false };
}

/** Le titre et les lignes de la carte : les trois premières lignes d'un texte (la première en titre), la page lue d'une adresse web, le nom d'un fichier. */
export function cardText(item: InboxItemItem): CardText {
  switch (item.kind) {
    case "text": {
      const [first = "", ...rest] = item.preview.map(plainLine);
      return { title: first, lines: rest, address: null, unavailable: false };
    }
    case "webAddress":
      return webCardText(item);
    case "image":
    case "pdf":
      return { title: item.fileName ?? "", lines: [], address: null, unavailable: false };
  }
}

/** Le nom d'un élément dans un message (« « … » mis à la corbeille ») : son titre, son adresse ou son fichier. */
export function itemName(item: InboxItemItem): string {
  const { title, address } = cardText(item);
  return title === "" ? (address ?? item.path) : title;
}

/**
 * Comment un fichier part vers Rust : glissé, par son nom ; collé, une image sans vrai nom (une capture d'écran, que
 * WebKit appelle `image.png`) part par son type et Rust la nomme ; tout autre fichier collé garde son nom.
 */
export function fileOrigin(file: File, pasted: boolean): AttachmentOrigin {
  const unnamed = file.name === "" || /^image\.[a-z]+$/i.test(file.name);
  if (pasted && unnamed && file.type !== "") return { kind: "pasted", mediaType: file.type };
  return { kind: "dropped", fileName: file.name };
}
