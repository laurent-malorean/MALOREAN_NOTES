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
 * La définition et ce qui la sépare du texte visible : de la fin de la dernière ligne non vide qui la précède (les lignes
 * vides avant elle partent avec elle) jusqu'à sa fin, pour qu'il ne reste ni ligne vide ni ligne de définition.
 */
function definitionHidden(doc: Text, { from, to }: TextSpanItem): TextSpanItem {
  let line = doc.lineAt(from).number - 1;
  while (line >= 1 && doc.line(line).text.trim() === "") line--;
  return { from: line >= 1 ? doc.line(line).to : 0, to };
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
