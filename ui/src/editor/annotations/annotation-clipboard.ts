// Le presse-papiers d'une note annotée (`doc/specs/annotations.md`, « Copier », « Couper le passage ») : ce que l'éditeur
// copie, coupe ou glisse est du texte simple, sans `==`, sans renvoi ni définition. Les marques retirées sont celles de la
// lecture de Rust (`withoutMarks`) : aucune règle de lecture ici. Ce qu'on colle reste du texte simple (CodeMirror ne lit
// que le texte brut) ; une syntaxe d'annotation collée est lue comme un fichier écrit à la main.
import type { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { withoutMarks } from "../../state/annotation-marks";
import { annotationsIn } from "./annotation-field";

/**
 * Le morceau de la note dont vient le texte : la sélection (copie, coupe, glisser) ou, sans sélection, la ligne du
 * curseur (CodeMirror copie alors la ligne entière). L'éditeur n'a qu'une sélection.
 */
function copiedPiece(state: EditorState): { readonly from: number; readonly to: number } {
  const { main } = state.selection;
  return main.empty ? state.doc.lineAt(main.head) : main;
}

/** Le texte copié, coupé ou glissé, sans les marques des annotations lues. */
export const clipboardWithoutMarks = EditorView.clipboardOutputFilter.of((text, state) => {
  const annotations = annotationsIn(state);
  const { from, to } = copiedPiece(state);
  // Un texte qui ne vient pas de ce morceau (un élément glissé de l'aperçu, par exemple) est laissé tel quel.
  if (annotations.length === 0 || state.sliceDoc(from, to) !== text) return text;
  return withoutMarks(text, annotations, from);
});
