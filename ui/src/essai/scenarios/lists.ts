// Essai de l'application réelle (fiche 0054) : le retrait suspendu des listes dans la vraie fenêtre (fiche 0003). Une
// puce, « 1. », « 10. », une case à cocher, un sous-élément, une liste dans une citation et les sous-puces d'une entrée
// de cahier qui passent à la ligne : chaque rangée suivante commence à l'aplomb du premier caractère du texte. Le texte
// de la note ne change pas, dans l'éditeur comme sur le disque.
import { EditorView } from "@codemirror/view";
import type { Scenario, Trial } from "../runner";
import { pause, until } from "../wait";
import { type Env, activeView, noteWith, notesFolder, readText } from "./env";

const WAIT = 20_000;
/** Le temps de deux images : l'éditeur mesure ses marques. */
const MEASURED_MS = 300;
/** L'écart toléré : WebKit arrondit d'un pixel un caractère au milieu d'une rangée ; un défaut en vaut dix ou plus. */
const TOLERANCE = 1.5;
const ROW_GAP = 12;

const LONG =
  "un texte d'élément assez long pour passer à la ligne plusieurs fois dans la largeur de la note, " +
  "puis encore un peu de texte pour être sûr de déborder sur une troisième ligne affichée à l'écran";

const NOTE = [
  "# Listes longues",
  "",
  `- puce ${LONG}`,
  `1. premier ${LONG}`,
  ...Array.from({ length: 8 }, (_, i) => `${i + 2}. court ${i + 2}`),
  `10. dixième ${LONG}`,
  `- [ ] case ${LONG}`,
  `- [x] cochée ${LONG}`,
  "- parent court",
  `  - sous-élément ${LONG}`,
  `> - citée ${LONG}`,
  "",
].join("\n");

const NOTEBOOK = [
  "---\ntype: cahier-de-recherche\n---\n# Cahier des listes\n\n## 2026\n\n### Novembre\n\n#### Vendredi 20\n",
  `- 10:12 - Premier essai ${LONG}`,
  `  - entrée-sous-puce ${LONG}`,
  `  - [ ] entrée-case ${LONG}`,
  "",
].join("\n");

const MARK = /^(?:> )?( *)(?:[-*+]|\d+[.)])[ ]+(?:\[[ xX]\][ ]+)?/;
const LABELS = [
  "puce",
  "premier",
  "dixième",
  "case",
  "cochée",
  "sous-élément",
  "citée",
  "entrée-sous-puce",
  "entrée-case",
];

/** Un nœud de texte de l'utilisateur : ni puce ni heure dessinées, ni blanc seul. */
const typed = (node: Node) =>
  !node.parentElement?.closest(".entry-time, .cm-lp-bullet, .cm-widgetBuffer") &&
  (node.textContent ?? "").trim() !== "";

/** Les rectangles du texte de la ligne, de haut en bas puis de gauche à droite. */
function textRects(line: HTMLElement): DOMRect[] {
  const rects: DOMRect[] = [];
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!typed(node)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    rects.push(...[...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0));
  }
  return rects.sort((a, b) => a.top - b.top || a.left - b.left);
}

/** Le bord gauche du texte de chaque rangée affichée de la ligne. */
function rowLefts(line: HTMLElement): number[] {
  const rows: { top: number; left: number }[] = [];
  for (const r of textRects(line)) {
    const row = rows[rows.length - 1];
    if (row && r.top - row.top < ROW_GAP) row.left = Math.min(row.left, r.left);
    else rows.push({ top: r.top, left: r.left });
  }
  return rows.map((row) => row.left);
}

/** Le bord gauche du premier caractère du texte de la ligne `n` du document, après sa marque. */
function textLeft(view: EditorView, n: number): number | null {
  const line = view.state.doc.line(n);
  const mark = MARK.exec(line.text);
  if (!mark) return null;
  const at = view.coordsAtPos(line.from + mark[0].length, 1);
  return at === null ? null : at.left;
}

/** La ligne `n` amenée au milieu de l'écran (l'éditeur ne dessine que ce qui y est), puis son élément. */
async function lineShown(view: EditorView, n: number): Promise<HTMLElement | null> {
  view.dispatch({
    effects: EditorView.scrollIntoView(view.state.doc.line(n).from, { y: "center" }),
  });
  await pause(MEASURED_MS);
  const { node } = view.domAtPos(view.state.doc.line(n).from);
  return (
    (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(".cm-line") ?? null
  );
}

async function checkHanging(trial: Trial, view: EditorView, where: string): Promise<void> {
  for (let n = 1; n <= view.state.doc.lines; n += 1) {
    const text = view.state.doc.line(n).text;
    const mark = MARK.exec(text);
    const label = mark && LABELS.find((l) => text.slice(mark[0].length).startsWith(`${l} `));
    if (!label) continue;
    const line = await lineShown(view, n);
    const target = textLeft(view, n);
    const lefts = line ? rowLefts(line) : [];
    const gaps = lefts.slice(1).map((left) => Math.round((left - (target ?? 0)) * 10) / 10);
    trial.check(
      `${where}, « ${label} » : passe à la ligne, la suite à l'aplomb du texte`,
      target !== null && lefts.length >= 2 && gaps.every((gap) => Math.abs(gap) < TOLERANCE),
      `${lefts.length} rangées, écarts ${JSON.stringify(gaps)}`,
    );
  }
}

async function shown(env: Env, path: string, title: string): Promise<EditorView> {
  env.open(path);
  const view = await until(
    `« ${title} » dans l'éditeur`,
    () => (activeView()?.state.doc.toString().includes(title) === true ? activeView() : null),
    WAIT,
  );
  view.scrollDOM.scrollTop = 0;
  await pause(MEASURED_MS);
  return view;
}

async function hanging(env: Env, trial: Trial): Promise<void> {
  const note = await noteWith(env, "", NOTE);
  const notebook = (await env.bridge.createResearchNotebook("", "Cahier des listes")).path;
  const read = await env.bridge.readNote(notebook);
  await env.bridge.saveNote(notebook, NOTEBOOK, read.fingerprint);
  for (const [path, title, text] of [
    [note, "Listes longues", NOTE],
    [notebook, "Cahier des listes", NOTEBOOK],
  ] as const) {
    const view = await shown(env, path, title);
    trial.measure(
      `largeur du texte (${title})`,
      Math.round(view.contentDOM.getBoundingClientRect().width),
    );
    await checkHanging(trial, view, title);
    trial.check(
      `${title} : le texte de l'éditeur n'a pas changé`,
      view.state.doc.toString() === text,
    );
    await pause(MEASURED_MS);
    const disk = await readText(`${notesFolder(env)}/${path}`);
    trial.check(
      `${title} : le fichier n'a pas changé`,
      disk === text,
      disk === null ? "absent" : `${disk.length} caractères`,
    );
  }
}

export const listsScenarios = (env: Env): Scenario[] => [
  {
    name: "Listes : retrait suspendu des éléments longs dans la vraie fenêtre",
    run: (t) => hanging(env, t),
  },
];
