// Essai de l'application réelle (fiche 0054) : les fins de ligne quand plusieurs annotations partent ensemble
// (`doc/specs/annotations.md`, « Copier » et « Effacer un paragraphe »). Copier toute une note annotée pose son texte sans
// annotations, sans fin de ligne de trop ; effacer d'un coup (Retour arrière sur la sélection) un paragraphe qui porte
// deux passages retire les deux annotations et leur ligne vide de séparation : le fichier relu sur le disque n'a aucune
// ligne vide de trop.
import type { EditorView } from "@codemirror/view";
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import { type Env, activeView, find, findAll, noteWith, notesFolder, readText } from "./env";

const WAIT = 20_000;
const PARAGRAPH = "Alpha ==premier==[^a-1111] et ==second==[^a-2222] passages.\n\n";
/**
 * La note de chaque scénario, sous son propre titre : deux notes au même texte se confondraient dans l'éditeur (la note
 * d'avant, encore montrée, passerait pour celle qu'on vient d'ouvrir).
 */
const noteTitled = (title: string) =>
  `# ${title}\n\n${PARAGRAPH}Suite.\n\n[^a-1111]: un\n[^a-2222]: deux\n`;
const COPY_NOTE = noteTitled("Essai fins de ligne copiées");
const ERASE_NOTE = noteTitled("Essai fins de ligne effacées");
const COPIED = "# Essai fins de ligne copiées\n\nAlpha premier et second passages.\n\nSuite.\n";
const ERASED = "# Essai fins de ligne effacées\n\nSuite.\n";

const cards = () => findAll(".column.active .annotation-card[data-annotation]");

/** Ouvre la note `path`, de texte `note`, et attend son texte et ses deux cartes d'annotation. */
async function shown(env: Env, path: string, note: string): Promise<EditorView> {
  env.open(path);
  const view = await until(
    "la note dans l'éditeur",
    () => (activeView()?.state.doc.toString() === note ? activeView() : null),
    WAIT,
  );
  await until(
    "le panneau des annotations",
    () => find(".column.active .annotations-zone:not([hidden])"),
    WAIT,
  );
  await until("deux cartes d'annotation", () => (cards().length === 2 ? true : null), WAIT);
  return view;
}

/** Ce que l'éditeur pose dans le presse-papiers pour un Cmd+C sur toute la note. */
function copiedAll(view: EditorView): string {
  view.focus();
  view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
  const transfer = new DataTransfer();
  const event = new Event("copy", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: transfer });
  view.contentDOM.dispatchEvent(event);
  return transfer.getData("text/plain");
}

async function copyWholeNote(env: Env, trial: Trial): Promise<void> {
  const view = await shown(env, await noteWith(env, "", COPY_NOTE), COPY_NOTE);
  const copied = copiedAll(view);
  trial.measure("copié", copied);
  trial.check(
    "la copie de toute la note est son texte sans annotations, sans ligne en plus",
    copied === COPIED,
    JSON.stringify(copied),
  );
}

async function eraseParagraph(env: Env, trial: Trial): Promise<void> {
  const path = await noteWith(env, "", ERASE_NOTE);
  const view = await shown(env, path, ERASE_NOTE);
  const from = ERASE_NOTE.indexOf(PARAGRAPH);
  view.focus();
  view.dispatch({ selection: { anchor: from, head: from + PARAGRAPH.length } });
  view.contentDOM.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Backspace",
      code: "Backspace",
      bubbles: true,
      cancelable: true,
    }),
  );
  const shownText = view.state.doc.toString();
  trial.measure("texte montré", shownText);

  trial.check(
    "le paragraphe et les deux annotations partent, sans ligne vide de trop",
    shownText === ERASED,
    JSON.stringify(shownText),
  );
  await until("aucune carte d'annotation", () => (cards().length === 0 ? true : null), WAIT).catch(
    () => null,
  );
  trial.check("le panneau n'a plus de carte", cards().length === 0, `${cards().length} cartes`);
  const disk = await until(
    "la note enregistrée sur le disque",
    async () => {
      const text = await readText(`${notesFolder(env)}/${path}`);
      return text !== null && !text.includes("Alpha") ? text : null;
    },
    WAIT,
  ).catch(() => null);
  trial.measure("disque", disk);
  trial.check(
    "le fichier sur le disque n'a aucune ligne vide de trop",
    disk === ERASED,
    JSON.stringify(disk),
  );
}

export const annotationsLinesScenarios = (env: Env): Scenario[] => [
  {
    name: "Annotations : copier toute une note annotée, sans fin de ligne de trop",
    run: (t) => copyWholeNote(env, t),
  },
  {
    name: "Annotations : effacer un paragraphe qui porte deux passages, sans ligne vide de trop",
    run: (t) => eraseParagraph(env, t),
  },
];
