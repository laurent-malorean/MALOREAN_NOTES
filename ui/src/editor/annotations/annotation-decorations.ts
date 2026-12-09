// L'aspect des annotations dans le texte : le passage annoté est surligné, ses marques (`==` d'ouverture, `==` de fermeture
// et renvoi, définition en fin de note) sont masquées, même quand le curseur est dessus (le curseur n'est ainsi jamais dans
// une marque). Rien ne change dans le texte : seul l'affichage est décoré. Les zones viennent de Rust (`read_annotations`).
import { type Range, type Text } from "@codemirror/state";
import { Decoration, type DecorationSet } from "@codemirror/view";
import type { AnnotationItem, TextSpanItem } from "../../bridge/annotations";
import "./annotation-passage.css";

const HIDDEN = Decoration.replace({});
const PASSAGE = Decoration.mark({ class: "cm-annotation-passage" });

/** Les zones non vides, triées, dont celles qui se touchent ou se recouvrent sont réunies en une. */
function merged(spans: readonly TextSpanItem[]): TextSpanItem[] {
  const result: TextSpanItem[] = [];
  for (const span of [...spans].sort((a, b) => a.from - b.from)) {
    const last = result[result.length - 1];
    if (last !== undefined && span.from <= last.to)
      result[result.length - 1] = { from: last.from, to: Math.max(last.to, span.to) };
    else result.push(span);
  }
  return result;
}

/**
 * La définition masquée : sa ligne (lignes de suite comprises) avec la fin de ligne qui la précède et celle qui la suit.
 * Les lignes qu'elle sépare se réunissent à l'écran en une seule : la ligne vide qui sépare la définition du texte devient
 * la dernière ligne de la note, où l'on écrit comme dans une note sans annotation. Une définition au tout début du texte
 * n'a pas de fin de ligne avant elle.
 */
export function definitionHidden(doc: Text, { from, to }: TextSpanItem): TextSpanItem {
  const after = doc.sliceString(to, to + 1) === "\n" ? 1 : 0;
  return { from: Math.max(from - 1, 0), to: to + after };
}

/** Les zones masquées de ces annotations, dans l'ordre du texte, sans zone vide ni zones qui se touchent. */
export function hiddenSpans(doc: Text, annotations: readonly AnnotationItem[]): TextSpanItem[] {
  const spans = annotations.flatMap(({ passage, definition }) => [
    passage.opening,
    passage.closing,
    definitionHidden(doc, definition),
  ]);
  return merged(spans.filter(({ from, to }) => from < to));
}

/** Le texte de chaque passage annoté, non vide, dans l'ordre du texte. */
export function passageSpans(annotations: readonly AnnotationItem[]): TextSpanItem[] {
  return annotations.map(({ passage }) => passage.text).filter(({ from, to }) => from < to);
}

/** Ce que l'éditeur dessine : les marques masquées (que le curseur saute) et, avec elles, le surlignage des passages. */
export interface AnnotationDecorations {
  readonly all: DecorationSet;
  readonly hidden: DecorationSet;
}

export const NO_DECORATIONS: AnnotationDecorations = {
  all: Decoration.none,
  hidden: Decoration.none,
};

export function annotationDecorations(
  doc: Text,
  annotations: readonly AnnotationItem[],
): AnnotationDecorations {
  const hidden: Range<Decoration>[] = hiddenSpans(doc, annotations).map(({ from, to }) =>
    HIDDEN.range(from, to),
  );
  const passages = passageSpans(annotations).map(({ from, to }) => PASSAGE.range(from, to));
  return { all: Decoration.set([...hidden, ...passages], true), hidden: Decoration.set(hidden) };
}
