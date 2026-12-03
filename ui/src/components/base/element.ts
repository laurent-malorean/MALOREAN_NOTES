// Petits outils de dessin communs (fiche 0164) : un élément, un bouton. Nés dans le CRM (fiche 0060), ils servent aussi
// aux composants assemblés (champ d'étiquettes, sélecteur de date) et aux écrans de l'agenda 12.

/** Un élément de cette balise et de cette classe, avec son texte s'il y en a un. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/** Un bouton qui ne soumet aucun formulaire. */
export function actionButton(className: string, text: string, label?: string): HTMLButtonElement {
  const element = h("button", className, text);
  element.type = "button";
  if (label === undefined) return element;
  element.setAttribute("aria-label", label);
  // Une icône ou un signe seul n'a pas de texte à lire : son nom est sa bulle d'aide (fiche 0136).
  if (!/[\p{L}\p{N}]/u.test(text)) element.title = label;
  return element;
}
