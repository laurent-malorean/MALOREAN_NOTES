// Les marques d'une annotation (`==`, `==[^a-xxxx]`, définition) retirées du texte : le compteur de mots, le plan,
// l'impression et la copie en texte mis en forme ne les comptent ni ne les montrent. Aucune règle de lecture ici : les
// zones viennent de Rust (`read_annotations`) ; cette fonction ne fait que couper.
import type { AnnotationItem, TextSpanItem } from "../bridge/annotations";

/** Les zones de marques de ces annotations : pour chacune, le `==` d'ouverture, le `==` de fermeture et son renvoi, la définition. */
export function markSpans(annotations: readonly AnnotationItem[]): TextSpanItem[] {
  return annotations.flatMap(({ passage, definition }) => [
    passage.opening,
    passage.closing,
    definition,
  ]);
}

/**
 * `text` sans les marques de `annotations`. `text` peut n'être qu'un morceau du texte que Rust a lu : `base` est alors
 * sa place dans ce texte (en unités UTF-16), et les zones que ses bords coupent sont rognées.
 */
export function withoutMarks(
  text: string,
  annotations: readonly AnnotationItem[],
  base = 0,
): string {
  const clamp = (position: number) => Math.min(Math.max(position - base, 0), text.length);
  const cuts = markSpans(annotations)
    .map(({ from, to }) => ({ from: clamp(from), to: clamp(to) }))
    .filter(({ from, to }) => from < to)
    .sort((a, b) => a.from - b.from);
  let result = "";
  let kept = 0;
  for (const { from, to } of cuts) {
    if (to <= kept) continue;
    result += text.slice(kept, Math.max(from, kept));
    kept = to;
  }
  return result + text.slice(kept);
}
