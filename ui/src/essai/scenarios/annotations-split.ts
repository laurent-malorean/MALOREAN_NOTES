// Essai de l'application réelle (fiche 0054) : diviser une colonne en mode machine à écrire sur une très longue note
// annotée (panneau des annotations montré). La colonne passe de « côte à côte » à « en bande » : l'éditeur doit garder
// les vraies hauteurs de ses lignes (une hauteur estimée pendant la bascule rendait la note trois fois trop haute), aller
// jusqu'au bout du texte, et garder la ligne en cours au milieu quand on écrit (`doc/developpement/code.md`, 09/12).
import { EditorView } from "@codemirror/view";
import type { Scenario, Trial } from "../runner";
import { pause, until } from "../wait";
import {
  type Env,
  activeView,
  buttonNamed,
  commandShift,
  find,
  findAll,
  menuChoice,
  noteWith,
  rightClick,
  typeText,
} from "./env";

const WAIT = 20_000;
const SETTLE_MS = 400;
const STEP_MS = 40;
const KEY_MS = 15;
const PARAGRAPHS = 300;
const EVERY = 10;
const END = "Dernier paragraphe de la note longue.";
/**
 * Le défaut corrigé le 09/12 : une hauteur estimée pendant la bascule rendait la note trois fois trop haute. Au-delà de
 * une fois et demie la hauteur mesurée ligne à ligne, il est revenu. (Une estimation plus basse que la mesure est celle
 * de CodeMirror pour des lignes jamais dessinées : elle est relevée, comparée à celle d'une colonne jamais divisée.)
 */
const TOO_HIGH = 1.5;
/** Distance tolérée, en pixels, entre la ligne en cours et le milieu de la colonne. */
const CENTRE = 15;

const id = (n: number) => `a-${n.toString(36).padStart(4, "0")}`;

function longNote(): string {
  const paragraphs = Array.from({ length: PARAGRAPHS }, (_, i) => {
    const words = `Paragraphe ${i + 1} d'une très longue note, avec assez de mots pour passer à la ligne dans une colonne étroite.`;
    return i % EVERY === 0 ? `${words} Le ==passage ${i + 1}==[^${id(i + 1)}] annoté.` : words;
  });
  const definitions = Array.from(
    { length: PARAGRAPHS / EVERY },
    (_, k) => `[^${id(k * EVERY + 1)}]: remarque ${k * EVERY + 1}`,
  );
  return [
    "# Très longue note annotée",
    "",
    ...paragraphs.flatMap((p) => [p, ""]),
    END,
    "",
    ...definitions,
    "",
  ].join("\n");
}

/** La hauteur du texte annoncée, puis celle mesurée en faisant défiler toute la note (chaque ligne dessinée une fois). */
async function heights(
  view: EditorView,
): Promise<{ shown: number; measured: number; end: boolean }> {
  const shown = view.contentHeight;
  const scroller = view.scrollDOM;
  for (let top = 0; top < scroller.scrollHeight; top += scroller.clientHeight) {
    scroller.scrollTop = top;
    await pause(STEP_MS);
  }
  scroller.scrollTop = scroller.scrollHeight;
  await pause(SETTLE_MS);
  const end =
    scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1 &&
    findAll(".cm-line", scroller).some((line) => line.textContent === END);
  return { shown, measured: view.contentHeight, end };
}

/** Un saut au paragraphe des deux tiers de la note : sa ligne est dessinée, dans la zone visible de la colonne. */
async function lineAfterJump(view: EditorView): Promise<boolean> {
  const target = `Paragraphe ${Math.round((PARAGRAPHS * 2) / 3)} d'une`;
  const at = view.state.doc.toString().indexOf(target);
  view.dispatch({ effects: EditorView.scrollIntoView(at, { y: "center" }) });
  await pause(SETTLE_MS);
  const box = view.scrollDOM.getBoundingClientRect();
  const line = findAll(".cm-line", view.scrollDOM).find((l) => l.textContent?.startsWith(target));
  const rect = line?.getBoundingClientRect();
  return rect !== undefined && rect.bottom > box.top && rect.top < box.bottom;
}

