// Essai de l'application réelle (fiche 0054) : deux échecs que la fenêtre doit dire avec les bons mots.
// - Canvas : « Copier l'adresse » d'une carte de page web quand le presse-papiers du Mac refuse l'écriture : un message
//   le dit. Le refus est celui de la vraie fenêtre (WebKit refuse l'écriture sans geste réel de l'utilisateur) ; le
//   rapport mesure la réponse réelle du presse-papiers, que l'essai observe sans la remplacer.
// - Note ouverte : une autre application y écrit des octets qui ne sont pas du texte (UTF-8) : la lecture échoue, la
//   fenêtre montre l'erreur une seule fois et jamais « supprimée », l'onglet garde son titre lisible. Une autre note
//   ouverte est réellement supprimée du disque : « supprimée » une seule fois, sans erreur.
import { invoke } from "@tauri-apps/api/core";
import type { Scenario, Trial } from "../runner";
import { messageOf } from "../runner";
import { pause, until } from "../wait";
import {
  type Env,
  activeView,
  find,
  menuChoice,
  noteWith,
  notesFolder,
  rightClick,
  writeDisk,
} from "./env";

const WAIT = 20_000;
/** Le temps laissé à un message qui ne doit pas venir : plus que le suivi des fichiers et la relecture de la note. */
const QUIET_MS = 3_000;
const URL = "https://example.org/essai-copie";
const CANVAS = "Essai copie refusée.canvas";
const COPY_REFUSED = "L'adresse n'a pas pu être copiée dans le presse-papiers.";
const DELETED = "Cette note a été supprimée hors de l'application";
const UNREADABLE = "n'est pas un texte lisible (UTF-8)";
const UNREADABLE_TITLE = "Note devenue illisible";
const DELETED_TITLE = "Note supprimée ailleurs";
const KEPT = "texte gardé";
/** Des octets qui ne sont pas de l'UTF-8 (« é » en Latin-1, puis un octet jamais valide). */
const NOT_UTF8 = new Uint8Array([0x23, 0x20, 0xe9, 0x74, 0xe9, 0x0a, 0xff, 0xfe, 0x0a]);

/**
 * Les messages ajoutés à la fenêtre depuis maintenant (gravité et texte) : un message ne reste que 5 s. `stop` ferme
 * ceux qui sont encore là : le scénario suivant, qui peut compter les messages montrés, ne voit pas ceux de celui-ci.
 */
function watchMessages(): { list: () => string[]; stop: () => void } {
  const added: HTMLElement[] = [];
  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (node instanceof HTMLElement && node.classList.contains("toast")) added.push(node);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  const text = (toast: HTMLElement) =>
    `${toast.className.replace("toast ", "")} : ${(toast.textContent ?? "").trim()}`;
  return {
    list: () => added.map(text),
    stop: () => {
      observer.disconnect();
      for (const toast of added) toast.querySelector<HTMLButtonElement>(".toast-close")?.click();
    },
  };
}

/** La réponse réelle du presse-papiers aux écritures faites pendant `action` : observée, jamais remplacée. */
async function clipboardAnswers(
  action: (answers: readonly string[]) => Promise<void>,
): Promise<string[]> {
  const clipboard = navigator.clipboard;
  const original = clipboard.writeText.bind(clipboard);
  const answers: string[] = [];
  clipboard.writeText = (text: string) => {
    const written = original(text);
    written.then(
      () => answers.push("acceptée"),
      (error: unknown) => answers.push(`refusée (${messageOf(error)})`),
    );
    return written;
  };
  try {
    await action(answers);
  } finally {
    clipboard.writeText = original;
  }
  return answers;
}

async function copyRefused(env: Env, trial: Trial): Promise<void> {
  const card = { id: "lien", type: "link", url: URL, x: 0, y: 0, width: 320, height: 180 };
  await writeDisk(`${notesFolder(env)}/${CANVAS}`, JSON.stringify({ nodes: [card], edges: [] }));
  env.open(CANVAS);
  const shown = await until(
    "la carte de page web dans le canvas",
    () => find('.canvas-card[data-id="lien"]'),
    WAIT,
  );
  trial.measure("activation de l'utilisateur", navigator.userActivation?.isActive ?? "inconnue");
  const messages = watchMessages();
  try {
    const answers = await clipboardAnswers(async (heard) => {
      rightClick(shown);
      const choice = await until(
        "« Copier l'adresse » au clic droit",
        () => menuChoice("Copier l'adresse"),
        WAIT,
      );
      choice.click();
      await until("la réponse du presse-papiers", () => (heard.length > 0 ? true : null), WAIT);
      await pause(QUIET_MS);
    });
    trial.measure("réponse du presse-papiers", answers);
    trial.measure("messages", messages.list());
    const refused = answers.some((answer) => answer.startsWith("refusée"));
    trial.check(
      "le presse-papiers de la vraie fenêtre refuse l'écriture",
      refused,
      answers.join(" ; "),
    );
    if (!refused) trial.note("refus non provoqué : le message de refus n'a pas pu être vérifié");
    const said = messages
      .list()
      .filter((m) => m.startsWith("toast-error") && m.includes(COPY_REFUSED));
    trial.check(
      "le refus est dit par un message d'erreur",
      refused && said.length === 1,
      messages.list().join(" | ") || "aucun message",
    );
  } finally {
    messages.stop();
  }
}

