// L'Inbox de l'application montée sur un faux Rust qui note chaque appel, pour les tests de l'écran et de ses éléments.
import { recordedScreen, workspaceScreen } from "./app-fixture";
import { inboxOf, NOW, textItem } from "./inbox-fixture";
import type { InboxItemItem, InboxViewItem } from "../src/bridge";
import { type Columns, columnsStarted, noteOpened } from "../src/state/columns";
import { createInbox } from "../src/app/inbox";

export interface InboxAppOptions {
  active?: boolean;
  /** Le nom de la commande qui échoue. */
  failing?: string;
  /** Les lectures de l'Inbox attendent qu'on les libère. */
  held?: boolean;
  /** Les lectures d'un élément attendent qu'on les libère. */
  heldItem?: boolean;
  /** Le nombre d'éléments, et les enregistrements, attendent qu'on les libère. */
  heldCount?: boolean;
  heldSave?: boolean;
  /** Le texte relu d'un élément ; « # Relu » par défaut. */
  text?: string;
  /** Les fichiers sont chargés par la fenêtre (adresse donnée), pas par le test. */
  fetched?: (path: string) => string;
  /** L'entrée « Inbox » n'a pas de compteur. */
  uncounted?: boolean;
  view?: InboxViewItem;
  /** Ce que rend le collage d'un élément ; un refus s'il est absent et `failing` vaut « coller ». */
  pasted?: string;
}

/** Ce que le faux Rust a noté, et les réponses retenues qu'un test libère. */
function recorded(options: InboxAppOptions) {
  return {
    options,
    log: [] as string[],
    loads: [] as string[],
    errors: [] as string[],
    messages: [] as { text: string; kind?: string; run?: () => Promise<unknown> }[],
    active: options.active ?? true,
    pending: [] as ((view: InboxViewItem) => void)[],
    items: [] as ((item: InboxItemItem) => void)[],
    counts: [] as ((count: number) => void)[],
    saves: [] as (() => void)[],
    /** Le texte brut du presse-papiers du Mac. */
    clipboard: null as string | null,
  };
}

type Record = ReturnType<typeof recorded>;

const failing = (record: Record, name: string) => {
  if (record.options.failing === name) throw { message: `${name} refusé` };
};

/** Une réponse tout de suite, ou retenue dans `held` si le test le demande. */
function answer<T>(value: T, hold: boolean | undefined, held: ((value: T) => void)[]): Promise<T> {
  if (!hold) return Promise.resolve(value);
  return new Promise((resolve) => held.push(() => resolve(value)));
}

/** Les lectures : réglages, Inbox, compteur, élément. */
function reads(record: Record) {
  const { options, log } = record;
  return {
    inboxSettings: async () => (failing(record, "réglages"), { active: record.active }),
    setInboxSettings: async (next: { active: boolean }) => {
      failing(record, "régler");
      log.push(`régler ${next.active}`);
      record.active = next.active;
      return null;
    },
    readInbox: () => {
      log.push("lire");
      const view = options.view ?? inboxOf();
      if (!options.held) return Promise.resolve(view);
      return new Promise<InboxViewItem>((resolve) => record.pending.push(resolve));
    },
    countInbox: () => {
      log.push("compter");
      if (!record.active) return Promise.reject({ message: "pas activée" });
      if (!options.heldCount) return Promise.resolve(5);
      return new Promise<number>((resolve) => record.counts.push(resolve));
    },
    readInboxItem: (path: string) => {
      log.push(`lire ${path}`);
      return answer(
        textItem({ path, text: options.text ?? "# Relu" }),
        options.heldItem,
        record.items,
      );
    },
    fileAddress: (path: string) => options.fetched?.(path) ?? `asset://${path}`,
  };
}

