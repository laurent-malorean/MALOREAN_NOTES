// Petit outil de dessin commun (fiche 0164) : un élément d'une balise et d'une classe, avec ses enfants. Né dans le CRM
// (fiche 0060), il est le seul point de création d'un élément dont la balise est une variable : hors de ce module et des
// tests, `scripts/controle-elements.sh` refuse `createElement(balise)` (une copie locale de `h`).
// Un bouton ne se crée pas ici : il passe par le composant bouton (`./button`), seul à poser type, nom et bulle d'aide.

/** Toute balise sauf `button`. */
export type NonButtonTag = Exclude<keyof HTMLElementTagNameMap, "button">;

/**
 * Un élément de cette balise et de cette classe (vide : aucun attribut `class`), avec ses enfants dans l'ordre (textes et
 * nœuds ; un texte vide n'ajoute rien).
 */
export function h<K extends NonButtonTag>(
  tag: K,
  className: string,
  ...children: (string | Node)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className !== "") element.className = className;
  element.append(...children.filter((child) => child !== ""));
  return element;
}
