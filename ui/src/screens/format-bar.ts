// Barre de mise en forme : les boutons de la bande du haut qui lancent les commandes de mise en
// forme et de copie sur la note de la colonne active, sans prendre le focus de l'éditeur.
import { t } from "../i18n";
import type { CommandId } from "../state/commands";
import { formatIcon } from "./format-icons";
import { MICROPHONE_COMMAND } from "./microphone";
import { FORMAT_BAR, commandShortcut, formatButtonName } from "../state/format-bar";
import { setHelp } from "./tooltip";

/** Pose les pilules de boutons dans la barre ; un clic lance la commande du bouton. */
export function buildFormatBar(bar: HTMLElement, run: (command: CommandId) => void): void {
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", t("ecriture-mise-en-forme"));
  // Le bouton enfoncé ne prend pas le focus : l'éditeur garde sa sélection et son curseur.
  bar.addEventListener("mousedown", (event) => event.preventDefault());
  bar.replaceChildren(
    ...FORMAT_BAR.map((buttons) => {
      const group = document.createElement("div");
      group.className = "format-group";
      group.setAttribute("role", "group");
      group.append(
        ...buttons.map(({ command, icon }) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "format-button";
          button.dataset.command = command;
          button.append(formatIcon(icon));
          button.setAttribute("aria-label", formatButtonName(command));
          setHelp(button, formatButtonName(command), commandShortcut(command));
          button.disabled = true;
          button.addEventListener("click", () => run(command));
          return button;
        }),
      );
      return group;
    }),
  );
}

/** Grise les boutons tant qu'aucune note n'est montrée dans la colonne active ; le micro dit lui-même pourquoi il est grisé. */
export function showNoteShown(bar: HTMLElement, shown: boolean): void {
  for (const button of bar.querySelectorAll<HTMLButtonElement>("button"))
    if (button.dataset.command !== MICROPHONE_COMMAND) button.disabled = !shown;
}
