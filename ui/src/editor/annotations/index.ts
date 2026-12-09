// Les annotations dans l'éditeur (`doc/specs/annotations.md`) : un champ d'état qui garde la lecture de Rust, un chargeur
// qui la redemande après chaque changement du texte, et l'affichage (passage surligné, marques masquées). Cette étape
// n'ajoute aucun filtre de frappe ni aucun geste.
import type { AnnotationType, Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { AnnotationsItem } from "../../bridge/annotations";
import { annotationField, readAnnotationsIn } from "./annotation-field";
import { annotationLoader, type AnnotationsOf } from "./annotation-loader";

export type { AnnotationsOf } from "./annotation-loader";
export { annotationsIn } from "./annotation-field";

/** Ce que l'éditeur dit de ses annotations. */
export interface EditorAnnotations {
  /** La dernière lecture de Rust pour le texte montré, ses zones suivies ; rien tant qu'il n'a pas répondu pour cette note. */
  read(): AnnotationsItem | null;
  /** L'utilisateur a-t-il tapé depuis la dernière lecture ? Ni texte venu d'ailleurs, ni annuler, ni rétablir. */
  typedSinceRead(): boolean;
}

/** Les annotations d'un éditeur : l'extension (champ et chargeur), et ce qu'on en demande à sa vue. */
export function annotations(
  fromElsewhere: AnnotationType<boolean>,
  read: AnnotationsOf | undefined,
) {
  const loader = read && annotationLoader(fromElsewhere, read);
  const extension: Extension = loader ? [annotationField, loader.extension] : [];
  return {
    extension,
    parts: (view: EditorView): EditorAnnotations => ({
      read: () => readAnnotationsIn(view.state),
      typedSinceRead: () => loader?.typedSinceRead(view) ?? false,
    }),
  };
}
