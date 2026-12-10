// Essai de l'application réelle (fiche 0054) : masquer et montrer le panneau des annotations, et écrire une annotation
// de plusieurs lignes (`doc/specs/annotations.md`, §§ 2.2 et 2.3). Le bouton des annotations de l'en-tête de la colonne
// masque le panneau (le texte prend toute la largeur, le réglage est gardé par Rust), Cmd+Maj+A le remontre ; un clic
// dans un passage annoté remontre aussi le panneau masqué, sur la carte du passage ; puis une
// carte modifiée sur deux lignes, enregistrée par Cmd+Entrée, s'écrit sur le disque en note de bas de page Markdown
// (ligne de suite indentée de 4 espaces).
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import {
  type Env,
  activeView,
  centreOf,
  commandShift,
  find,
  noteWith,
  notesFolder,
  readText,
  rectOf,
} from "./env";

const WAIT = 20_000;
/**
 * La note de chaque scénario, sous son propre titre : deux notes au même texte se confondraient dans l'éditeur (la note
 * d'avant, encore montrée, passerait pour celle qu'on vient d'ouvrir).
 */
const noteTitled = (title: string) =>
  `# ${title}\n\nLe ==devis==[^a-1111] est parti.\n\n[^a-1111]: avant\n`;
const HIDDEN_NOTE = noteTitled("Essai panneau masqué");
const LINES_NOTE = noteTitled("Essai annotation de plusieurs lignes");
const CLICK_NOTE = noteTitled("Essai clic dans un passage");
const TYPED = "Vérifier le prix\n\nRelancer lundi";
const WRITTEN = "[^a-1111]: Vérifier le prix\n\n    Relancer lundi\n";

const zone = () => find<HTMLElement>(".column.active .annotations-zone");
const button = () => find<HTMLButtonElement>(".column.active .column-annotations");
const textWidth = () =>
  find<HTMLElement>(".column.active .note-text")?.getBoundingClientRect().width ?? 0;

async function shown(env: Env, note: string): Promise<string> {
  const path = await noteWith(env, "", note);
  env.open(path);
  await until(
    "la note dans l'éditeur",
    () => (activeView()?.state.doc.toString() === note ? true : null),
    WAIT,
  );
  await until("le panneau des annotations", () => (zone()?.hidden === false ? true : null), WAIT);
  return path;
}

async function hideAndShow(env: Env, trial: Trial): Promise<void> {
  await shown(env, HIDDEN_NOTE);
  const toggle = button();
  trial.check(
    "le bouton des annotations est dans l'en-tête de la colonne",
    toggle?.hidden === false,
  );
  trial.check(
    "sa pastille dit une annotation",
    toggle?.querySelector(".column-annotations-count")?.textContent === "1",
  );
  const before = textWidth();
  toggle?.click();
  await until("le panneau masqué", () => (zone()?.hidden === true ? true : null), WAIT).catch(
    () => null,
  );
  const after = textWidth();
  trial.measure("largeur du texte", { montré: before, masqué: after });
  trial.check("le panneau est masqué", zone()?.hidden === true);
  trial.check("le texte prend la place du panneau", after > before, `${before} → ${after}`);
  trial.check(
    "le bouton dit « Afficher les annotations »",
    toggle?.getAttribute("aria-label") === "Afficher les annotations",
  );
  const kept = await env.bridge.annotationsPanelShown();
  trial.check("Rust garde le panneau masqué", !kept);
  commandShift(activeView()?.contentDOM ?? document.body, "A", "KeyA");
  await until("le panneau montré", () => (zone()?.hidden === false ? true : null), WAIT).catch(
    () => null,
  );
  trial.check("Cmd+Maj+A remontre le panneau", zone()?.hidden === false);
  trial.check("Rust garde le panneau montré", await env.bridge.annotationsPanelShown());
}

/**
 * Un clic de souris au milieu de `target`, comme l'utilisateur : appui, relâche, clic. `detail` compte les clics : sans
 * lui (0), CodeMirror lirait un triple clic et sélectionnerait toute la ligne.
 */
function clickIn(target: HTMLElement): void {
  const at = centreOf(rectOf(target));
  const init = {
    bubbles: true,
    cancelable: true,
    button: 0,
    detail: 1,
    clientX: at.x,
    clientY: at.y,
  };
  target.dispatchEvent(new MouseEvent("mousedown", init));
  target.dispatchEvent(new MouseEvent("mouseup", init));
  target.dispatchEvent(new MouseEvent("click", init));
}

async function clickShows(env: Env, trial: Trial): Promise<void> {
  await shown(env, CLICK_NOTE);
  button()?.click();
  await until("le panneau masqué", () => (zone()?.hidden === true ? true : null), WAIT).catch(
    () => null,
  );
  trial.check("le panneau est masqué", zone()?.hidden === true);
  const passage = find<HTMLElement>(".column.active .cm-annotation-passage");
  trial.check("le passage annoté est à l'écran", passage !== null);
  if (passage !== null) clickIn(passage);
  await until("le panneau montré", () => (zone()?.hidden === false ? true : null), WAIT).catch(
    () => null,
  );
  trial.check("un clic dans le passage remontre le panneau", zone()?.hidden === false);
  trial.check(
    "la carte du passage est mise en évidence",
    find(".column.active .annotation-card-current") !== null,
  );
  trial.check("Rust garde le panneau montré", await env.bridge.annotationsPanelShown());
  // En échec, le panneau resterait masqué pour les scénarios suivants : le bouton le remontre.
  if (zone()?.hidden === true) button()?.click();
}

async function severalLines(env: Env, trial: Trial): Promise<void> {
  const path = await shown(env, LINES_NOTE);
  find<HTMLElement>(".column.active .annotation-text")?.click();
  const field = await until(
    "la zone de texte de la carte",
    () => find<HTMLTextAreaElement>(".column.active .annotation-input"),
    WAIT,
  );
  field.value = TYPED;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  const init = { key: "Enter", metaKey: true, bubbles: true, cancelable: true };
  field.dispatchEvent(new KeyboardEvent("keydown", init));
  const disk = await until(
    "la note enregistrée sur le disque",
    async () => {
      const text = await readText(`${notesFolder(env)}/${path}`);
      return text?.includes("Relancer") === true ? text : null;
    },
    WAIT,
  ).catch(() => null);
  trial.measure("disque", disk);
  trial.check(
    "l'annotation de plusieurs lignes s'écrit en note de bas de page Markdown",
    disk?.endsWith(WRITTEN) === true,
    JSON.stringify(disk),
  );
  const card = await until(
    "la carte relue",
    () => {
      const text = find<HTMLElement>(".column.active .annotation-text");
      return text?.textContent === TYPED ? text : null;
    },
    WAIT,
  ).catch(() => null);
  trial.check("la carte montre les retours à la ligne", card !== null);
}

export const annotationsDisplayScenarios = (env: Env): Scenario[] => [
  {
    name: "Annotations : masquer le panneau par le bouton de la colonne, le remontrer par Cmd+Maj+A",
    run: (t) => hideAndShow(env, t),
  },
  {
    name: "Annotations : panneau masqué, un clic dans un passage le remontre sur sa carte",
    run: (t) => clickShows(env, t),
  },
  {
    name: "Annotations : une annotation de plusieurs lignes, enregistrée par Cmd+Entrée",
    run: (t) => severalLines(env, t),
  },
];
