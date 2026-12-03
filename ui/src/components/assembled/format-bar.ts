// Barre de mise en forme (fiche 0138) : sous les onglets de chaque colonne, les boutons qui lancent les commandes de
// mise en forme et de copie sur la note de la colonne active, sans prendre le focus de l'éditeur, et la mention
// d'enregistrement à droite.
import { t } from "../../i18n";
import type { CommandId } from "../../state/commands";
import { formatIcon } from "../base/icon";
import {
  FORMAT_BAR,
  MICROPHONE_COMMAND,
  commandShortcut,
  formatButtonName,
} from "../../state/format-bar";
import { iconButton } from "../base/button";

/**
 * Un micro de la saisie vocale hors de la barre (en-tête d'une colonne, panneau du CRM, entrée de cahier de
 * recherche) : un bouton de la barre de mise en forme, nommé et dessiné comme le sien, grisé jusqu'à ce que
 * l'application le règle (`app/voice-input.ts`).
 */
export function microphoneButton(className: string): HTMLButtonElement {
  const button = iconButton(formatIcon("microphone"), formatButtonName(MICROPHONE_COMMAND), {
    className: `format-button ${className}`,
    disabled: true,
  });
  return button;
}

/** Pose les groupes de boutons et la mention d'enregistrement dans la barre ; un clic lance la commande du bouton. */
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
          const button = iconButton(formatIcon(icon), formatButtonName(command), {
            className: "format-button",
            shortcut: commandShortcut(command),
            // Le micro dit lui-même pourquoi il est grisé : la saisie vocale le règle.
            disabled: command === MICROPHONE_COMMAND,
          });
          button.dataset.command = command;
          button.addEventListener("click", () => run(command));
          return button;
        }),
      );
      return group;
    }),
    savedMention(),
  );
}

/** La mention d'enregistrement : deux textes, dont la zone principale (`data-saving`) montre l'un ou l'autre. */
function savedMention(): HTMLElement {
  const mention = document.createElement("span");
  mention.className = "format-saved";
  mention.setAttribute("aria-live", "polite");
  const saved = document.createElement("span");
  saved.dataset.state = "saved";
  saved.textContent = t("ecriture-enregistre");
  const saving = document.createElement("span");
  saving.dataset.state = "saving";
  saving.textContent = t("ecriture-enregistrement");
  mention.append(saved, saving);
  return mention;
}
