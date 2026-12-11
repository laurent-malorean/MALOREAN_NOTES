// Couche modale (fiche 0164) : ce que partagent les fenêtres posées au-dessus de toute la page (fenêtre d'action, vue
// en grand d'un élément de l'Inbox). Elle pose la fenêtre dans la page, met le focus sur l'élément demandé, ferme sur
// Échap, lance l'action sur ⌘ Entrée, jamais pendant la composition d'un caractère (fiche 0189), et rend le focus à
// l'élément d'origine à la fermeture. L'apparence (panneau, fond) reste à la fenêtre qui l'emploie.
import { watchComposition } from "./composition";

export interface ModalLayerOptions {
  /** Ce qui prend le focus à l'ouverture. */
  readonly focus: HTMLElement;
  /** ⌘ Entrée : l'action de la fenêtre. */
  readonly submit?: (() => void) | undefined;
  /** La fenêtre va se fermer, encore dans la page : dernier moment pour lire ses champs. */
  readonly closing?: (() => void) | undefined;
  /** La fenêtre vient de se fermer. */
  readonly closed?: (() => void) | undefined;
}

export interface ModalLayer {
  /** La fenêtre est-elle encore ouverte ? */
  isOpen(): boolean;
  /** Ferme la fenêtre ; le focus revient à l'élément d'origine. Sans effet si elle est déjà fermée. */
  close(): void;
}

/** Pose `root` au-dessus de la page, jusqu'à `close`, Échap, ou la fermeture demandée par la fenêtre. */
export function openModalLayer(root: HTMLElement, options: ModalLayerOptions): ModalLayer {
  const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    options.closing?.();
    root.remove();
    if (origin?.isConnected === true) origin.focus();
    options.closed?.();
  };
  // La touche qui compose un caractère (accent, méthode de saisie) ne ferme ni ne valide la fenêtre.
  const composing = watchComposition(root);
  root.addEventListener("keydown", (event) => {
    if (composing(event)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Enter" && event.metaKey && options.submit !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      options.submit();
    }
  });
  document.body.append(root);
  options.focus.focus();
  return { isOpen: () => open, close };
}
