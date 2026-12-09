// Essai de l'application réelle (fiche 0054) : « Annoter » un paragraphe qu'on vient de taper dans une note neuve, comme
// l'utilisateur (`doc/specs/annotations.md`, § 2.9). Une note neuve par le menu de création, un titre et un paragraphe
// tapés touche après touche, le paragraphe sélectionné, puis « Annoter » par le menu de la sélection (vrai clic droit,
// vrai clic), par Cmd+Maj+M ou par la palette ; aussitôt après la dernière touche (l'enregistrement, le renommage
// d'après le titre et la relecture des annotations sont alors en cours) ou après une pause. Le panneau doit être montré
// avec une taille, et la carte neuve ouverte, son champ focalisé. Chaque durée est mesurée, jamais estimée ; un échec
// dit ce que le panneau a montré, de 100 en 100 ms.
import { EditorView } from "@codemirror/view";
import type { Scenario, Trial } from "../runner";
import { pause, until } from "../wait";
import { centreOf, find, findAll, rectOf, shownMessages } from "./env";

const WAIT = 20_000;
/** Le temps laissé à la carte pour s'ouvrir, puis pour rester ouverte. */
const CARD_WAIT = 3_000;
const STAY = 1_500;
const SAMPLE_MS = 100;
/** Une pause après la dernière touche : l'enregistrement (600 ms) et le renommage sont finis. */
const PAUSE_MS = 2_500;
/** L'intervalle entre deux touches, comme une frappe rapide. */
const KEY_MS = 15;
const TITLE = "Fournisseurs du printemps";
const PARAGRAPH = "Le fournisseur propose un tarif dégressif pour la saison prochaine.";
const ANNOTATE = "Annoter";
const PALETTE_ENTRY = "Annoter la sélection";

type Gesture = "menu" | "Ctrl+clic" | "raccourci" | "palette";
/** Le temps d'un clic d'humain, entre l'appui et le relâchement du bouton. */
const CLICK_MS = 100;

const label = (button: Element) => button.querySelector(".context-menu-label")?.textContent ?? "";
const zone = () => find<HTMLElement>(".column.active .annotations-zone");
const pendingField = () =>
  find<HTMLTextAreaElement>(".column.active .annotation-card-pending .annotation-input");

function activeView(): EditorView | null {
  const element = find<HTMLElement>(".column.active .cm-editor") ?? find<HTMLElement>(".cm-editor");
  return element === null ? null : EditorView.findFromDOM(element);
}

/** « + Nouveau » puis « Note » : la note neuve est montrée, vide, dans la colonne active. */
async function newNote(): Promise<EditorView> {
  find<HTMLElement>("[data-new-menu]")?.click();
  const entry = await until(
    "« Note » dans le menu de création",
    () => findAll<HTMLButtonElement>(".context-menu button").find((b) => label(b) === "Note"),
    WAIT,
  );
  entry.click();
  // L'essai précédent a laissé du texte dans la colonne : la note neuve est la première vide.
  return until(
    "la note neuve dans l'éditeur",
    () => {
      const view = activeView();
      return view !== null && view.state.doc.length === 0 ? view : null;
    },
    WAIT,
  );
}

/**
 * Tape `text` touche après touche, chaque touche donnée à CodeMirror comme il donne une frappe (`input.type`) : dans la
 * fenêtre de l'essai, l'insertion de texte de WebKit (`insertText`) n'arrive pas jusqu'à l'éditeur.
 */
async function typeText(view: EditorView, text: string): Promise<void> {
  view.focus();
  for (const char of text) {
    const at = view.state.selection.main.head;
    view.dispatch({
      changes: { from: at, insert: char },
      selection: { anchor: at + char.length },
      userEvent: "input.type",
    });
    await pause(KEY_MS);
  }
}

/** Ce que le panneau montre à l'instant, en une ligne. */
function panelState(): string {
  const shown = zone();
  if (shown === null) return "pas de panneau";
  const { width, height } = rectOf(shown);
  const pending = pendingField();
  const focused = pending !== null && document.activeElement === pending;
  return `${shown.hidden ? "caché" : "montré"} ${Math.round(width)}x${Math.round(height)}, carte neuve ${pending === null ? "non" : focused ? "focalisée" : "sans focus"}`;
}

/**
 * Le menu de la sélection par un clic droit sur le paragraphe, ou par Ctrl+clic (le clic du menu contextuel du Mac : appui
 * du bouton principal, menu, relâchement, comme WebKit les envoie), puis « Annoter » par un vrai clic de souris.
 */
