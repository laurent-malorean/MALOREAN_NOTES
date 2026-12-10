// Le pont vers les annotations d'une note (`doc/specs/annotations.md`) : aucune commande ne lit ni n'écrit rien. Le texte
// est celui que montre l'éditeur, en entier ; les positions sont des unités UTF-16 (celles de l'éditeur), dans la
// question comme dans la réponse ; un refus est rendu dans la réponse (`kind: "refused"`), jamais levé.
import { invoke } from "@tauri-apps/api/core";
import type { AnnotatedPassageItem } from "./generated/AnnotatedPassageItem";
import type { AnnotationItem } from "./generated/AnnotationItem";
import type { AnnotationOutcomeItem } from "./generated/AnnotationOutcomeItem";
import type { AnnotationRefusalItem } from "./generated/AnnotationRefusalItem";
import type { AnnotationsItem } from "./generated/AnnotationsItem";
import type { AnnotationTargetItem } from "./generated/AnnotationTargetItem";
import type { AnnotationTextChangeItem } from "./generated/AnnotationTextChangeItem";
import type { TextSpanItem } from "./generated/TextSpanItem";

export type {
  AnnotatedPassageItem,
  AnnotationItem,
  AnnotationOutcomeItem,
  AnnotationRefusalItem,
  AnnotationsItem,
  AnnotationTargetItem,
  AnnotationTextChangeItem,
  TextSpanItem,
};

/** Les annotations du texte montré, dans l'ordre de leurs passages ; aucune, et `annotable` faux, hors d'une note ordinaire. */
export const readAnnotations = (text: string) =>
  invoke<AnnotationsItem>("read_annotations", { text });
/** Ce que donnerait « Annoter » sur la sélection de `from` à `to` : un passage neuf, une annotation existante, ou un refus. */
export const annotationTarget = (text: string, from: number, to: number) =>
  invoke<AnnotationTargetItem>("annotation_target", { text, from, to });
/** Annote la sélection avec `remark` : les changements à appliquer au texte en une transaction, ou un refus ; rien n'est écrit. */
export const annotateSelection = (text: string, from: number, to: number, remark: string) =>
  invoke<AnnotationOutcomeItem>("annotate_selection", { text, from, to, remark });
/** Change le texte de l'annotation `id` en `remark` : un seul changement, ou un refus ; rien n'est écrit. */
export const changeAnnotation = (text: string, id: string, remark: string) =>
  invoke<AnnotationOutcomeItem>("change_annotation", { text, id, remark });
/** Supprime l'annotation `id` (le texte du passage reste) : les changements à appliquer, ou un refus ; rien n'est écrit. */
export const removeAnnotation = (text: string, id: string) =>
  invoke<AnnotationOutcomeItem>("remove_annotation", { text, id });
/** Vrai si le panneau des annotations est montré, pour toutes les notes ; Rust donne la valeur par défaut (montré). */
export const annotationsPanelShown = () => invoke<boolean>("annotations_panel_shown");
/** Montre ou masque le panneau des annotations, pour toutes les notes ; le choix est gardé d'un lancement à l'autre. */
export const chooseAnnotationsPanelShown = (shown: boolean) =>
  invoke<null>("choose_annotations_panel_shown", { shown });
