// Essai de l'application réelle (fiches 0054 et 0067) : le menu de création, dans la vraie fenêtre.
// Le bouton « + Nouveau » est visible dans l'en-tête de la colonne des notes, seul ; un clic l'ouvre,
// entièrement dans la fenêtre, chaque entrée reçoit le pointeur ; « Canvas » crée un fichier
// `.canvas` sur le disque ; « Note », premier choix, crée une note.
import type { Scenario, Trial } from "../runner";
import { until } from "../wait";
import { type Env, type Rect, centreOf, find, findAll, notesFolder, readDisk, rectOf } from "./env";

const WAIT = 20_000;
const ENTRIES = [
  "Note",
  "Note depuis un modèle",
  "Cahier de recherche",
  "Carte mentale",
  "Canvas",
  "CRM",
  "Agenda 12",
];

const menu = () => find<HTMLElement>(".context-menu");
const entries = () => findAll<HTMLButtonElement>(".context-menu button");
const label = (entry: Element) => entry.querySelector(".context-menu-label")?.textContent ?? "";

/** Le rectangle est à l'écran, avec une surface, et le pointeur atteint l'élément en son centre. */
function reachable(element: Element | null): boolean {
  if (element === null) return false;
  const rect = rectOf(element);
  const at = centreOf(rect);
  const hit = document.elementFromPoint(at.x, at.y);
  return rect.width > 0 && rect.height > 0 && hit !== null && element.contains(hit);
}

/** `inner` tient dans `outer`. */
const within = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y >= outer.y &&
  inner.y + inner.height <= outer.y + outer.height;

/** Le rectangle du dessin d'un bouton, ou `null` s'il n'en a pas. */
function drawnRect(button: Element): Rect | null {
  const drawing = button.querySelector("svg");
  return drawing === null ? null : rectOf(drawing);
}

/** Le bouton « + Nouveau », seul, visible, dans l'en-tête de la colonne des notes. */
function checkButton(trial: Trial): void {
  const button = find<HTMLElement>("[data-new-menu]");
  const header = find<HTMLElement>(".notes-panel .side-panel-header");
  if (button === null || header === null) throw new Error("bouton absent");
  const [b, h] = [rectOf(button), rectOf(header)];
  trial.measure("menuDeCréation", { bouton: b, enTête: h });
  trial.check(
    "le bouton « + Nouveau » est visible et tient dans l'en-tête de la colonne des notes",
    b.width > 0 && b.height > 0 && within(b, h),
    JSON.stringify({ b, h }),
  );
  trial.check(
    "c'est le seul bouton de l'en-tête",
    findAll<HTMLElement>(".notes-panel .side-panel-header button").length === 1,
    "",
  );
  const drawn = drawnRect(button);
  trial.check(
    "le dessin du chevron a une surface (il se voit)",
    drawn !== null && drawn.width >= 8 && drawn.height >= 8,
    JSON.stringify(drawn),
  );
  trial.check("le bouton reçoit le pointeur", reachable(button), "");
  trial.check(
    "le bouton a son nom accessible « Nouveau contenu »",
    button.getAttribute("aria-label") === "Nouveau contenu",
    "",
  );
}

/** Le menu est tenu entier dans la fenêtre, a ses sept entrées dans l'ordre, et chacune reçoit le pointeur. */
function checkMenu(trial: Trial, where: string): void {
  const shown = menu();
  const rect = shown === null ? null : rectOf(shown);
  trial.check(
    `${where} : le menu est entièrement dans la fenêtre`,
    rect !== null &&
      rect.x >= 0 &&
      rect.y >= 0 &&
      rect.x + rect.width <= window.innerWidth &&
      rect.y + rect.height <= window.innerHeight,
    JSON.stringify(rect),
  );
  trial.check(
    `${where} : les sept entrées, dans l'ordre`,
    entries().map(label).join("|") === ENTRIES.join("|"),
    entries().map(label).join("|"),
  );
  const blocked = entries().filter((entry) => !reachable(entry));
  trial.check(
    `${where} : chaque entrée reçoit le pointeur`,
    blocked.length === 0,
    blocked.map(label).join(),
  );
}

async function buttonScenario(env: Env, trial: Trial): Promise<void> {
  // Le dossier affiché est la racine : le canvas y sera créé.
  find<HTMLElement>('.folder-item[data-path=""]')?.click();
  await until("la racine affichée", () => find('.folder-item.selected[data-path=""]'), WAIT);
  checkButton(trial);
  find<HTMLElement>("[data-new-menu]")?.click();
  await until("le menu de création", () => menu(), WAIT);
  checkMenu(trial, "bouton");
  const canvas = entries().find((entry) => label(entry) === "Canvas");
  if (canvas === undefined) throw new Error("entrée « Canvas » absente");
  canvas.click();
  const input = await until("le nom du canvas", () => find<HTMLInputElement>(".name-prompt-input"));
  input.value = "Essai menu";
  input.form?.requestSubmit();
  const file = `${notesFolder(env)}/essai-menu.canvas`;
  const written = await until("le canvas sur le disque", () => readDisk(file), WAIT).catch(
    () => null,
  );
  trial.check("« Canvas » du menu crée un fichier .canvas sur le disque", written !== null, file);
}

async function noteScenario(env: Env, trial: Trial): Promise<void> {
  const before = (await env.bridge.listAllNotes()).length;
  find<HTMLElement>("[data-new-menu]")?.click();
  await until("le menu de création", () => menu(), WAIT);
  const note = entries().find((entry) => label(entry) === "Note");
  if (note === undefined) throw new Error("entrée « Note » absente");
  note.click();
  const after = await until(
    "la note créée",
    async () => {
      const count = (await env.bridge.listAllNotes()).length;
      return count > before ? count : null;
    },
    WAIT,
  ).catch(() => before);
  trial.check("« Note » du menu crée une note", after === before + 1, `${before} -> ${after}`);
  trial.check("le menu se ferme après le choix", menu() === null, "");
}

export function newContentMenuScenarios(env: Env): Scenario[] {
  return [
    { name: "menu de création : bouton, entrées, canvas", run: (t) => buttonScenario(env, t) },
    { name: "menu de création : note", run: (t) => noteScenario(env, t) },
  ];
}
