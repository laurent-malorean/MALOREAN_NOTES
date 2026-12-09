// Les annotations dans l'éditeur (`doc/specs/annotations.md`) : un champ d'état qui garde la lecture de Rust, un chargeur
// qui la redemande après chaque changement du texte, l'affichage (passage surligné, marques masquées) et la frappe autour
// des marques (insertions déplacées hors des marques, Retour arrière et Suppr. contre elles), le retrait d'une annotation dont le passage est vidé ou devenu invalide,
// et le presse-papiers sans marques. Aucun geste encore.
import type { AnnotationType, Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { AnnotationsItem } from "../../bridge/annotations";
import { clipboardWithoutMarks } from "./annotation-clipboard";
import { annotationField, readAnnotationsIn } from "./annotation-field";
import { typingFilters } from "./annotation-filters";
import { annotationKeys } from "./annotation-keys";
import { annotationLoader, type AnnotationsOf } from "./annotation-loader";

export type { AnnotationsOf } from "./annotation-loader";
export { annotationsIn } from "./annotation-field";
export { annotationChange } from "./annotation-change";

/** Ce que l'éditeur dit de ses annotations. */
export interface EditorAnnotations {
  /** La dernière lecture de Rust pour le texte montré, ses zones suivies ; rien tant qu'il n'a pas répondu pour cette note. */
  read(): AnnotationsItem | null;
  /** L'utilisateur a-t-il tapé depuis la dernière lecture ? Ni texte venu d'ailleurs, ni annuler, ni rétablir. */
  typedSinceRead(): boolean;
}

/**
 * Les annotations d'un éditeur : l'extension (champ, chargeur, filtre de frappe et touches, ces dernières avant celles de
 * l'éditeur), et ce qu'on en demande à sa vue.
 */
export function annotations(
  fromElsewhere: AnnotationType<boolean>,
  read: AnnotationsOf | undefined,
) {
  const loader = read && annotationLoader(fromElsewhere, read);
  const extension: Extension = loader
    ? [
        annotationField,
        loader.extension,
        typingFilters(fromElsewhere),
        annotationKeys,
        clipboardWithoutMarks,
      ]
    : [];
  return {
    extension,
    parts: (view: EditorView): EditorAnnotations => ({
      read: () => readAnnotationsIn(view.state),
      typedSinceRead: () => loader?.typedSinceRead(view) ?? false,
    }),
  };
}
