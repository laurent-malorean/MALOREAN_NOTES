// Sélecteur d'espace de travail : le nom de l'espace ouvert (avec sa pastille), en tête de la barre latérale ;
// un clic ouvre le menu des espaces de travail, sous lui.
import { type MenuEntry, showContextMenu } from "../components/assembled/context-menu";

/** Branche le sélecteur : `entries` donne le menu à chaque clic, `error` reçoit un échec. */
export function connectWorkspaceSwitcher(
  button: HTMLButtonElement,
  entries: () => Promise<readonly MenuEntry[]>,
  error: (reason: unknown) => void,
): void {
  button.addEventListener("click", () => {
    const box = button.getBoundingClientRect();
    entries()
      .then((list) =>
        showContextMenu(box.left, box.bottom, list, undefined, { focus: true, opener: button }),
      )
      .catch(error);
  });
}
