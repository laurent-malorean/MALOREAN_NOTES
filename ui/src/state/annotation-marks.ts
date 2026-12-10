// Les marques d'une annotation (`==`, `==[^a-xxxx]`, définition) retirées du texte : la copie, l'impression, la copie en
// texte mis en forme, le compteur de mots et le plan ne les comptent ni ne les montrent ; l'éditeur retire de même une
// annotation dont le passage est vidé. Aucune règle ici : les zones et les séparations viennent de Rust
// (`read_annotations`, règle des retraits du domaine) ; ces fonctions ne font que les réunir et couper.
import type { AnnotationItem, TextSpanItem } from "../bridge/annotations";

const sameSpan = (a: TextSpanItem, b: TextSpanItem) => a.from === b.from && a.to === b.to;

/**
 * Les séparations qui partent quand `removed` partent ensemble, parmi les annotations lues `all` : chacune une fois, et
 * seulement si toutes les annotations qui la portent sont retirées (un groupe de définitions collées qui part en entier).
 */
export function goneSeparations(
  removed: readonly AnnotationItem[],
  all: readonly AnnotationItem[],
): TextSpanItem[] {
  const ids = new Set(removed.map(({ id }) => id));
  const gone: TextSpanItem[] = [];
  for (const { separation } of removed) {
    if (separation === null || gone.some((kept) => sameSpan(kept, separation))) continue;
    const carriers = all.filter(
      (other) => other.separation && sameSpan(other.separation, separation),
    );
    if (carriers.every(({ id }) => ids.has(id))) gone.push(separation);
  }
  return gone;
}

/** Ce qui part avec les définitions de `removed`, retirées ensemble parmi `all` : la zone de chacune, puis les séparations. */
export function definitionZones(
  removed: readonly AnnotationItem[],
  all: readonly AnnotationItem[],
): TextSpanItem[] {
  return [...removed.map(({ definitionZone }) => definitionZone), ...goneSeparations(removed, all)];
}

/**
 * Les zones de marques de ces annotations, retirées ensemble : pour chacune, le `==` d'ouverture, le `==` de fermeture et
 * son renvoi ; puis ce qui part avec leurs définitions (`definitionZones`).
 */
export function markSpans(annotations: readonly AnnotationItem[]): TextSpanItem[] {
  return [
    ...annotations.flatMap(({ passage }) => [passage.opening, passage.closing]),
    ...definitionZones(annotations, annotations),
  ];
}

/**
 * `text` sans les marques de `annotations`. `text` peut n'être qu'un morceau du texte que Rust a lu : `base` est alors
 * sa place dans ce texte (en unités UTF-16), et les zones que ses bords coupent sont rognées. Seules les définitions
 * entières dans le morceau partent avec leurs zones (fin de ligne d'avant, séparation) ; une définition coupée par un
 * bord perd seulement ses lignes : une fin de ligne copiée hors des définitions reste.
 */
export function withoutMarks(
  text: string,
  annotations: readonly AnnotationItem[],
  base = 0,
): string {
  const inside = ({ definition }: AnnotationItem) =>
    definition.from >= base && definition.to <= base + text.length;
  const whole = annotations.filter(inside);
  const cut = annotations.filter((annotation) => !inside(annotation));
  const spans = [
    ...annotations.flatMap(({ passage }) => [passage.opening, passage.closing]),
    ...definitionZones(whole, annotations),
    ...cut.map(({ definition }) => definition),
  ];
  const clamp = (position: number) => Math.min(Math.max(position - base, 0), text.length);
  const cuts = spans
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
