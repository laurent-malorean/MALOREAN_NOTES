// Ce que l'éditeur sait de l'élément coupé de l'Inbox (spécification `doc/specs/inbox.md` § 8.2, fiche 0187) : savoir si
// un ⌘V le colle, le coller, et surligner un court instant ce qui vient d'arriver dans la note.
import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";

/** L'élément coupé de l'Inbox, vu d'un éditeur. */
export interface InboxPaste {
  /** Le texte collé est-il le témoin de l'élément coupé ? Un autre texte lui retire sa marque. */
  claims(text: string): boolean;
  /** Colle l'élément coupé dans la note montrée ; rend le Markdown à insérer, `null` s'il est refusé. */
  paste(): Promise<string | null>;
}

/** L'élément coupé de l'Inbox, vu d'une colonne : le collage vise la note qu'elle nomme. */
export interface InboxPasteTarget {
  /** Le texte collé est-il le témoin de l'élément coupé ? Un autre texte lui retire sa marque. */
  claims(text: string): boolean;
  /** Colle l'élément coupé dans la note `into` ; rend le Markdown à insérer, `null` s'il est refusé. */
  paste(into: string): Promise<string | null>;
}

/** Le collage de l'élément coupé dans la note que `shown` rend, ce qui est tapé enregistré d'abord (fiche 0187). */
export function paneInboxPaste(
  inbox: InboxPasteTarget | undefined,
  shown: () => Promise<string | null>,
) {
  if (inbox === undefined) return {};
  const paste = async () => {
    const into = await shown();
    return into === null ? null : inbox.paste(into);
  };
  return { inbox: { claims: (text: string) => inbox.claims(text), paste } satisfies InboxPaste };
}

/** Ce qui vient d'être collé depuis l'Inbox, à surligner ; `null` retire le surlignage. */
export const showPasted = StateEffect.define<{ from: number; to: number } | null>();

const PASTED = Decoration.mark({ class: "cm-inbox-pasted" });

/** Le surlignage de ce qui vient d'être collé : il suit la frappe, et tombe à la fin de son animation. */
export const pastedFlash = [
  StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(marks, transaction) {
      let next = marks.map(transaction.changes);
      for (const effect of transaction.effects) {
        if (!effect.is(showPasted)) continue;
        const span = effect.value;
        next =
          span === null || span.from >= span.to
            ? Decoration.none
            : Decoration.set([PASTED.range(span.from, span.to)]);
      }
      return next;
    },
    provide: (field) => EditorView.decorations.from(field),
  }),
  EditorView.domEventHandlers({
    animationend(event, view) {
      if (!(event.target instanceof Element) || !event.target.classList.contains("cm-inbox-pasted"))
        return false;
      view.dispatch({ effects: showPasted.of(null) });
      return false;
    },
  }),
];
