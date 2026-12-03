// Petit outil de dessin commun (fiche 0164) : un élément d'une balise et d'une classe. Né dans le CRM (fiche 0060),
// il sert aussi aux composants assemblés (champ d'étiquettes, sélecteur de date) et aux écrans de l'agenda 12.
// Un bouton ne se crée pas ici : il passe par le composant bouton (`./button`), seul à poser type, nom et bulle d'aide.

/** Toute balise sauf `button`. */
export type NonButtonTag = Exclude<keyof HTMLElementTagNameMap, "button">;

/** Un élément de cette balise et de cette classe, avec son texte s'il y en a un. */
export function h<K extends NonButtonTag>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
