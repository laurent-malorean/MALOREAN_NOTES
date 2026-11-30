// Le premier passage d'une note que trouve une recherche : où aller quand on ouvre un résultat.

/** Un passage du texte : de `from` (compris) à `to` (exclu), en positions du texte d'origine. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

/** Sans accents ni majuscules, comme l'index. */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Le texte sans accents ni majuscules, avec, pour chaque lettre de ce texte, le début et la fin de la lettre d'origine. */
function foldedPlaces(text: string) {
  const starts: number[] = [];
  const ends: number[] = [];
  let folded = "";
  let at = 0;
  for (const char of text) {
    const plain = fold(char);
    for (let i = 0; i < plain.length; i++) {
      starts.push(at);
      ends.push(at + char.length);
    }
    folded += plain;
    at += char.length;
  }
  return { folded, starts, ends };
}

/**
 * Le passage de `text` où paraît le premier des mots de `query`, sans tenir compte des
 * majuscules ni des accents ; rien si aucun n'y paraît.
 */
export function firstMatch(text: string, query: string): Span | null {
  const { folded, starts, ends } = foldedPlaces(text);
  let best: Span | null = null;
  for (const [word] of fold(query).matchAll(/\S+/g)) {
    const index = folded.indexOf(word);
    if (index < 0) continue;
    const from = starts[index] as number;
    if (best === null || from < best.from) {
      best = { from, to: ends[index + word.length - 1] as number };
    }
  }
  return best;
}

/** Tous les passages de `text` où paraît un des mots de `query`, dans l'ordre ; ceux qui se touchent ou se chevauchent n'en font qu'un. */
export function matchSpans(text: string, query: string): Span[] {
  const { folded, starts, ends } = foldedPlaces(text);
  const found: Span[] = [];
  for (const [word] of fold(query).matchAll(/\S+/g)) {
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + 1)) {
      found.push({ from: starts[at] as number, to: ends[at + word.length - 1] as number });
    }
  }
  found.sort((a, b) => a.from - b.from);
  const merged: Span[] = [];
  for (const span of found) {
    const last = merged[merged.length - 1];
    if (last !== undefined && span.from <= last.to)
      merged[merged.length - 1] = { from: last.from, to: Math.max(last.to, span.to) };
    else merged.push(span);
  }
  return merged;
}

/** Le texte en morceaux, les mots de `query` à part (`matched`) : pour les surligner. */
export function markedParts(text: string, query: string): { text: string; matched: boolean }[] {
  const parts: { text: string; matched: boolean }[] = [];
  let at = 0;
  for (const { from, to } of matchSpans(text, query)) {
    if (from > at) parts.push({ text: text.slice(at, from), matched: false });
    parts.push({ text: text.slice(from, to), matched: true });
    at = to;
  }
  if (at < text.length || parts.length === 0) parts.push({ text: text.slice(at), matched: false });
  return parts;
}
