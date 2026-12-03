// Menu de création : un seul bouton « + Nouveau » en tête de la liste des notes. Un clic, Entrée,
// Espace ou ↓ ouvrent le menu des contenus à créer (la note en premier) ; le bouton ne crée rien
// lui-même, chaque choix du menu crée.
import {
  contextMenuOpen,
  type MenuEntry,
  showContextMenu,
} from "../components/assembled/context-menu";
import { appIcon } from "../components/base/app-icons";

/** Ce que le menu de création demande à l'application. */
export interface NewContentMenuActions {
  /** Les choix du menu, à jour au moment de l'ouverture. */
  readonly entries: () => readonly MenuEntry[];
}

/** Branche le bouton « + Nouveau » sur le menu de création. */
export function connectNewContentMenu(
  button: HTMLButtonElement,
  actions: NewContentMenuActions,
): void {
  button.append(appIcon("chevron"));
  const openMenu = (viaKeyboard: boolean) => {
    const box = button.getBoundingClientRect();
    button.setAttribute("aria-expanded", "true");
    showContextMenu(box.left, box.bottom, actions.entries(), undefined, {
      // Au clavier, le focus entre dans le menu et revient au bouton à sa fermeture.
      focus: viaKeyboard,
      opener: button,
      onClose: () => button.setAttribute("aria-expanded", "false"),
    });
  };
  // Le clic qui ferme le menu (appui hors du menu) ne doit pas le rouvrir aussitôt.
  let wasOpen = false;
  button.addEventListener("pointerdown", () => {
    wasOpen = contextMenuOpen();
  });
  button.addEventListener("pointerleave", () => {
    wasOpen = false;
  });
  button.addEventListener("click", (event) => {
    if (wasOpen) wasOpen = false;
    // Entrée ou Espace sur le bouton : `detail` vaut 0, le menu se parcourt alors aux flèches.
    else openMenu(event.detail === 0);
  });
  button.addEventListener("keydown", (event) => {
    // Le menu ouvert gère lui-même les flèches.
    if (event.key !== "ArrowDown" || contextMenuOpen()) return;
    event.preventDefault();
    // Le menu qui vient de s'ouvrir n'a pas à recevoir lui-même cette flèche.
    event.stopPropagation();
    openMenu(true);
  });
}
