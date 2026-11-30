// Cahiers de recherche simulés pour les parcours : toutes les entrées au moment figé de la doublure
// (lundi 16 novembre 2026 à 18:30). Les vraies règles (titres d'année, de mois et de jour, retrait,
// ancres, index) sont testées côté Rust.

type Handler = (args: Record<string, string>) => unknown;

interface FakeNotes {
  notes: Record<string, { content: string; modified: number }>;
}

/** Ce que la doublure prête à cette partie : nommer un fichier libre, avancer l'horloge. */
export interface NotebookHelpers {
  freeName(folder: string, wanted: string): string;
  slug(title: string): string;
  tick(): number;
}

const HEADINGS = "## 2026\n\n### Novembre\n\n#### Lundi 16";
const MOMENT = "2026-11-16-18h30";
const LABEL = "16 novembre 2026 à 18:30";
const TIME = "18:30";

/** Comme Rust, mais seulement sous la forme `type: cahier-de-recherche`. */
export const isNotebook = (content: string) =>
  /^---\n(?:.*\n)*?type: cahier-de-recherche\n(?:.*\n)*?---\n/.test(content);

const titleOf = (content: string) => /^# (.+)$/m.exec(content)?.[1]?.trim() ?? "Sans titre";

interface FakeEntry {
  anchor: string;
  label: string;
  text: string;
  line: number;
  number: number;
}

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/** Le jour en cours d'après les titres d'année, de mois et de jour déjà lus (0 : pas encore connu). */
interface Current {
  year: number;
  month: number;
  day: number;
}

/** Met à jour le jour en cours avec une ligne de titre ; toute autre ligne qui commence par `#` l'efface (format, § 3.3). */
function readTitle(line: string, current: Current): void {
  if (!line.startsWith("#")) return;
  const year = /^## (\d{4})\s*$/.exec(line)?.[1];
  const month = /^### (\S+)\s*$/.exec(line)?.[1];
  const day = /^#### .*?(\d{1,2})(?:er)?\s*$/.exec(line)?.[1];
  if (year !== undefined) Object.assign(current, { year: Number(year), month: 0, day: 0 });
  else if (month !== undefined && MONTHS.includes(month.toLowerCase()))
    Object.assign(current, { month: MONTHS.indexOf(month.toLowerCase()) + 1, day: 0 });
  else if (day !== undefined) current.day = Number(day);
  else Object.assign(current, { year: 0, month: 0, day: 0 });
}

const two = (n: number) => String(n).padStart(2, "0");

/** L'ancre et le moment d'une entrée à `HH:MM` : ceux du jour en cours s'il est complet, sinon ceux de la doublure. */
function momentOf(current: Current, time: [string, string], entries: FakeEntry[]) {
  const { year, month, day } = current;
  const complete = year > 0 && month > 0 && day > 0;
  const base = complete ? `${year}-${two(month)}-${two(day)}-${time[0]}h${time[1]}` : MOMENT;
  const same = entries.filter((e) => e.anchor === base || e.anchor.startsWith(`${base}-`));
  const anchor = same.length === 0 ? base : `${base}-${same.length + 1}`;
  const label = complete ? `${day} ${MONTHS[month - 1]} ${year} à ${time[0]}:${time[1]}` : LABEL;
  return { anchor, label };
}

/**
 * Les entrées : chaque `- HH:MM - texte`, ses lignes en retrait à la suite (les lignes vides qui
 * les précèdent comprises, une autre ligne finit l'entrée), numérotées dans l'ordre. Sous un jour
 * complet (titres d'année, de mois et de jour), l'ancre et le moment sont ceux de ce jour et de cette
 * heure ; sinon tout est au moment figé de la doublure. Un faux : il ne vérifie pas qu'un jour est
 * complet pour reconnaître une entrée, Rust (`entries_in_text`) le fait ; la source commune des deux
 * (`ui/test-support/notebook-numbering.json`) joue les vraies règles côté Rust.
 */
export function fakeEntries(content: string): FakeEntry[] {
  const entries: FakeEntry[] = [];
  const current: Current = { year: 0, month: 0, day: 0 };
  let open = false;
  let blanks = 0;
  content.split("\n").forEach((line, index) => {
    readTitle(line, current);
    const first = /^- (\d\d):(\d\d) - (.*)$/.exec(line);
    const last = entries.at(-1);
    if (first) {
      const moment = momentOf(current, [first[1] as string, first[2] as string], entries);
      entries.push({ ...moment, text: first[3] ?? "", line: index, number: entries.length + 1 });
      open = true;
      blanks = 0;
    } else if (line.trim() === "") blanks++;
    else if (open && last && /^ {2}/.test(line)) {
      last.text += `${"\n".repeat(blanks + 1)}${line.slice(2)}`;
      blanks = 0;
    } else {
      open = false;
      blanks = 0;
    }
  });
  return entries;
}

function appended(content: string, text: string): string {
  const lines = text
    .trim()
    .split("\n")
    .map((line, index) => (index === 0 ? `- ${TIME} - ${line}` : line ? `  ${line}` : ""));
  const base = content.replace(/\n+$/, "");
  const before = content.includes(HEADINGS) ? "\n" : `\n\n${HEADINGS}\n\n`;
  return `${base}${before}${lines.join("\n")}\n`;
}

export function fakeNotebook(state: FakeNotes, helpers: NotebookHelpers): Record<string, Handler> {
  const notebook = (path: string) => {
    const note = state.notes[path];
    if (!note || !isNotebook(note.content))
      throw { message: "cette note n'est pas un cahier de recherche" };
    return note;
  };
  return {
    create_research_notebook: ({ folder = "", title = "" }) => {
      const path = helpers.freeName(folder, helpers.slug(title));
      const content = `---\ntype: cahier-de-recherche\n---\n# ${title.trim()}\n`;
      state.notes[path] = { content, modified: helpers.tick() };
      return { path };
    },
    add_entry: ({ path = "", text = "" }) => {
      const note = notebook(path);
      if (!text.trim()) throw { message: "l'entrée est vide" };
      state.notes[path] = { content: appended(note.content, text), modified: helpers.tick() };
      return fakeEntries(state.notes[path].content).at(-1);
    },
    list_entries: ({ path = "" }) => fakeEntries(notebook(path).content),
    entries_in_text: ({ text = "" }) => (isNotebook(text) ? fakeEntries(text) : []),
  };
}

/** Les entrées d'un cahier qui ont tous les mots cherchés, comme résultats de recherche. */
export function fakeEntryResults(
  path: string,
  content: string,
  has: (text: string) => boolean,
): { title: string; text: string; containerTitle: string }[] {
  if (!isNotebook(content)) return [];
  return fakeEntries(content)
    .filter((entry) => has(entry.text))
    .map((entry) => ({ title: entry.label, text: entry.text, containerTitle: titleOf(content) }));
}
