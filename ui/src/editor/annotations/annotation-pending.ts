// L'annotation en attente (`doc/specs/annotations.md`, § 2.1 et § 2.10) : le passage choisi par « Annoter », surligné
// provisoirement tant que le texte de son annotation n'est pas écrit. Rien n'est écrit dans la note : c'est un décor.
// Il suit la frappe (taper à l'intérieur l'étend, taper juste avant ou juste après ne l'étend pas) et prend fin quand sa
// plage s'effondre, à l'abandon, ou quand un autre état est montré (`editor.show`).
import { type EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";

export interface PendingAnnotation {
  readonly from: number;
  readonly to: number;
  /** Le texte de l'annotation, lu dans sa carte au moment de valider. */
  readonly remark: () => string;
  /** Le même objet tant que dure cette annotation en attente, frappe comprise : une réponse de Rust s'y rapporte. */
  readonly token: object;
}

/** Commence une annotation en attente, ou y met fin (`null`). */
export const setPending = StateEffect.define<PendingAnnotation | null>();

const PENDING = Decoration.mark({ class: "cm-annotation-pending" });

export const pendingField = StateField.define<PendingAnnotation | null>({
  create: () => null,
  update(pending, transaction) {
    const set = transaction.effects.filter((effect) => effect.is(setPending)).at(-1);
    if (set) return set.value;
    if (pending === null || !transaction.docChanged) return pending;
    const from = transaction.changes.mapPos(pending.from, 1);
    const to = transaction.changes.mapPos(pending.to, -1);
    return to > from ? { ...pending, from, to } : null;
  },
  provide: (field) =>
    EditorView.decorations.from(field, (pending) =>
      pending ? Decoration.set([PENDING.range(pending.from, pending.to)]) : Decoration.none,
    ),
});

/** L'annotation en attente du texte montré, s'il y en a une. */
export function pendingIn(state: EditorState): PendingAnnotation | null {
  return state.field(pendingField, false) ?? null;
}
