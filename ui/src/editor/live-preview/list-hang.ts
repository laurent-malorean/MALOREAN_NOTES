// Retrait suspendu des éléments de liste : quand le texte d'un élément passe à la ligne, la suite commence à
// l'aplomb du premier caractère du texte (après la marque), à tout niveau d'imbrication, et non sous la marque.
// Pur affichage : le document n'est jamais modifié, la ligne reçoit seulement `--list-hang` (en em), que la feuille de
// style ajoute à son retrait gauche en le retranchant de son retrait de première ligne.
// La largeur de la marque (« - », « 10. », case à cocher, puce dessinée) et celle des espaces d'imbrication dépendent
// de la police : on les mesure sur la page plutôt que de les estimer.
import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";

/** Le nom de la variable de style qui porte le retrait suspendu d'une ligne, en em. */
export const LIST_HANG = "--list-hang";
/** La première ligne d'une entrée de cahier a déjà son retrait suspendu (l'heure sort du retrait du texte). */
const ENTRY_FIRST_LINE = "entry-bar-first";
/** Au-delà de quatre espaces après la marque, le texte est un bloc de code : il commence une espace après la marque. */
const MAX_GAP = 4;
const TASK_MARKER = "TaskMarker";
/**
 * L'arrondi du retrait en em, toujours vers le haut : WebKit tronque les longueurs à 1/64 de pixel et la position d'un
 * caractère au pixel. Un retrait arrondi vers le bas (19,998 px pour 20) reculait le texte d'un pixel à la mesure
 * suivante, qui changeait à son tour le retrait : il basculait sans fin.
 */
const EM_DECIMALS = 100_000;
/** En dessous de ce retrait (en pixels), la marque n'a pas de largeur mesurable : la ligne n'a pas de retrait. */
const MIN_HANG = 0.5;

/** La position après les espaces qui suivent `from`, dans la limite de la règle du Markdown. */
function afterGap(state: EditorState, from: number, lineEnd: number): number {
  const rest = state.sliceDoc(from, lineEnd);
  const gap = /^[ \t]*/.exec(rest)?.[0].length ?? 0;
  return from + (gap > MAX_GAP ? 1 : gap);
}

/** La position du premier caractère du texte de l'élément de liste qui commence sur la ligne, s'il y en a un. */
export function listTextStart(state: EditorState, lineFrom: number, lineTo: number): number | null {
  let mark: SyntaxNode | null = null;
  syntaxTree(state).iterate({
    from: lineFrom,
    to: lineTo,
    enter: (node) => {
      if (node.name === "ListMark" && node.from >= lineFrom && node.to <= lineTo) mark = node.node;
    },
  });
  if (mark === null) return null;
  const found: SyntaxNode = mark;
  const start = afterGap(state, found.to, lineTo);
  const task = found.parent?.getChild("Task")?.getChild(TASK_MARKER);
  if (task && task.from === start && task.to <= lineTo) return afterGap(state, task.to, lineTo);
  return start;
}

interface Hang {
  readonly line: HTMLElement;
  /** Le retrait suspendu en em, ou rien si la ligne n'en a pas. */
  readonly em: number | null;
}

/**
 * Le bord gauche du premier caractère du texte, sur la rangée où commence l'élément. Si ce caractère est passé à la
 * rangée suivante (un mot plus long que la ligne), c'est le bord droit de la marque et de ses espaces qui le donne.
 */
function textLeft(view: EditorView, start: number, lineFrom: number): number | null {
  const after = view.coordsAtPos(start, 1);
  if (start === lineFrom) return after?.left ?? null;
  const before = view.coordsAtPos(start, -1);
  if (!before) return null;
  const sameRow =
    after !== null && Math.abs(after.top - before.top) < (before.bottom - before.top) / 2;
  return sameRow ? after.left : before.left;
}

function readHang(view: EditorView, line: HTMLElement): Hang {
  const none = { line, em: null };
  if (line.classList.contains(ENTRY_FIRST_LINE)) return none;
  const info = view.state.doc.lineAt(view.posAtDOM(line));
  const start = listTextStart(view.state, info.from, info.to);
  if (start === null) return none;
  const left = textLeft(view, start, info.from);
  if (left === null) return none;
  const style = getComputedStyle(line);
  const first =
    line.getBoundingClientRect().left +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.paddingLeft) +
    parseFloat(style.textIndent);
  const hang = left - first;
  if (hang < MIN_HANG) return none;
  return { line, em: Math.ceil((hang / parseFloat(style.fontSize)) * EM_DECIMALS) / EM_DECIMALS };
}

function measure(view: EditorView): Hang[] {
  const lines = view.contentDOM.querySelectorAll<HTMLElement>(":scope > .cm-line");
  return [...lines].map((line) => readHang(view, line));
}

function apply(hangs: readonly Hang[]) {
  for (const { line, em } of hangs) {
    if (em === null) line.style.removeProperty(LIST_HANG);
    else line.style.setProperty(LIST_HANG, String(em));
  }
}

/** Mesure, après chaque mise à jour, le retrait suspendu des lignes affichées, et le pose. */
export const listHang = ViewPlugin.fromClass(
  class {
    constructor(readonly view: EditorView) {
      this.schedule();
    }
    update() {
      this.schedule();
    }
    schedule() {
      this.view.requestMeasure({ key: this, read: measure, write: apply });
    }
  },
);
