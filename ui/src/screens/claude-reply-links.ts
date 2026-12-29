// Les liens d'un message de l'assistant : une adresse web s'ouvre dans le navigateur du Mac, comme dans une
// note ; aucun lien ne fait quitter l'application.
import { reachable } from "../components/base/reachable";

/** Ce que le Mac sait ouvrir (Rust le vérifie de nouveau) ; un autre lien ne mène nulle part. */
const OPENED = /^(?:https?:\/\/|mailto:)/i;

/** L'adresse que vise un lien, telle qu'elle est écrite ; aucune si le Mac ne l'ouvre pas. */
function addressOf(link: Element | null): string | null {
  const address = link?.getAttribute("href") ?? "";
  return OPENED.test(address) ? address : null;
}

/** Met `html` dans le message `reply` ; chaque lien ouvert par le Mac est atteint par Tab et montre son adresse au survol. */
export function showReply(reply: HTMLElement, html: string): void {
  reply.innerHTML = html;
  for (const link of reply.querySelectorAll("a")) {
    const address = addressOf(link);
    if (address !== null) reachable(link).title = address;
  }
}

/** Un clic (ou Entrée) sur un lien de `reply` donne son adresse à `openAddress`. */
export function followLinks(reply: HTMLElement, openAddress: (address: string) => void): void {
  reply.addEventListener("click", (event) => {
    const link = (event.target as Element).closest("a");
    if (link === null) return;
    event.preventDefault();
    const address = addressOf(link);
    if (address !== null) openAddress(address);
  });
}
