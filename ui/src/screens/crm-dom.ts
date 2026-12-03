// Petits outils de dessin du CRM (fiche 0060) : la donnée d'un élément, le micro d'un panneau. L'élément et le bouton
// sont communs à toute l'interface : `components/base/element.ts` (fiche 0164).
import { reachable } from "../components/base/reachable";

/** La donnée `data-<key>` d'un élément que le CRM a dessiné lui-même : elle y est toujours. */
export const datum = (element: Element, key: string): string =>
  (element as HTMLElement).dataset[key] as string;

/**
 * Le micro de la saisie vocale (fiche 0140) d'un panneau du CRM (fenêtre d'une action, fiche d'une personne ou d'une entreprise) :
 * le fond assombri du panneau garde la souris, la bande du haut n'est pas atteignable. L'application le règle et le lance comme
 * les autres micros (`app/voice-input.ts`) ; un clic ne prend pas le focus, le champ dicté garde son curseur.
 */
export function panelMicrophone(): HTMLButtonElement {
  // Son icône et son nom viennent de l'application quand elle le règle (`app/voice-input.ts`), après sa création.
  const button = reachable(document.createElement("button"));
  button.className = "format-button panel-microphone";
  button.type = "button";
  button.disabled = true;
  button.addEventListener("mousedown", (event) => event.preventDefault());
  return button;
}
