// Le reporting de la semaine simulé pour les parcours (`doc/specs/reporting-hebdomadaire.md`) : les réglages de
// l'espace ouvert (gardés d'un rechargement à l'autre, comme les préférences de Rust) et l'ouverture du reporting de la
// semaine d'aujourd'hui (le 16 novembre 2026, jour de l'horloge figée). Version simplifiée des règles du domaine Rust,
// en français : le calcul complet de la semaine et ses cas limites sont testés côté Rust.
interface FakeNote {
  content: string;
  modified: number;
}

/** Ce que la doublure prête à cette partie : les notes et les dossiers (relus à chaque appel, ils sont remplacés). */
export interface ReportingBackend {
  notes: Record<string, FakeNote>;
  folders: string[];
}

interface Settings {
  folder: string;
  weekStart: string;
  activeDays: string[];
}

const KEY = "fake.reporting-settings";
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const MONTHS = [
  ..."janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(
    " ",
  ),
];
const ABBREVIATIONS = "Jan Fev Mar Avr Mai Jun Jul Aou Sep Oct Nov Dec".split(" ");
const DAY_MS = 86_400_000;
const TODAY = Date.UTC(2026, 10, 16);

const defaults = (): Settings => ({
  folder: "agenda52",
  weekStart: "monday",
  activeDays: DAYS.slice(0, 5),
});

/** Le jour de la semaine d'un jour (0 pour le lundi) : le 1er janvier 1970 était un jeudi. */
const weekdayOf = (time: number) => (((time / DAY_MS + 3) % 7) + 7) % 7;
const year = (time: number) => new Date(time).getUTCFullYear();
const two = (n: number) => String(n).padStart(2, "0");

function dateText(time: number, withYear: boolean) {
  const date = new Date(time);
  const day = date.getUTCDate() === 1 ? "1er" : String(date.getUTCDate());
  const text = `${day} ${MONTHS[date.getUTCMonth()]}`;
  return withYear ? `${text} ${year(time)}` : text;
}

/** La semaine qui contient `time` : l'année de son quatrième jour, son numéro, son premier jour. */
function weekOf(time: number, start: number) {
  const first = time - ((weekdayOf(time) - start + 7) % 7) * DAY_MS;
  const fourth = first + 3 * DAY_MS;
  const newYear = Date.UTC(year(fourth), 0, 1);
  const offset = (weekdayOf(fourth) - weekdayOf(newYear) + 7) % 7;
  const number = Math.floor(((fourth - newYear) / DAY_MS - offset) / 7) + 1;
  return { year: year(fourth), number, first, last: first + 6 * DAY_MS };
}

const isoOf = (time: number) => new Date(time).toISOString().slice(0, 10);

function fileName(week: ReturnType<typeof weekOf>) {
  const part = (time: number) =>
    `${two(new Date(time).getUTCDate())}${ABBREVIATIONS[new Date(time).getUTCMonth()]}`;
  return `${two(week.number)}-${part(week.first)}-${part(week.last)}.md`;
}

function content(week: ReturnType<typeof weekOf>, settings: Settings) {
  const start = week.first;
  const sameYear = year(week.first) === year(week.last);
  const title = `Semaine ${two(week.number)} : du ${dateText(start, !sameYear)} au ${dateText(week.last, true)}`;
  const sections = [0, 1, 2, 3, 4, 5, 6]
    .map((offset) => start + offset * DAY_MS)
    .filter((time) => settings.activeDays.includes(DAYS[weekdayOf(time)] as string))
    .map((time) => `\n## ${NAMES[weekdayOf(time)]} ${dateText(time, false)}\n`);
  return `---\ntype: reporting\n---\n# ${title}\n${sections.join("")}`;
}

export function fakeReporting(backend: ReportingBackend, tick: () => number) {
  const read = (): Settings => {
    const stored = sessionStorage.getItem(KEY);
    return stored === null ? defaults() : (JSON.parse(stored) as Settings);
  };
  return {
    reporting_settings: () => read(),
    set_reporting_settings: ({ settings }: { settings?: Settings }) => {
      if (!settings || settings.activeDays.length === 0)
        throw { message: "au moins un jour actif est exigé" };
      sessionStorage.setItem(KEY, JSON.stringify(settings));
      return null;
    },
    open_weekly_reporting: () => {
      const settings = read();
      const week = weekOf(TODAY, DAYS.indexOf(settings.weekStart));
      const folder = `${settings.folder}/${week.year}`;
      const prefix = `${folder}/${two(week.number)}-`;
      const existing = Object.keys(backend.notes).find((path) => path.startsWith(prefix));
      const path = existing ?? `${folder}/${fileName(week)}`;
      if (existing === undefined) {
        const parts = folder.split("/");
        parts.forEach((_, index) => {
          const one = parts.slice(0, index + 1).join("/");
          if (!backend.folders.includes(one)) backend.folders.push(one);
        });
        backend.notes[path] = { content: content(week, settings), modified: tick() };
      }
      return {
        path,
        year: week.year,
        number: week.number,
        firstDay: isoOf(week.first),
        lastDay: isoOf(week.last),
        created: existing === undefined,
      };
    },
  };
}
