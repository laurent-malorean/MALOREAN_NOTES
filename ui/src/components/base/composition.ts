// La composition d'un caractère (fiche 0164) : un accent par touche morte (⌥E puis E), une méthode de saisie (japonais,
// chinois). Tant qu'elle dure, Entrée et ⌘Entrée la terminent : ils ne doivent rien valider. WebKit dit `isComposing`
// faux sur la touche qui la termine (son `keyCode` vaut alors 229), et la fait parfois arriver juste après
// `compositionend` : `watchComposition` écarte aussi cette touche-là, jusqu'au relâchement d'une touche.

/** La touche appartient-elle à une composition, d'après le seul événement ? */
export function composingKey(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}

/**
 * Suit les compositions de `element` (et de ce qu'il contient) ; rend de quoi dire si une touche leur appartient :
 * pendant une composition, et de sa fin au prochain relâchement d'une touche (ou à la perte du focus).
 */
export function watchComposition(element: HTMLElement): (event: KeyboardEvent) => boolean {
  let composing = false;
  let justEnded = false;
  element.addEventListener("compositionstart", () => (composing = true));
  element.addEventListener("compositionend", () => {
    composing = false;
    justEnded = true;
  });
  element.addEventListener("keyup", () => (justEnded = false));
  element.addEventListener("focusout", () => (justEnded = false));
  return (event) => composing || justEnded || composingKey(event);
}
