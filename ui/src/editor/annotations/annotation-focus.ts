// Le passage de la carte d'annotation qui a le focus (`doc/changes/annotations/ui-plan.md`, § 2.4) : il est mis en
// évidence dans le texte, sans que le texte défile ni que le curseur bouge, tant que sa carte garde le focus. On ne
// retient que l'identifiant : la place du passage est toujours celle que suit le champ des annotations.
import { type EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import { annotationField, annotationsIn } from "./annotation-field";

/** Met en évidence le passage de l'annotation `id`, ou plus aucun (`null`). */
const setFocused = StateEffect.define<string | null>();

const focusedField = StateField.define<string | null>({
  create: () => null,
  update(id, transaction) {
    const set = transaction.effects.filter((effect) => effect.is(setFocused)).at(-1);
    return set === undefined ? id : set.value;
  },
});

const FOCUSED = Decoration.mark({ class: "cm-annotation-focused" });

function decorations(state: EditorState) {
  const id = state.field(focusedField);
  const found = annotationsIn(state).find((annotation) => annotation.id === id);
  if (found === undefined) return Decoration.none;
  const { from, to } = found.passage.text;
  return Decoration.set([FOCUSED.range(from, to)]);
}

/** Le passage en évidence et son décor. */
export const focusExtension = [
  focusedField,
  EditorView.decorations.compute([focusedField, annotationField], decorations),
];

/** Met en évidence le passage de l'annotation `id` dans la vue, ou plus aucun. */
export function highlightIn(view: EditorView, id: string | null): void {
  view.dispatch({ effects: setFocused.of(id) });
}