/** Les écritures : ajouter, changer, supprimer, remettre, ouvrir ailleurs. */
function writes(record: Record) {
  const { options, log } = record;
  return {
    addTextToInbox: async (text: string, pasted: boolean) => {
      failing(record, "ajouter");
      log.push(`ajouter ${pasted ? "collé" : "écrit"} ${text}`);
      return { path: "inbox/a.md" };
    },
    addFileToInbox: async (file: Blob, origin: unknown) => {
      const { name } = file as File;
      if (name.endsWith(".key"))
        throw { key: "erreurs-inbox-fichier-refuse", params: { nom: name } };
      log.push(`fichier ${JSON.stringify(origin)}`);
      return { path: "inbox/b.md" };
    },
    errorMessage: (error: unknown) =>
      `« ${(error as { params: { nom: string } }).params.nom} » refusé.`,
    changeInboxText: (path: string, text: string) => {
      log.push(`changer ${path} ${text}`);
      if (options.failing === "changer") return Promise.reject({ message: "changer refusé" });
      return answer(null, options.heldSave, record.saves);
    },
    copyPlainText: async (text: string) => (
      log.push(`presse-papiers ${text}`),
      (record.clipboard = text),
      null
    ),
    clipboardPlainText: async () => record.clipboard,
    pasteInboxItem: async (path: string, into: string) => {
      if (record.options.failing === "coller")
        throw { key: "erreurs-inbox-collage-refuse", params: { nom: path } };
      log.push(`coller ${path} dans ${into}`);
      return record.options.pasted ?? "collé";
    },
    deleteInboxItem: async (path: string) => (log.push(`supprimer ${path}`), `.trash/${path}`),
    restoreNote: async (path: string) => (log.push(`restaurer ${path}`), null as never),
    openWebAddress: async (address: string) => (log.push(`navigateur ${address}`), null),
    openLinkTarget: async (path: string, target: string) => (
      log.push(`ouvrir ${path} ${target}`),
      null
    ),
  };
}

/** La barre latérale (l'entrée « Inbox » et son compteur, des entrées qui ferment l'écran) et la zone de contenu. */
function placed(uncounted = false) {
  const area = document.createElement("section");
  const editor = document.createElement("div");
  const folders = document.createElement("aside");
  const count = uncounted ? "" : `<span class="inbox-count" hidden></span>`;
  folders.innerHTML = `<button data-inbox>${count}</button>
    <button data-in-out></button><button data-favorites></button><nav class="folders-list"></nav>`;
  const entry = folders.querySelector("[data-inbox]") as HTMLButtonElement;
  area.append(folders, editor);
  document.body.replaceChildren(area);
  return { area, editor, folders, entry };
}

export function inboxApp(options: InboxAppOptions = {}) {
  const record = recorded(options);
  const { log, loads, errors, messages } = record;
  const { screen } = recordedScreen(workspaceScreen());
  const { area, editor, folders, entry } = placed(options.uncounted);
  const columns = { now: noteOpened(columnsStarted, "Lecture.md") as Columns };
  const inbox = createInbox({
    backend: { ...reads(record), ...writes(record) },
    screen,
    settings: { openCategory: (name) => log.push(`réglages ${name}`) },
    columns: { current: () => columns.now },
    ...{ area, folders, editor, entry },
    workspacePath: () => "/lib",
    now: () => NOW,
    ...(options.fetched
      ? {}
      : {
          load: async (address: string) => {
            loads.push(address);
            throw new Error("pas de PDF ici");
          },
        }),
    open: (path) => log.push(`ouvrir ${path}`),
    show: (text, kind, action) =>
      messages.push({ text, kind, run: action && (() => action.run()) }),
    error: (error) => errors.push((error as { message: string }).message),
    run: (action) => void action.catch((error: { message: string }) => errors.push(error.message)),
  });
  const shown = () => editor.querySelector<HTMLElement>(".inbox-screen");
  const card = (path: string) =>
    shown()?.querySelector<HTMLElement>(`.inbox-item[data-path="${path}"]`) as HTMLElement;
  const field = () => shown()?.querySelector("textarea") as HTMLTextAreaElement;
  const count = entry.querySelector(".inbox-count") as HTMLElement;
  const { pending, items, counts, saves } = record;
  return {
    ...{ inbox, log, loads, errors, messages, pending, items, counts, saves, screen, record },
    ...{ area, folders, columns, editor, entry, count, shown, card, field },
  };
}

export const pasteEvent = (text: string, files: File[] = []) => {
  const data = new DataTransfer();
  data.setData("text/plain", text);
  for (const file of files) data.items.add(file);
  return new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
};