/** Une note neuve, ouverte dans la colonne active et montrée par l'éditeur ; rend son chemin et son fichier sur le disque. */
async function openedNote(env: Env, title: string): Promise<{ path: string; file: string }> {
  const path = await noteWith(env, "", `# ${title}\n\n${KEPT}\n`);
  env.open(path);
  await until(
    `la note « ${title} » dans l'éditeur`,
    () => (activeView()?.state.doc.toString().includes(title) === true ? true : null),
    WAIT,
  );
  return { path, file: `${notesFolder(env)}/${path}` };
}

/** Les messages montrés après `change` (fait sur le disque), jusqu'à celui qu'on attend et un temps de calme. */
async function messagesAfter(change: () => Promise<unknown>, expected: string): Promise<string[]> {
  const messages = watchMessages();
  try {
    await change();
    await until(
      `un message qui contient « ${expected} »`,
      () => (messages.list().some((m) => m.includes(expected)) ? true : null),
      WAIT,
    ).catch(() => null);
    await pause(QUIET_MS);
    return messages.list();
  } finally {
    messages.stop();
  }
}

/** Ferme l'onglet de la note `path` : les scénarios suivants, qui changent d'espace de travail, n'ont pas à relire une
 * note que celui-ci a rendue illisible ou supprimée. */
async function closeTab(path: string): Promise<void> {
  const tab = `.tab[title="${CSS.escape(path)}"]`;
  find<HTMLButtonElement>(`${tab} .tab-close`)?.click();
  await until(`l'onglet de ${path} fermé`, () => (find(tab) === null ? true : null), WAIT);
}

const shown = (messages: readonly string[]) => messages.join(" | ") || "aucun message";

/** Combien de messages de cette gravité contiennent ce texte. */
const count = (messages: readonly string[], kind: string, text: string) =>
  messages.filter((m) => m.startsWith(kind) && m.includes(text)).length;

/** Le titre que montre l'onglet de la note `path`. */
const tabTitle = (path: string) =>
  find(`.tab[title="${CSS.escape(path)}"] .tab-title`)?.textContent?.trim() ?? "aucun onglet";

async function unreadable(env: Env, trial: Trial): Promise<void> {
  const { path, file } = await openedNote(env, UNREADABLE_TITLE);
  const messages = await messagesAfter(() => writeDisk(file, NOT_UTF8), UNREADABLE);
  trial.measure("messages", messages);
  trial.check(
    "une note illisible montre l'erreur de lecture, une seule fois",
    count(messages, "toast-error", UNREADABLE) === 1,
    shown(messages),
  );
  trial.check(
    "une note illisible n'est pas dite supprimée",
    !messages.some((m) => m.includes(DELETED)),
    shown(messages),
  );
  const text = activeView()?.state.doc.toString() ?? "";
  trial.check("l'éditeur garde le texte", text.includes(KEPT), text.slice(0, 80));
  const title = tabTitle(path);
  trial.check("l'onglet garde son titre lisible", title === UNREADABLE_TITLE, title);
  await closeTab(path);
  await invoke<null>("essai_remove_file", { path: file });
}

async function deleted(env: Env, trial: Trial): Promise<void> {
  const { path, file } = await openedNote(env, DELETED_TITLE);
  const messages = await messagesAfter(
    () => invoke<null>("essai_remove_file", { path: file }),
    DELETED,
  );
  trial.measure("messages", messages);
  trial.check(
    "un fichier supprimé du disque est dit supprimé, une seule fois",
    count(messages, "toast-warning", DELETED) === 1,
    shown(messages),
  );
  trial.check(
    "aucune erreur pour une note supprimée",
    !messages.some((m) => m.startsWith("toast-error")),
    shown(messages),
  );
  const text = activeView()?.state.doc.toString() ?? "";
  trial.check("l'éditeur garde le texte", text.includes(KEPT), text.slice(0, 80));
  await closeTab(path);
}

export const failureMessagesScenarios = (env: Env): Scenario[] => [
  {
    name: "Canvas : le presse-papiers refuse de copier une adresse, un message le dit",
    run: (t) => copyRefused(env, t),
  },
  {
    name: "Note ouverte devenue illisible sur le disque : une erreur, pas « supprimée », titre gardé",
    run: (t) => unreadable(env, t),
  },
  {
    name: "Note ouverte supprimée du disque : « supprimée » une fois, sans erreur",
    run: (t) => deleted(env, t),
  },
];
