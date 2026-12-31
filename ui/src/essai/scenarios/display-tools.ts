// Essai de l'application réelle (fiche 0054, fiches 0064 et 0138) : la bande du haut dans la vraie fenêtre. Elle ne
// porte plus que le champ de recherche et les quatre boutons d'affichage (Focus, Plein écran, Claude, Codex), sur une seule
// ligne, rangés à droite sans se chevaucher ; chaque icône reçoit le pointeur ; la colonne Claude Code ouverte ou la
// bande resserrée, la recherche rétrécit sans passer à la ligne ni déborder ; la bande est unique, aucun bouton ne
// passe sous la réserve gauche. Les boutons de mise en forme ne sont plus dans la bande : ils sont sous les onglets.
import { CODEX_TEXTS } from "../../state/assistant";
import type { Scenario, Trial } from "../runner";
import { type Rect, centreOf, find, findAll, rectOf } from "./env";

const NAMES = ["Focus", "Plein écran", "Claude", "Codex"];
/** Le minimum du champ de recherche : 6 rem. */
const SEARCH_MINIMUM = 96;
/** Le temps que la fenêtre se remette en page après avoir caché les panneaux ou ouvert la colonne Claude Code. */
const SETTLE_MS = 300;
/** Écart toléré entre les milieux de deux éléments d'une même ligne. */
const SAME_ROW = 2;
/** La bande resserrée à cette largeur utile : 6 rem de recherche, un écart et les quatre boutons d'affichage. */
const SQUEEZED_WIDTH = 300;

const strip = () => find<HTMLElement>(".editor-tools");
const named = (name: string) =>
  find<HTMLButtonElement>(`.display-tools button[aria-label="${name}"]`);
/** Le bouton des panneaux latéraux : dans la réserve gauche de la bande du haut. */
const sidePanels = () =>
  find<HTMLButtonElement>('.window-bar button[aria-label="Panneaux latéraux"]');

/** Les marges gauche et droite de la bande des outils : celle de gauche contient toujours la réserve. */
function padding(): number {
  const row = strip();
  if (row === null) return 0;
  const style = getComputedStyle(row);
  return parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
}

const middle = (rect: Rect) => rect.y + rect.height / 2;

/** Le pointeur atteint-il l'élément (aucune autre couche ne le recouvre) ? */
function pointable(element: HTMLElement | null): boolean {
  if (element === null) return false;
  const rect = rectOf(element);
  const at = centreOf(rect);
  const hit = document.elementFromPoint(at.x, at.y);
  return rect.width > 0 && rect.height > 0 && hit !== null && element.contains(hit);
}

function checkNames(trial: Trial): void {
  const missing = NAMES.filter((name) => named(name) === null);
  trial.check("les quatre boutons d'affichage ont leur nom", missing.length === 0, missing.join());
  const withText = findAll<HTMLElement>(".display-tools button").filter(
    (button) => (button.textContent ?? "").trim() !== "" || button.querySelector("svg") === null,
  );
  trial.check("chaque bouton est une icône seule", withText.length === 0, String(withText.length));
  trial.check(
    "la bande n'a plus de barre de mise en forme ni de bouton de plan ou de machine à écrire",
    find(".window-bar .format-bar") === null &&
      find(".window-bar button[aria-label='Plan']") === null &&
      find(".window-bar button[aria-label='Machine à écrire']") === null,
  );
}

/** Une seule ligne : la recherche puis l'affichage, aux mêmes milieux, sans chevauchement, rien qui déborde, tout pointable. */
function checkOneRow(trial: Trial, when: string): void {
  const search = find<HTMLElement>(".search-field");
  const display = find<HTMLElement>(".display-tools");
  const row = strip();
  if (search === null || display === null || row === null)
    return trial.check(`${when} : la bande est présente`, false);
  const [s, d] = [rectOf(search), rectOf(display)];
  trial.measure(
    `bande ${when}`,
    [s, d].map((r) => [r.x, r.y, r.width, r.height].map(Math.round)),
  );
  trial.check(
    `${when} : la recherche et l'affichage sont sur une seule ligne, dans cet ordre, sans se chevaucher`,
    Math.abs(middle(s) - middle(d)) < SAME_ROW && s.x + s.width <= d.x,
    JSON.stringify([s, d].map((r) => Math.round(middle(r)))),
  );
  trial.check(
    `${when} : la recherche garde son minimum, rien ne déborde`,
    s.width >= SEARCH_MINIMUM - 0.5 && row.scrollWidth <= row.clientWidth,
    String(Math.round(s.width)),
  );
  const reserve = find<HTMLElement>(".window-left");
  const under = findAll<HTMLElement>(".editor-tools button, .editor-tools input").filter(
    (element) =>
      reserve !== null && rectOf(element).x < rectOf(reserve).x + rectOf(reserve).width - 0.5,
  );
  trial.check(`${when} : rien ne passe sous la réserve gauche`, under.length === 0);
  const blind = [...findAll<HTMLElement>(".display-tools button"), search].filter(
    (element) => !pointable(element),
  );
  trial.check(`${when} : chaque contrôle reçoit le pointeur`, blind.length === 0);
}

