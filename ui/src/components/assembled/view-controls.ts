// Barre de contrôles de la vue (fiche 0133) : la même barre d'outils, en bas à droite, pour toutes les vues graphiques
// (carte mentale, canvas, vues à venir). De gauche à droite : zoom arrière, niveau de zoom (lecture seule), zoom avant,
// un séparateur, tout afficher, exporter en image, les boutons propres à la vue, puis, après un séparateur, l'aide de la
// vue si elle en a une. Elle reçoit les actions et le niveau de zoom ; elle ne connaît aucune vue.
import { t } from "../../i18n";
import { percentText } from "../../i18n/dates";
import { type CanvasIcon, canvasIcon } from "../base/canvas-icons";
import "./view-controls.css";

/** Un bouton que seule la vue a (les réglages du canvas, par exemple) ; `run` reçoit le bouton cliqué. */
export interface ViewControlsExtra {
  readonly icon: CanvasIcon;
  readonly label: string;
  readonly run: (at: HTMLElement) => void;
}

export interface ViewControlsOptions {
  readonly zoomOut: () => void;
  readonly zoomIn: () => void;
  readonly fitAll: () => void;
  readonly exportImage: () => void;
  /** Les boutons propres à la vue, après « Exporter en image ». */
  readonly extras?: readonly ViewControlsExtra[];
  /** L'aide de la vue, ouverte depuis le bouton ; sans elle, la barre n'a pas de bouton d'aide. */
  readonly help?: (at: HTMLElement) => void;
  /** L'infobulle de « Exporter en image » quand la vue n'a rien à exporter (`exportable(false)`). */
  readonly exportDisabledLabel?: string;
}

export interface ViewControls {
  readonly element: HTMLElement;
  /** Le niveau de zoom de la vue : l'échelle (1 pour 100 %), à redonner à chaque changement. */
  zoom(scale: number): void;
  /** Grise « Exporter en image » quand la vue n'a rien à exporter. */
  exportable(canExport: boolean): void;
}

function iconButton(icon: CanvasIcon, label: string, run: (at: HTMLElement) => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "view-controls-button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.tabIndex = -1;
  button.append(canvasIcon(icon));
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    run(button);
  });
  button.addEventListener("pointerdown", (event) => event.stopPropagation());
  return button;
}

function separator(): HTMLElement {
  const line = document.createElement("span");
  line.className = "view-controls-separator";
  line.setAttribute("role", "separator");
  return line;
}

/** Un seul bouton est dans l'ordre de tabulation ; les flèches, Début et Fin passent d'un bouton actif à l'autre. */
function roving(bar: HTMLElement, buttons: readonly HTMLButtonElement[]) {
  const enabled = () => buttons.filter((b) => !b.disabled);
  const stop = (chosen: HTMLButtonElement | undefined) => {
    for (const b of buttons) b.tabIndex = b === chosen ? 0 : -1;
  };
  const current = () => buttons.find((b) => b.tabIndex === 0);
  const refresh = () => {
    const now = current();
    stop(now !== undefined && !now.disabled ? now : enabled()[0]);
  };
  const go = (to: HTMLButtonElement | undefined) => {
    stop(to);
    to?.focus();
  };
  bar.addEventListener("focusin", (event) => {
    const target = event.target as HTMLButtonElement;
    if (buttons.includes(target)) stop(target);
  });
  bar.addEventListener("keydown", (event) => {
    const list = enabled();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const moves: Record<string, HTMLButtonElement | undefined> = {
      ArrowRight: list[(at + 1) % list.length],
      ArrowLeft: list[(at - 1 + list.length) % list.length],
      Home: list[0],
      End: list.at(-1),
    };
    if (at === -1 || !(event.key in moves)) return;
    event.preventDefault();
    go(moves[event.key]);
  });
  refresh();
  return refresh;
}

export function createViewControls(options: ViewControlsOptions): ViewControls {
  const element = document.createElement("div");
  element.className = "view-controls";
  element.setAttribute("role", "toolbar");
  element.setAttribute("aria-orientation", "horizontal");
  element.setAttribute("aria-label", t("commun-controles-de-la-vue"));

  const level = document.createElement("output");
  level.className = "view-controls-zoom";
  level.setAttribute("aria-live", "off");
  level.title = t("commun-niveau-de-zoom");
  level.setAttribute("aria-label", t("commun-niveau-de-zoom"));
  level.textContent = percentText(1);

  const exportLabel = t("commun-exporter-en-image");
  const zoomOut = iconButton("zoom-out", t("commun-zoom-arriere"), options.zoomOut);
  const zoomIn = iconButton("zoom-in", t("commun-zoom-avant"), options.zoomIn);
  const fit = iconButton("fit", t("commun-tout-afficher"), options.fitAll);
  const image = iconButton("export", exportLabel, options.exportImage);
  const extras = (options.extras ?? []).map((e) => iconButton(e.icon, e.label, e.run));
  const help = options.help && iconButton("help", t("commun-aide"), options.help);
  const buttons = [zoomOut, zoomIn, fit, image, ...extras, ...(help ? [help] : [])];

  element.append(zoomOut, level, zoomIn, separator(), fit, image, ...extras);
  if (help) element.append(separator(), help);
  const refresh = roving(element, buttons);

  return {
    element,
    zoom: (scale) => {
      level.textContent = percentText(scale);
    },
    exportable: (canExport) => {
      image.disabled = !canExport;
      image.title = canExport ? exportLabel : (options.exportDisabledLabel ?? exportLabel);
      refresh();
    },
  };
}
