// Le marquage des transactions que l'éditeur écrit lui-même pour les annotations : le retrait d'une annotation dont le
// passage est devenu invalide, et les gestes « Annoter » et « Supprimer » à venir. Ce n'est pas une frappe de
// l'utilisateur : les filtres de frappe la laissent passer telle quelle, et elle ne relance aucun retrait.
import { Annotation } from "@codemirror/state";

/** Marque une transaction qui applique un changement d'annotation (retrait, et plus tard Annoter, Supprimer). */
export const annotationChange = Annotation.define<boolean>();