/** La bande resserrée à `width` points utiles, le temps de la mesure. */
function squeezed<T>(width: number, measure: () => T): T {
  const row = strip();
  if (row === null) return measure();
  const before = row.style.width;
  row.style.width = `${width + padding()}px`;
  try {
    return measure();
  } finally {
    row.style.width = before;
  }
}

/** Ouvre la colonne Claude Code, mesure la bande dans la vraie fenêtre, la ferme. */
async function checkWithClaudeColumn(trial: Trial): Promise<void> {
  const claude = named("Claude");
  const column = find<HTMLElement>(".claude-column:not(.codex-column)");
  if (claude === null || column === null)
    return trial.check("la colonne Claude Code existe", false);
  const open = !column.hidden;
  if (!open) claude.click();
  try {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    trial.check("la colonne Claude Code est ouverte", !column.hidden);
    checkOneRow(trial, "colonne Claude Code ouverte");
    squeezed(SQUEEZED_WIDTH, () =>
      checkOneRow(trial, "colonne Claude Code ouverte, bande étroite"),
    );
  } finally {
    if (!open) named("Claude")?.click();
  }
}

/** Le temps laissé au vrai Codex pour dire s'il est là et connecté (lancement de `codex app-server`). */
const CODEX_CHECK_MS = 15_000;

/** Ce que la colonne Codex dit sous son nom : rien quand Codex est prêt. */
const codexSays = (column: HTMLElement) => {
  const said = column.querySelector<HTMLElement>(".claude-unavailable");
  return said === null || said.hidden ? null : (said.textContent ?? "");
};

/** Attend que le vrai Codex ait dit s'il est là ; vrai s'il l'a dit à temps. */
async function codexChecked(column: HTMLElement): Promise<boolean> {
  const checking = () => codexSays(column) === CODEX_TEXTS.checking();
  const started = Date.now();
  while (checking() && Date.now() - started < CODEX_CHECK_MS)
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  return !checking();
}

/** La colonne Claude Code est ouverte aussi, et la colonne Codex finit dans la fenêtre. */
const besideClaude = (codex: HTMLElement) =>
  find<HTMLElement>(".claude-column:not(.codex-column)")?.hidden === false &&
  codex.getBoundingClientRect().right <= window.innerWidth;

/**
 * Ouvre la colonne Codex, la colonne Claude Code ouverte (fiche 0176) : les deux restent côte à côte
 * (fiche 0196), la bande reste sur une ligne, et le vrai Codex finit de dire s'il est là (la zone du message
 * s'active, ou la colonne dit pourquoi).
 */
async function checkWithCodexColumn(trial: Trial): Promise<void> {
  const [claude, codex] = [named("Claude"), named("Codex")];
  const column = find<HTMLElement>(".codex-column");
  if (claude === null || codex === null || column === null)
    return trial.check("la colonne Codex et son bouton existent", false);
  claude.click();
  codex.click();
  try {
    const checked = await codexChecked(column);
    const filled = column.querySelector(".claude-input") !== null;
    trial.check("la colonne Codex est ouverte et remplie", !column.hidden && filled);
    trial.check("le vrai Codex a dit s'il est là", checked, codexSays(column) ?? "");
    trial.measure("Codex", codexSays(column) ?? "prêt");
    trial.check(
      "les colonnes Claude Code et Codex sont côte à côte, dans la fenêtre",
      besideClaude(column),
    );
    checkOneRow(trial, "colonne Codex ouverte");
  } finally {
    named("Codex")?.click();
    named("Claude")?.click();
  }
}

export function displayToolsScenarios(): Scenario[] {
  return [
    {
      name: "Bande du haut : la recherche et les quatre boutons d'affichage",
      async run(trial) {
        checkNames(trial);
        // Panneaux cachés, le temps de la mesure : la bande a alors toute la largeur de la fenêtre.
        const panels = sidePanels();
        const wereShown = panels?.getAttribute("aria-pressed") === "true";
        if (wereShown) panels?.click();
        try {
          await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
          checkOneRow(trial, "fenêtre réelle");
          squeezed(SQUEEZED_WIDTH, () => checkOneRow(trial, "bande resserrée"));
        } finally {
          if (wereShown) sidePanels()?.click();
        }
      },
    },
    {
      name: "Bande du haut : colonne Claude Code ouverte",
      run: checkWithClaudeColumn,
    },
    {
      name: "Colonne Codex : à côté de la colonne Claude Code, le vrai Codex vérifié",
      run: checkWithCodexColumn,
    },
  ];
}
