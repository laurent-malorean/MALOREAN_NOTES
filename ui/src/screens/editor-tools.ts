// Outils posés sur l'éditeur : le bloc d'icônes du mode focus, du plan, du mode machine à écrire,
// du plein écran et de Claude (le bouton des panneaux latéraux est dans la bande du haut). Un bouton n'a pas de texte : son nom (qui change
// avec son état) est dans son nom accessible et sa bulle d'aide.
import type { FocusUnit } from "../editor/focus/focus-range";
import type { Typewriter } from "../editor/writing/typewriter";
import { t } from "../i18n";
import type { CommandId } from "../state/commands";
import { DISPLAY_TOOLS, commandShortcut } from "../state/format-bar";
import { formatIcon } from "./format-icons";
import { setHelp } from "./tooltip";

/** Donne au bouton son nom du moment : nom accessible, et bulle d'aide avec le raccourci de sa commande. */
function nameTool(button: HTMLElement, label: string, command: CommandId): void {
  button.setAttribute("aria-label", label);
  setHelp(button, label, commandShortcut(command));
}

/** Pose dans le bloc les cinq boutons-icônes, dans l'ordre ; chacun garde le `data-<clé>` que la fenêtre cherche. */
export function buildDisplayTools(group: HTMLElement): void {
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", t("commun-affichage"));
  group.replaceChildren(
    ...DISPLAY_TOOLS.map(({ key, label, command, icon }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "format-button";
      button.setAttribute(`data-${key}`, "");
      button.setAttribute("aria-pressed", "false");
      button.append(formatIcon(icon));
      nameTool(button, label, command);
      return button;
    }),
  );
}

const FOCUS_LABELS: Readonly<Record<FocusUnit, () => string>> = {
  sentence: () => t("ecriture-focus-phrase"),
  paragraph: () => t("ecriture-focus-paragraphe"),
};

/** Le bouton dit le mode focus en cours. */
export function showFocusUnit(button: HTMLElement, unit: FocusUnit | null): void {
  nameTool(button, unit ? FOCUS_LABELS[unit]() : t("ecriture-focus"), "toggle-focus");
  button.setAttribute("aria-pressed", String(unit !== null));
}

/** Le bouton dit si la fenêtre est en plein écran ; la disposition, elle, ne change pas. */
export function showFullScreen(button: HTMLElement, on: boolean): void {
  nameTool(
    button,
    on ? t("ecriture-plein-ecran-quitter") : t("commun-plein-ecran"),
    "toggle-full-screen",
  );
  button.replaceChildren(formatIcon(on ? "full-screen-exit" : "full-screen"));
  button.setAttribute("aria-pressed", String(on));
}

/** Le plan est-il affiché à droite du texte ? */
export type OutlineDisplay = "shown" | "hidden";

/**
 * Montre ou cache le plan ; le texte lui laisse la place. Le plan reste affiché en plein écran
 * s'il l'était : il sert à se déplacer dans le texte.
 */
export function showOutline(
  area: HTMLElement,
  outline: HTMLElement,
  button: HTMLElement,
  display: OutlineDisplay,
): void {
  outline.hidden = display === "hidden";
  area.classList.toggle("outline-open", display === "shown");
  button.setAttribute("aria-pressed", String(display === "shown"));
}

/** Le bouton dit si le mode machine à écrire est en marche. */
export function showTypewriter(button: HTMLElement, mode: Typewriter): void {
  button.setAttribute("aria-pressed", String(mode === "on"));
}
