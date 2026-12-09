// Les caractères perçus d'un texte (graphèmes) : un emoji composé ou une lettre suivie de ses accents est un seul
// caractère. `Intl` ne s'appelle que d'ici (fiche 0120).
const SEGMENTER = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Les caractères perçus de `text`, dans l'ordre. */
export function graphemes(text: string): string[] {
  return [...SEGMENTER.segment(text)].map(({ segment }) => segment);
}
