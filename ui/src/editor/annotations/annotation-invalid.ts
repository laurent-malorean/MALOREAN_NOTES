// Le retrait d'une annotation dont le passage est devenu invalide (`doc/specs/annotations.md`, « Entrée dans un passage
// de puce », « Collage ou découpe dans un passage ») : seule la lecture de Rust sait si un passage est encore lisible.
// Quand elle ne relit plus une annotation que le champ d'état suivait, et que seule la frappe de l'utilisateur a changé
// le texte depuis la lecture d'avant, l'éditeur retire ce qui reste de ses marques et sa définition, par les zones
// suivies. Aucune règle de lecture ici : on ne compare que des identifiants et des places.
import type { EditorState, TransactionSpec } from "@codemirror/state";
import type { AnnotationItem, AnnotationsItem } from "../../bridge/annotations";
import { annotationChange } from "./annotation-change";
import { readAnnotationsIn } from "./annotation-field";
import { removedZones } from "./annotation-filters";

/**
 * Rust relit-il l'annotation suivie `followed` ? Oui s'il lit son identifiant au même passage, ou à un passage hors du
 * sien (un passage du même identifiant collé plus haut gagne, comme dans un fichier écrit à la main : rien n'est
 * retiré). Non s'il ne le lit plus, ou à un passage pris dans le sien (un `==` collé dedans l'a coupé).
 */
function reread(followed: AnnotationItem, read: readonly AnnotationItem[]): boolean {
  const { opening, closing } = followed.passage;
  return read.some(
    ({ id, passage }) =>
      id === followed.id &&
      (passage.opening.from === opening.from ||
        passage.closing.to <= opening.from ||
        passage.opening.from >= closing.to),
  );
}

/** Ce que la lecture `read` du texte montré fait retirer : la lecture à garder, et la transaction du retrait s'il y en a un. */
export function invalidRemovals(
  state: EditorState,
  read: AnnotationsItem,
): { read: AnnotationsItem; removal: TransactionSpec | null } {
  const followed = readAnnotationsIn(state)?.annotations ?? [];
  const lost = followed.filter((annotation) => !reread(annotation, read.annotations));
  if (lost.length === 0) return { read, removal: null };
  const ids = new Set(lost.map(({ id }) => id));
  // Une zone que la frappe a détruite est sautée.
  const changes = lost
    .flatMap((annotation) => removedZones(state.doc, annotation))
    .filter(({ from, to }) => from < to);
  return {
    read: { ...read, annotations: read.annotations.filter(({ id }) => !ids.has(id)) },
    removal: { changes, annotations: annotationChange.of(true) },
  };
}
