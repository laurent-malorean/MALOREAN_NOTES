// Les annotations que l'éditeur connaît : la dernière lecture de Rust, gardée et suivie à chaque frappe. Rien n'est lu tant
// que Rust n'a pas répondu pour cette note (« rien de lu ») ; un texte qui change ne l'efface pas : les zones suivent la
// frappe (les marques restent masquées pendant qu'on tape, sans éclair de syntaxe) jusqu'à la lecture suivante. Seul un
// autre état (`editor.show`) repart de « rien de lu ».
import { type ChangeDesc, EditorState, StateEffect, StateField } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import type { AnnotationItem, AnnotationsItem, TextSpanItem } from "../../bridge/annotations";
import {
  type AnnotationDecorations,
  annotationDecorations,
  NO_DECORATIONS,
} from "./annotation-decorations";

/** La lecture que Rust vient de rendre pour le texte montré. */
export const setAnnotations = StateEffect.define<AnnotationsItem>();

interface Annotated {
  /** La dernière lecture, ses zones suivies jusqu'au texte d'à présent ; rien tant que Rust n'a pas répondu. */
  readonly read: AnnotationsItem | null;
  readonly decorations: AnnotationDecorations;
}

const NOT_READ: Annotated = { read: null, decorations: NO_DECORATIONS };

/**
 * Une zone suivie : un texte tapé juste avant son début ou juste après sa fin n'y entre pas. Elle ne s'inverse jamais
 * (une zone entièrement remplacée devient vide).
 */
function followed(span: TextSpanItem, changes: ChangeDesc): TextSpanItem {
  const from = changes.mapPos(span.from, 1);
  return { from, to: Math.max(from, changes.mapPos(span.to, -1)) };
}

/**
 * Le passage est-il vidé par ces changements : chacune de ses lettres est-elle effacée ? Un texte tapé à la place (le
 * passage sélectionné puis remplacé) n'y entre pas : il reste, hors du passage.
 */
export function emptied({ passage: { text } }: AnnotationItem, changes: ChangeDesc): boolean {
  let deleted = text.from;
  changes.iterChangedRanges((fromA, toA) => {
    if (fromA <= deleted && toA > deleted) deleted = toA;
  });
  return deleted >= text.to;
}

/** Une annotation dont chaque zone suit les changements ; son passage peut devenir vide. */
export function followedAnnotation(
  annotation: AnnotationItem,
  changes: ChangeDesc,
): AnnotationItem {
  const { passage } = annotation;
  return {
    ...annotation,
    passage: {
      opening: followed(passage.opening, changes),
      text: followed(passage.text, changes),
      closing: followed(passage.closing, changes),
      block: followed(passage.block, changes),
    },
    definition: followed(annotation.definition, changes),
    definitionZone: followed(annotation.definitionZone, changes),
    separation: annotation.separation && followed(annotation.separation, changes),
  };
}

function annotated(state: EditorState, read: AnnotationsItem): Annotated {
  return { read, decorations: annotationDecorations(state.doc, read.annotations) };
}

export const annotationField = StateField.define<Annotated>({
  create: () => NOT_READ,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setAnnotations)) return annotated(transaction.state, effect.value);
    }
    if (value.read === null || !transaction.docChanged) return value;
    const { changes } = transaction;
    // Une annotation dont le passage est vidé n'est plus lue : la frappe qui l'a vidé la retire aussi du texte.
    const annotations = value.read.annotations
      .filter((a) => !emptied(a, changes))
      .map((a) => followedAnnotation(a, changes));
    return annotated(transaction.state, { ...value.read, annotations });
  },
  provide: (field) => [
    EditorView.decorations.from(field, (value) => value.decorations.all),
    // Le curseur saute les marques masquées.
    EditorView.atomicRanges.of((view) => view.state.field(field).decorations.hidden),
  ],
});

/** La dernière lecture des annotations du texte montré, ses zones suivies ; rien tant que Rust n'a pas répondu. */
export function readAnnotationsIn(state: EditorState): AnnotationsItem | null {
  return state.field(annotationField, false)?.read ?? null;
}

/** Les annotations du texte montré (aucune tant que Rust n'a pas répondu, ou si la note ne s'annote pas). */
export function annotationsIn(state: EditorState): readonly AnnotationItem[] {
  return readAnnotationsIn(state)?.annotations ?? [];
}
