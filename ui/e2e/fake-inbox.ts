// L'Inbox simulée pour les parcours (`doc/specs/inbox.md`) : ses réglages et ses éléments, gardés d'un rechargement à
// l'autre comme les fichiers et les préférences de Rust, rangés par semaine à la lecture. Version simplifiée des règles
// du domaine Rust (sorte d'un texte, fichiers acceptés), testées côté Rust.
import type { InboxItemItem, InboxViewItem } from "../src/bridge";

const SETTINGS_KEY = "fake.inbox-settings";
const ITEMS_KEY = "fake.inbox-items";
const TRASH = ".trash/";
/** Les fichiers acceptés : images, PDF, textes. */
const ACCEPTED = /\.(png|jpe?g|gif|webp|heic|pdf|txt|md)$/i;

const stored = <T>(key: string, fallback: T): T => {
  const text = sessionStorage.getItem(key);
  return text === null ? fallback : (JSON.parse(text) as T);
};
const items = () => stored<InboxItemItem[]>(ITEMS_KEY, []);
const keep = (all: InboxItemItem[]) => sessionStorage.setItem(ITEMS_KEY, JSON.stringify(all));
const trashed = new Map<string, InboxItemItem>();

const empty = {
  ...{ text: null, preview: [], address: null, title: null, summary: null, site: null },
  ...{ image: null, file: null, fileName: null },
};

/** Le moment présent, ISO 8601 à la minute, heure locale. */
function nowText(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${date}T${two(now.getHours())}:${two(now.getMinutes())}`;
}

/** Un chemin libre pour un élément ajouté maintenant. */
function freePath(added: string): string {
  const base = `inbox/${added.replace("T", "-").replace(":", "")}`;
  const taken = new Set(items().map((item) => item.path));
  let path = `${base}.md`;
  for (let n = 2; taken.has(path); n++) path = `${base}-${n}.md`;
  return path;
}

function added(item: Omit<InboxItemItem, "path" | "added">): { path: string } {
  const when = nowText();
  const path = freePath(when);
  keep([{ ...item, path, added: when }, ...items()]);
  return { path };
}

const lines = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .slice(0, 3);

function addText(text: string) {
  const trimmed = text.trim();
  if (trimmed === "") throw { message: "Le texte est vide." };
  if (/^https?:\/\/\S+$/.test(trimmed))
    return added({ ...empty, kind: "webAddress", address: trimmed });
  return added({ ...empty, kind: "text", text: trimmed, preview: lines(trimmed) });
}

function addFile(name: string, content: string) {
  if (!ACCEPTED.test(name)) throw { message: `« ${name} » n'est pas accepté dans l'Inbox.` };
  if (/\.(txt|md)$/i.test(name)) return addText(decodeURIComponent(escape(atob(content))));
  const kind = /\.pdf$/i.test(name) ? "pdf" : "image";
  const stem = freePath(nowText()).replace(/\.md$/, "");
  return added({ ...empty, kind, file: `${stem}.assets/${name}`, fileName: name });
}

const DAY_MS = 86_400_000;
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** La semaine ISO 8601 du jour local `date`, comme Rust la donne : année de son jeudi, numéro, lundi et dimanche. */
function weekOf(date: Date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = new Date(day).getUTCDay() || 7;
  const monday = day - (weekday - 1) * DAY_MS;
  const thursday = new Date(monday + 3 * DAY_MS);
  const year = thursday.getUTCFullYear();
  const number = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS)) + 1;
  return { year, number, monday: isoDay(monday), sunday: isoDay(monday + 6 * DAY_MS) };
}

function read(): InboxViewItem {
  const current = weekOf(new Date());
  const all = items().sort((a, b) => b.added.localeCompare(a.added));
  const weeks: InboxViewItem["weeks"] = [];
  for (const item of all) {
    const week = weekOf(new Date(item.added));
    const last = weeks.at(-1);
    if (last?.monday === week.monday) last.items.push(item);
    else weeks.push({ ...week, current: week.monday === current.monday, items: [item] });
  }
  return { count: all.length, weeks, unreadable: [] };
}

interface FileArgs {
  fileName?: string;
  mediaType?: string;
  content?: string;
}

/** Ce que le collage d'un élément demande aux notes simulées. */
export interface PasteNotes {
  /** Le texte de la note, `undefined` si elle n'existe pas. */
  content(path: string): string | undefined;
  /** Joint le fichier `name` à la note ; rend le lien à insérer. */
  attach(note: string, name: string): string;
}

const NOTEBOOK = /^---\ntype: cahier-de-recherche\n/;

/** Le Markdown d'un élément collé dans `into` : un texte tel quel, un lien titré, une pièce jointe (pas dans un cahier). */
function pasted(item: InboxItemItem, into: string, notes: PasteNotes): string {
  const content = notes.content(into);
  if (content === undefined) throw { key: "erreurs-note-introuvable", params: { chemin: into } };
  if (item.kind === "text") return item.text ?? "";
  if (item.kind === "webAddress") return `[${item.title ?? item.address}](${item.address})`;
  if (NOTEBOOK.test(content)) throw { key: "erreurs-inbox-collage-refuse" };
  return notes.attach(into, item.fileName ?? "fichier");
}

/** Les commandes de l'Inbox ; `restore` est la commande « Remettre » des notes, reprise pour les éléments. */
export function fakeInbox(
  restore: ((args: Record<string, string>) => unknown) | undefined,
  notes: PasteNotes,
) {
  const settings = () => stored(SETTINGS_KEY, { active: false });
  return {
    inbox_settings: () => settings(),
    set_inbox_settings: ({ settings: next }: { settings?: { active: boolean } }) => (
      sessionStorage.setItem(SETTINGS_KEY, JSON.stringify(next)),
      null
    ),
    read_inbox: () => read(),
    count_inbox: () => {
      if (!settings().active) throw { message: "L'Inbox n'est pas activée." };
      return items().length;
    },
    read_inbox_item: ({ path }: { path?: string }) => {
      const item = items().find((each) => each.path === path);
      if (!item) throw { message: `l'élément « ${path ?? ""} » n'existe pas` };
      return item;
    },
    add_text_to_inbox: ({ text = "" }: { text?: string }) => addText(text),
    add_file_to_inbox: ({ fileName, mediaType, content = "" }: FileArgs) =>
      addFile(fileName ?? `image.${(mediaType ?? "image/png").split("/")[1]}`, content),
    change_inbox_text: ({ path, text = "" }: { path?: string; text?: string }) => {
      const change = (item: InboxItemItem) => ({ ...item, text, preview: lines(text) });
      keep(items().map((item) => (item.path === path ? change(item) : item)));
      return null;
    },
    delete_inbox_item: ({ path = "" }: { path?: string }) => {
      const item = items().find((each) => each.path === path);
      if (item) trashed.set(`${TRASH}${path}`, item);
      keep(items().filter((each) => each.path !== path));
      return `${TRASH}${path}`;
    },
    paste_inbox_item: ({ path = "", into = "" }: { path?: string; into?: string }) => {
      const item = items().find((each) => each.path === path);
      if (!item) throw { message: `l'élément « ${path} » n'existe pas` };
      const markdown = pasted(item, into, notes);
      trashed.set(`${TRASH}${path}`, item);
      keep(items().filter((each) => each.path !== path));
      return markdown;
    },
    restore_note: (args: Record<string, string>) => {
      const item = trashed.get(args.path ?? "");
      if (!item) return restore?.(args);
      trashed.delete(args.path ?? "");
      keep([item, ...items()]);
      return { path: item.path };
    },
  };
}
