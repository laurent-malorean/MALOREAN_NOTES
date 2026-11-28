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

/**
 * Les entrées : chaque `- HH:MM - texte`, ses lignes en retrait à la suite (les lignes vides qui
 * les précèdent comprises, une autre ligne finit l'entrée), numérotées dans l'ordre. Un faux : il
 * ne regarde pas le jour, Rust (`entries_in_text`) le fait ; la source commune des deux
 * (`ui/test-support/notebook-numbering.json`) joue les vraies règles côté Rust.
 */
export function fakeEntries(content: string): FakeEntry[] {
  const entries: FakeEntry[] = [];
  let open = false;
  let blanks = 0;
  content.split("\n").forEach((line, index) => {
    const first = /^- \d\d:\d\d - (.*)$/.exec(line);
    const last = entries.at(-1);
    if (first) {
      const rank = entries.length + 1;
      const anchor = rank === 1 ? MOMENT : `${MOMENT}-${rank}`;
      entries.push({ anchor, label: LABEL, text: first[1] ?? "", line: index, number: rank });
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
