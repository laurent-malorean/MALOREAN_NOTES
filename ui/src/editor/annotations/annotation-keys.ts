// Retour arrière et Suppr. contre une marque masquée (`doc/specs/annotations.md`, « Frappe autour et dans un passage ») :
// ils agissent sur le texte visible, jamais sur une marque. Le curseur posé contre une zone masquée efface la lettre
// visible de l'autre côté de la zone : juste après le renvoi, Retour arrière efface la dernière lettre du passage ; juste
// avant l'ouverture, Suppr. efface sa première lettre. Sans cela, l'éditeur effacerait la zone entière (plage atomique).
import { EditorSelection, type EditorState, findClusterBreak } from "@codemirror/state";
import { type Command, keymap } from "@codemirror/view";
import { hiddenSpans } from "./annotation-decorations";
import { annotationsIn } from "./annotation-field";

/** La lettre visible avant (ou après) `position`, une lettre faite de plusieurs unités comprise ; une fin de ligne compte. */
function letterBeside(state: EditorState, position: number, forward: boolean) {
  const line = state.doc.lineAt(position);
  const edge = forward ? line.to : line.from;
  if (position === edge) return forward ? position + 1 : position - 1;
  return line.from + findClusterBreak(line.text, position - line.from, forward);
}

/** Efface la lettre visible de l'autre côté de la zone masquée que touche le curseur ; laisse la touche sinon. */
function deleteBeyondMarks(forward: boolean): Command {
  return (view) => {
    const { state } = view;
    const { main, ranges } = state.selection;
    if (ranges.length !== 1 || !main.empty) return false;
    const { head } = main;
    const zone = hiddenSpans(state.doc, annotationsIn(state)).find(({ from, to }) =>
      forward ? from <= head && head < to : from < head && head <= to,
    );
    if (zone === undefined) return false;
    const start = forward ? zone.to : zone.from;
    // Rien de visible au-delà de la zone : au début ou à la fin de la note, la touche ne fait rien.
    if (start === (forward ? state.doc.length : 0)) return true;
    const end = letterBeside(state, start, forward);
    const from = Math.min(start, end);
    view.dispatch({
      changes: { from, to: Math.max(start, end) },
      selection: EditorSelection.cursor(forward ? head : from),
      userEvent: forward ? "delete.forward" : "delete.backward",
      scrollIntoView: true,
    });
    return true;
  };
}

/** Retour arrière et Suppr., avant ceux de l'éditeur. */
export const annotationKeys = keymap.of([
  { key: "Backspace", run: deleteBeyondMarks(false) },
  { key: "Delete", run: deleteBeyondMarks(true) },
]);
