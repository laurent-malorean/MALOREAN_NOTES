// Le marquage des transactions que l'éditeur écrit lui-même pour les annotations : le retrait d'une annotation dont le
// passage est devenu invalide, et les gestes « Annoter », « Modifier » et « Supprimer ». Ce n'est pas une frappe de
// l'utilisateur : les filtres de frappe la laissent passer telle quelle, et elle ne relance aucun retrait.
import { Annotation } from "@codemirror/state";

/** Marque une transaction qui applique un changement d'annotation (retrait, Annoter, Modifier, Supprimer). */
export const annotationChange = Annotation.define<boolean>();

/** Marque la transaction de « Supprimer » : l'identifiant de l'annotation supprimée. */
export const removedAnnotation = Annotation.define<string>();

/**
 * Marque la transaction qui pose une lecture de Rust : vrai si seule la frappe de l'utilisateur a changé le texte depuis
 * la lecture d'avant (une annotation qui disparaît alors est retirée avec son passage).
 */
export const readAfterTyping = Annotation.define<boolean>();
