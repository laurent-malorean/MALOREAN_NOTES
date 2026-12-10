// Que faire quand la note ouverte a changé hors de l'application (voir la fiche de décision 0014).
import type { NoteContent } from "../bridge/generated/NoteContent";

export type Reaction =
  /** Le disque a la version que l'on connaît : c'est notre propre enregistrement. */
  | { readonly kind: "ignore" }
  /** Rien n'attend d'être enregistré : on montre la nouvelle version. */
  | {
      readonly kind: "reload";
      readonly content: string;
      readonly title: string;
      readonly fingerprint: string;
    }
  /** Changée des deux côtés : on enregistre ce qui est tapé, Rust garde l'autre version à côté. */
  | { readonly kind: "conflict" }
  /** Supprimée : le texte reste à l'écran, la note est recréée à la prochaine modification. */
  | { readonly kind: "deleted" };

/**
 * La réaction à un changement de la note ouverte, d'après ce qu'il y a sur le disque
 * (`null` si elle n'y est plus), l'empreinte que l'on connaît, et s'il reste de quoi enregistrer.
 */
export function reactionToChange(disk: NoteContent | null, known: string, idle: boolean): Reaction {
  if (disk === null) return { kind: "deleted" };
  if (disk.fingerprint === known) return { kind: "ignore" };
  if (!idle) return { kind: "conflict" };
  return {
    kind: "reload",
    content: disk.content,
    title: disk.title,
    fingerprint: disk.fingerprint,
  };
}

/** La clé de l'erreur de Rust quand la note n'existe plus : la seule lecture ratée qui veut dire « supprimée ». */
export const NOTE_NOT_FOUND = "erreurs-note-introuvable";

/** La clé de l'erreur de Rust quand la note n'est pas un texte lisible (UTF-8) : elle n'est pas ouverte. */
export const NOTE_UNREADABLE = "erreurs-note-illisible";

/** L'erreur dit-elle que la note n'existe plus (et non que le disque ne se lit pas) ? */
export const isNoteNotFound = (error: unknown): boolean => hasKey(error, NOTE_NOT_FOUND);

/** L'erreur dit-elle que la note n'est pas un texte lisible (UTF-8) ? */
export const isNoteUnreadable = (error: unknown): boolean => hasKey(error, NOTE_UNREADABLE);

/** L'erreur de Rust porte-t-elle cette clé du catalogue ? */
function hasKey(error: unknown, key: string): boolean {
  return typeof error === "object" && error !== null && (error as { key?: unknown }).key === key;
}

/** Le changement annoncé concerne-t-il la note ouverte ? */
export const touchesNote = (changed: readonly string[], open: string | null): boolean =>
  changed.some((path) => path === open);

/** La position, dans `content`, de la ligne `line` (à partir de 1) et de la colonne `column`, ramenées dans le texte. */
export function keptPosition(content: string, line: number, column: number): number {
  const lines = content.split(/\r?\n/);
  const target = Math.min(line, lines.length);
  const before = lines.slice(0, target - 1).reduce((total, text) => total + text.length + 1, 0);
  // Stryker disable next-line OptionalChaining: la ligne visée existe toujours ; TypeScript exige le cas contraire.
  return before + Math.min(column, lines[target - 1]?.length ?? 0);
}

/** Le code d'un caractère est-il la première ou la seconde moitié d'un caractère écrit sur deux (émoji, etc.) ? */
const isHighHalf = (code: number) => code >= 0xd800 && code <= 0xdbff;
const isLowHalf = (code: number) => code >= 0xdc00 && code <= 0xdfff;

/**
 * Le seul morceau de `before` qui change pour donner `after` : tout sauf leur début et leur fin communs, sans couper un
 * caractère écrit sur deux. Une relecture ne remplace que lui (fiche 0183).
 */
export function differingPart(before: string, after: string) {
  const shortest = Math.min(before.length, after.length);
  let start = 0;
  while (start < shortest && before[start] === after[start]) start++;
  if (start > 0 && isHighHalf(before.charCodeAt(start - 1))) start--;
  let end = 0;
  while (
    end < shortest - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++;
  if (end > 0 && isLowHalf(before.charCodeAt(before.length - end))) end--;
  return { from: start, to: before.length - end, insert: after.slice(start, after.length - end) };
}
