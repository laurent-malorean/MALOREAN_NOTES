// Petits outils de dessin du CRM (fiche 0060) : un élément, un bouton, le micro d'un panneau.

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

/** La donnée `data-<key>` d'un élément que le CRM a dessiné lui-même : elle y est toujours. */
export const datum = (element: Element, key: string): string =>
  (element as HTMLElement).dataset[key] as string;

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

/**
 * Le micro de la saisie vocale (fiche 0140) d'un panneau du CRM (fenêtre d'une action, fiche d'une personne ou d'une entreprise) :
 * le fond assombri du panneau garde la souris, la bande du haut n'est pas atteignable. L'application le règle et le lance comme
 * les autres micros (`app/voice-input.ts`) ; un clic ne prend pas le focus, le champ dicté garde son curseur.
 */
export function panelMicrophone(): HTMLButtonElement {
  const button = h("button", "format-button panel-microphone");
  button.type = "button";
  button.disabled = true;
  button.addEventListener("mousedown", (event) => event.preventDefault());
  return button;
}