async function byMenu(view: EditorView, from: number, ctrl: boolean): Promise<void> {
  const at = view.coordsAtPos(from + 3);
  if (at === null) throw new Error("le paragraphe n'est pas à l'écran");
  const point = { clientX: at.left + 1, clientY: at.top + 4, bubbles: true, cancelable: true };
  const target = document.elementFromPoint(point.clientX, point.clientY) ?? view.contentDOM;
  if (ctrl) {
    const press = { ...point, button: 0, ctrlKey: true, detail: 1 };
    target.dispatchEvent(new MouseEvent("mousedown", { ...press, buttons: 1 }));
    target.dispatchEvent(new MouseEvent("contextmenu", { ...press, buttons: 1 }));
    await pause(CLICK_MS);
    target.dispatchEvent(new MouseEvent("mouseup", { ...press, buttons: 0 }));
    target.dispatchEvent(new MouseEvent("click", { ...press, buttons: 0 }));
  } else target.dispatchEvent(new MouseEvent("contextmenu", { ...point, button: 2 }));
  const entry = await until(
    "« Annoter » dans le menu de la sélection",
    () =>
      findAll<HTMLButtonElement>(".context-menu button").find(
        (b) => label(b) === ANNOTATE && !b.disabled,
      ),
    WAIT,
  );
  const centre = centreOf(rectOf(entry));
  const click = { clientX: centre.x, clientY: centre.y, bubbles: true, cancelable: true };
  entry.dispatchEvent(new PointerEvent("pointerdown", click));
  entry.dispatchEvent(new MouseEvent("mousedown", click));
  entry.dispatchEvent(new PointerEvent("pointerup", click));
  entry.dispatchEvent(new MouseEvent("mouseup", click));
  entry.dispatchEvent(new MouseEvent("click", click));
}

function press(target: EventTarget, key: string, code: string): void {
  const init = { key, code, metaKey: true, shiftKey: true, bubbles: true, cancelable: true };
  target.dispatchEvent(new KeyboardEvent("keydown", init));
}

/** La palette (Cmd+Maj+P), « Annoter la sélection » cherché puis choisi d'un clic. */
async function byPalette(view: EditorView): Promise<void> {
  press(view.contentDOM, "P", "KeyP");
  const input = await until("la palette", () => find<HTMLInputElement>(".picker-input"), WAIT);
  input.value = ANNOTATE;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  const option = await until(
    `« ${PALETTE_ENTRY} » dans la palette`,
    () =>
      findAll<HTMLElement>(".picker-option").find((o) => o.textContent?.includes(PALETTE_ENTRY)),
    WAIT,
  );
  option.click();
}

/** Relève l'état du panneau de 100 en 100 ms jusqu'à `ms` ; rend les états successifs, sans répétition. */
async function watchPanel(ms: number): Promise<string[]> {
  const seen: string[] = [];
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const now = `${Math.round(performance.now())} ${panelState()}`;
    if (seen.at(-1)?.slice(now.indexOf(" ")) !== now.slice(now.indexOf(" "))) seen.push(now);
    await pause(SAMPLE_MS);
  }
  return seen;
}

async function annotateTyped(trial: Trial, gesture: Gesture, wait: number): Promise<void> {
  const view = await newNote();
  await typeText(view, `# ${TITLE}\n\n${PARAGRAPH}`);
  if (wait > 0) await pause(wait);
  const from = view.state.doc.toString().indexOf(PARAGRAPH);
  view.dispatch({
    selection: { anchor: from, head: from + PARAGRAPH.length },
    userEvent: "select.pointer",
  });
  const start = performance.now();
  await annotateBy(view, from, gesture);
  const opened = await until("la carte neuve", () => pendingField(), CARD_WAIT).catch(() => null);
  trial.measure("carteOuverteMs", opened === null ? null : Math.round(performance.now() - start));
  const timeline = await watchPanel(STAY);
  checkPanel(trial, timeline);
  // La carte neuve est abandonnée : le scénario suivant part d'une note sans annotation en attente.
  pendingField()?.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
  );
}

/** « Annoter » par le geste dit. */
async function annotateBy(view: EditorView, from: number, gesture: Gesture): Promise<void> {
  if (gesture === "menu" || gesture === "Ctrl+clic") await byMenu(view, from, gesture !== "menu");
  else if (gesture === "raccourci") press(view.contentDOM, "M", "KeyM");
  else await byPalette(view);
}

/** Le panneau montré, avec une taille, et la carte neuve ouverte, son champ focalisé. */
function checkPanel(trial: Trial, timeline: readonly string[]): void {
  const shown = zone();
  const box = shown === null ? null : rectOf(shown);
  const field = pendingField();
  trial.measure("panneau", box);
  trial.measure("étatsDuPanneau", timeline);
  trial.measure("messages", shownMessages());
  trial.check(
    "le panneau des annotations est montré, avec une taille",
    shown !== null && !shown.hidden && box !== null && box.width > 0 && box.height > 0,
    panelState(),
  );
  trial.check(
    "la carte neuve est ouverte et reste ouverte, son champ focalisé",
    field !== null && document.activeElement === field,
    `${panelState()} ; messages : ${shownMessages() || "aucun"}`,
  );
}

const CASES: readonly { gesture: Gesture; wait: number; when: string }[] = [
  { gesture: "menu", wait: 0, when: "aussitôt après la frappe" },
  { gesture: "menu", wait: PAUSE_MS, when: "après une pause" },
  { gesture: "Ctrl+clic", wait: 0, when: "aussitôt après la frappe" },
  { gesture: "Ctrl+clic", wait: PAUSE_MS, when: "après une pause" },
  { gesture: "raccourci", wait: 0, when: "aussitôt après la frappe" },
  { gesture: "raccourci", wait: PAUSE_MS, when: "après une pause" },
  { gesture: "palette", wait: 0, when: "aussitôt après la frappe" },
  { gesture: "palette", wait: PAUSE_MS, when: "après une pause" },
];

export const annotationsTypedScenarios = (): Scenario[] =>
  CASES.map(({ gesture, wait, when }) => ({
    name: `Annotations : annoter un paragraphe tapé, ${gesture}, ${when}`,
    run: (t) => annotateTyped(t, gesture, wait),
  }));
