// Carte mentale (fiche 0050, spécification § 7.1) : la zone où l'on tape le texte d'un nœud (titre, puis détail).
import { t } from "../i18n";
import type { Box } from "../state/mind-map-layout";

/** La zone de saisie du texte `value` ; ses clics ne remontent pas à la carte. */
export function inputOf(value: string): HTMLTextAreaElement {
  const area = document.createElement("textarea");
  area.className = "mind-map-input";
  area.value = value;
  area.setAttribute("aria-label", t("carte-mentale-texte-noeud"));
  area.addEventListener("pointerdown", (event) => event.stopPropagation());
  area.addEventListener("dblclick", (event) => event.stopPropagation());
  return area;
}

/** La zone posée sur la place du nœud `box`, au moins aussi grande que lui. */
export function placedInput(area: HTMLTextAreaElement, box: Box | undefined): HTMLTextAreaElement {
  area.style.left = `${box?.x ?? 0}px`;
  area.style.top = `${box?.y ?? 0}px`;
  area.style.minWidth = `${box?.width ?? 0}px`;
  area.style.minHeight = `${box?.height ?? 0}px`;
  return area;
}
