// Le bouton des annotations dans l'en-tête d'une colonne (`doc/specs/annotations.md`, § 2.2) : une bulle, qui masque
// ou montre le panneau des annotations (pour toutes les notes), et une pastille qui dit combien la note en a. Il n'est
// montré que pour une note annotable qu'on écrit. Son nom et sa bulle d'aide disent ce que fait le clic, avec le
// raccourci de la commande ; `aria-pressed` dit si le panneau est montré. La pastille n'est pas lue : le panneau, lui,
// est lu par les lecteurs d'écran.
import { iconButton } from "../components/base/button";
import { h } from "../components/base/element";
import { appIcon } from "../components/base/icon";
import { setHelp } from "../components/base/tooltip";
import { t } from "../i18n";
import { commandShortcut } from "../state/format-bar";
import "./annotations-button.css";

/** Ce que le bouton montre : caché, ou l'affichage du panneau et le nombre d'annotations de la note. */
export type AnnotationsButtonState =
  | { readonly available: false }
  | { readonly available: true; readonly shown: boolean; readonly count: number };

/** Le bouton, caché tant qu'on ne lui donne pas d'état. */
export function annotationsButton(): HTMLButtonElement {
  const button = iconButton(appIcon("annotate"), t("annotations-masquer"), {
    look: "icon",
    className: "column-annotations",
    shortcut: commandShortcut("toggle-annotations"),
  });
  const count = h("span", "column-annotations-count");
  count.setAttribute("aria-hidden", "true");
  count.hidden = true;
  button.append(count);
  button.hidden = true;
  return button;
}

/** Met le bouton dans l'état `state` : nom, bulle, `aria-pressed` et pastille (rien pour aucune annotation). */
export function showAnnotationsButton(
  button: HTMLButtonElement,
  state: AnnotationsButtonState,
): void {
  button.hidden = !state.available;
  if (!state.available) return;
  const name = state.shown ? t("annotations-masquer") : t("annotations-afficher");
  button.setAttribute("aria-label", name);
  setHelp(button, name, commandShortcut("toggle-annotations"));
  button.setAttribute("aria-pressed", String(state.shown));
  const count = button.querySelector<HTMLElement>(".column-annotations-count");
  if (count === null) return;
  count.hidden = state.count === 0;
  count.textContent = state.count === 0 ? "" : String(state.count);
}
