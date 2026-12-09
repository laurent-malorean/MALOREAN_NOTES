// Les annotations dans l'éditeur (`doc/specs/annotations.md`) : un champ d'état qui garde la lecture de Rust, un chargeur
// qui la redemande après chaque changement du texte, l'affichage (passage surligné, marques masquées) et la frappe autour
// des marques (insertions déplacées hors des marques, Retour arrière et Suppr. contre elles), le retrait d'une annotation
// dont le passage est vidé ou devenu invalide, le presse-papiers sans marques, et les gestes : annotation en attente,
// Annoter, Modifier, Supprimer, aller au passage, ouvrir l'annotation du curseur, écoute de la liste et de ses changements.
import type { AnnotationType, Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { AnnotationsItem, TextSpanItem } from "../../bridge/annotations";
import { clipboardWithoutMarks } from "./annotation-clipboard";
import { annotationField, annotationsIn, readAnnotationsIn } from "./annotation-field";
import { typingFilters } from "./annotation-filters";
import {
  type AnnotationCommands,
  annotationGestures,
  type GestureOutcome,
} from "./annotation-gestures";
import { focusExtension, highlightIn } from "./annotation-focus";
import { annotationKeys } from "./annotation-keys";
import { annotationLoader, type AnnotationsOf } from "./annotation-loader";
import { pendingField } from "./annotation-pending";
import { annotationAt, revealExtension, revealIn } from "./annotation-reveal";
import { annotationWatch, type AnnotationsWatcher } from "./annotation-watch";

export type { AnnotationsOf } from "./annotation-loader";
export type { AnnotationCommands, GestureOutcome } from "./annotation-gestures";
export type {
  AnnotationListChange,
  AnnotationListChangeKind,
  AnnotationsWatcher,
} from "./annotation-watch";
export { annotationsIn } from "./annotation-field";
export { annotationChange } from "./annotation-change";

/** Ce que l'éditeur dit de ses annotations, et les gestes qu'on lui demande. */
export interface EditorAnnotations {
  /** La dernière lecture de Rust pour le texte montré, ses zones suivies ; rien tant qu'il n'a pas répondu pour cette note. */
  read(): AnnotationsItem | null;
  /** L'utilisateur a-t-il tapé depuis la dernière lecture ? Ni texte venu d'ailleurs, ni annuler, ni rétablir. */
  typedSinceRead(): boolean;
  /**
   * Commence l'annotation en attente du passage de `from` à `to` (la cible neuve rendue par Rust) ; `remark` lit le texte
   * de sa carte au moment de valider. Faux, sans rien faire, pour une plage vide ou sans gestes d'annotation.
   */
  begin(from: number, to: number, remark: () => string): boolean;
  /** Le passage de l'annotation en attente, suivi par la frappe ; rien s'il n'y en a pas. */
  pending(): TextSpanItem | null;
  /** Met fin à l'annotation en attente sans rien écrire (Échap). */
  abandon(): void;
  /** Écrit l'annotation en attente (Entrée, clic hors de la carte). Un texte vide l'abandonne. */
  validate(): Promise<GestureOutcome>;
  /** Avant de quitter la note : valide l'annotation en attente, sans jamais attendre Rust plus d'une seconde. */
  settle(): Promise<void>;
  /** Change le texte de l'annotation `id`. */
  change(id: string, remark: string): Promise<GestureOutcome>;
  /** Supprime l'annotation `id` ; le texte de son passage reste. */
  remove(id: string): Promise<GestureOutcome>;
  /** Fait défiler jusqu'au passage de l'annotation `id` et le met en évidence ; faux s'il n'y est pas. */
  reveal(id: string): boolean;
  /** Met en évidence le passage de l'annotation `id` (sa carte a le focus), sans défiler ; `null` : plus aucun. */
  highlight(id: string | null): void;
  /** Dit à qui écoute d'ouvrir l'annotation du passage où est le curseur ; faux s'il n'est dans aucun passage. */
  openAtCursor(): boolean;
  /** Dit à qui écoute d'ouvrir l'annotation `id` (« Annoter » sur son passage entier) ; faux si elle n'est pas lue. */
  open(id: string): boolean;
  /** Écoute la liste, l'annotation en attente et l'annotation à ouvrir ; rend de quoi cesser d'écouter. */
  watch(watcher: AnnotationsWatcher): () => void;
}

/**
 * Les annotations d'un éditeur : l'extension (champ, chargeur, filtre de frappe et touches, ces dernières avant celles de
 * l'éditeur, annotation en attente, gestes, mise en évidence, écoute), et ce qu'on en demande à sa vue. Sans `read`,
 * rien de cela ; sans `commands`, aucun geste.
 */
export function annotations(
  fromElsewhere: AnnotationType<boolean>,
  read: AnnotationsOf | undefined,
  commands?: AnnotationCommands,
) {
  const loader = read && annotationLoader(fromElsewhere, read);
  const gestures = annotationGestures(loader && commands);
  const watching = annotationWatch(fromElsewhere);
  const extension: Extension = loader
    ? [
        annotationField,
        loader.extension,
        typingFilters(fromElsewhere),
        annotationKeys,
        clipboardWithoutMarks,
        pendingField,
        gestures.extension,
        revealExtension,
        focusExtension,
        watching.extension,
      ]
    : [];
  return {
    extension,
    parts: (view: EditorView): EditorAnnotations => ({
      read: () => readAnnotationsIn(view.state),
      typedSinceRead: () => loader?.typedSinceRead(view) ?? false,
      ...gestures.parts(view),
      reveal: (id) => revealIn(view, id),
      highlight: (id) => highlightIn(view, id),
      openAtCursor: () => {
        const id = annotationAt(view.state);
        if (id === null) return false;
        watching.open(id);
        return true;
      },
      open: (id) => {
        const known = annotationsIn(view.state).some((annotation) => annotation.id === id);
        if (known) watching.open(id);
        return known;
      },
      watch: watching.watch,
    }),
  };
}
