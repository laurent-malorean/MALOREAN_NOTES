// Aller au passage d'une annotation (`doc/specs/annotations.md`, § 2.9, « Clic sur une carte d'annotation ») : le texte
// défile jusqu'à lui, son début en haut de la vue s'il est plus haut qu'elle, centré sinon, sans déplacer le curseur ; son
// fond est mis en évidence puis s'estompe (animation du thème, `--annotation-flash-duration`) et l'éditeur retire la
// marque à la fin de l'animation, sur le modèle de l'entrée de cahier montrée (`research-notebook.ts`).
import { EditorSelection, type EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";
import type { TextSpanItem } from "../../bridge/annotations";
import { annotationsIn } from "./annotation-field";

/** Le passage à mettre en évidence, ou plus aucun. */
const flashPassage = StateEffect.define<TextSpanItem | null>();

const FLASH = Decoration.mark({ class: "cm-annotation-flash" });

const passageFlash = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(flash, transaction) {
    const effect = transaction.effects.filter((e) => e.is(flashPassage)).at(-1);
    if (effect === undefined) return flash.map(transaction.changes);
    const span = effect.value;
    return span === null ? Decoration.none : Decoration.set([FLASH.range(span.from, span.to)]);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** La mise en évidence et sa fin, à la fin de son animation. */
export const revealExtension = [
  passageFlash,
  EditorView.domEventHandlers({
    animationend: (event, view) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.classList.contains("cm-annotation-flash")
      )
        return false;
      view.dispatch({ effects: flashPassage.of(null) });
      return false;
    },
  }),
];

/** Fait défiler jusqu'au passage de l'annotation `id` et le met en évidence ; faux, sans rien changer, s'il n'y est pas. */
export function revealIn(view: EditorView, id: string): boolean {
  const found = annotationsIn(view.state).find((annotation) => annotation.id === id);
  if (found === undefined) return false;
  const { from, to } = found.passage.text;
  const height = view.lineBlockAt(to).bottom - view.lineBlockAt(from).top;
  const scroll =
    height > view.scrollDOM.clientHeight
      ? EditorView.scrollIntoView(from, { y: "start" })
      : EditorView.scrollIntoView(EditorSelection.range(from, to), { y: "center" });
  view.dispatch({ effects: [scroll, flashPassage.of({ from, to })] });
  return true;
}

/** L'annotation dont le passage contient la sélection principale (bords compris), s'il y en a une. */
export function annotationAt(state: EditorState): string | null {
  const { from, to } = state.selection.main;
  const found = annotationsIn(state).find(
    ({ passage: { text } }) => text.from <= from && to <= text.to,
  );
  return found?.id ?? null;
}
