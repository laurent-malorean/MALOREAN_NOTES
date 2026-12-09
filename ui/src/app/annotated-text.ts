// Le texte d'une note qu'on imprime, exporte en PDF ou copie en texte mis en forme : le passage annoté y est du texte
// ordinaire, sans `==`, sans renvoi ni définition (le fichier Markdown, lui, voyage avec ses annotations). L'écran demande
// la lecture à Rust, puis retire mécaniquement les zones qu'il rend : il ne relit rien lui-même.
import type * as Bridge from "../bridge";
import { withoutMarks } from "../state/annotation-marks";

/** Ce que l'écran demande à Rust pour retirer les marques d'un texte. */
export type AnnotationReader = Pick<typeof Bridge, "readAnnotations">;

/** Le texte entier d'une note et la place, dedans, du morceau qu'on en prend (une sélection) : ses annotations se lisent dans le texte entier. */
export interface Whole {
  readonly text: string;
  readonly from: number;
}

/**
 * `markdown` sans les marques ni les définitions de ses annotations (le texte tel quel si Rust n'en lit aucune) ; si c'est
 * un morceau de la note, `whole` dit d'où il vient : un passage dont la définition est hors du morceau perd quand même ses marques.
 */
export async function withoutAnnotationMarks(
  backend: AnnotationReader,
  markdown: string,
  whole?: Whole,
): Promise<string> {
  const { annotations } = await backend.readAnnotations(whole?.text ?? markdown);
  return withoutMarks(markdown, annotations, whole?.from ?? 0);
}