/** Distance entre la ligne du curseur et le milieu de la colonne de l'éditeur. */
function offCentre(view: EditorView): number {
  const at = view.coordsAtPos(view.state.selection.main.head);
  const box = view.scrollDOM.getBoundingClientRect();
  return at === null
    ? Number.POSITIVE_INFINITY
    : Math.abs((at.top + at.bottom) / 2 - (box.top + box.height / 2));
}

/** Chaque colonne : pas plus haute que ses lignes, une ligne atteinte d'un saut dessinée, le bout du texte atteint. */
async function checkColumns(trial: Trial): Promise<void> {
  const columns = findAll<HTMLElement>(".column");
  for (const [index, column] of columns.entries()) {
    const shownView = EditorView.findFromDOM(column.querySelector(".cm-editor") as HTMLElement);
    if (shownView === null) continue;
    const measured = await heights(shownView);
    trial.measure(`colonne ${index + 1}`, {
      ...measured,
      width: Math.round(column.getBoundingClientRect().width),
    });
    trial.check(
      `colonne ${index + 1} : la note n'est pas plus haute que ses lignes`,
      measured.shown < measured.measured * TOO_HIGH,
      `${Math.round(measured.shown)} annoncés, ${Math.round(measured.measured)} mesurés`,
    );
    const jumped = await lineAfterJump(shownView);
    trial.check(
      `colonne ${index + 1} : une ligne atteinte d'un saut est dessinée à l'écran`,
      jumped,
    );
    trial.check(`colonne ${index + 1} : on va jusqu'au bout du texte`, measured.end);
  }
}

async function splitTypewriter(env: Env, trial: Trial): Promise<void> {
  const text = longNote();
  const path = await noteWith(env, "", text);
  env.open(path);
  const view = await until(
    "la longue note",
    () => (activeView()?.state.doc.length === text.length ? activeView() : null),
    WAIT,
  );
  await until(
    "le panneau des annotations",
    () => find(".column.active .annotations-zone:not([hidden])"),
    WAIT,
  );
  trial.measure("colonne jamais divisée", await heights(view));
  commandShift(view.contentDOM, "T", "KeyT");
  const middle = view.state.doc.line(Math.round(view.state.doc.lines / 2));
  view.dispatch({ selection: { anchor: middle.to } });
  view.focus();
  const before = findAll(".column").length;
  buttonNamed("Diviser la colonne", find(".column.active") ?? document)?.click();
  await until("deux colonnes", () => (findAll(".column").length > before ? true : null), WAIT);
  await pause(SETTLE_MS);
  trial.measure("mode machine à écrire", localStorage.getItem("malorean.typewriter"));
  await checkColumns(trial);
  const active = activeView();
  if (active === null) throw new Error("plus d'éditeur actif");
  active.dispatch({
    selection: { anchor: active.state.doc.line(Math.round(active.state.doc.lines / 3)).to },
  });
  await typeText(active, " écrit après la division", KEY_MS);
  await pause(SETTLE_MS);
  const off = offCentre(active);
  trial.check(
    "en écrivant, la ligne en cours reste au milieu de la colonne",
    off < CENTRE,
    `${Math.round(off)} px`,
  );
  commandShift(active.contentDOM, "T", "KeyT");
  await closeActiveColumn(before);
}

/** « Fermer tout » dans le menu d'un onglet de la colonne active : la colonne ajoutée se ferme, l'essai suivant en a une. */
async function closeActiveColumn(count: number): Promise<void> {
  const tab = find(".column.active .tab");
  if (tab !== null) rightClick(tab);
  (
    await until("« Fermer tout » dans le menu de l'onglet", () => menuChoice("Fermer tout"), WAIT)
  ).click();
  await until("la colonne fermée", () => (findAll(".column").length === count ? true : null), WAIT);
}

export const annotationsSplitScenarios = (env: Env): Scenario[] => [
  {
    name: "Annotations : diviser une colonne en mode machine à écrire sur une très longue note",
    run: (t) => splitTypewriter(env, t),
  },
];
