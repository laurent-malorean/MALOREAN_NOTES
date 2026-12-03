// Canvas (fiche 0052, spécification § 14) : les boutons carrés. En bas, la barre de trois boutons ; au-dessus de la
// sélection, sa barre (supprimer, couleur, zoom sur la sélection, modifier, et le sens d'une flèche ou l'alignement de
// plusieurs cartes). Les contrôles de la vue (zoom, tout afficher, image, réglages, aide) sont dans la barre commune
// `view-controls.ts` (fiche 0133).
import { type CanvasIcon, canvasIcon } from "../components/base/canvas-icons";
import { t } from "../i18n";
import { createViewControls, type ViewControls } from "../components/assembled/view-controls";

/** Un bouton carré : une icône, un nom pour les lecteurs d'écran et l'infobulle. */
export function iconButton(
  icon: CanvasIcon,
  label: string,
  run: (event: MouseEvent) => void,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "canvas-button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.append(canvasIcon(icon));
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    run(event);
  });
  button.addEventListener("pointerdown", (event) => event.stopPropagation());
  return button;
}

export interface CanvasControlActions {
  readonly zoomOut: () => void;
  readonly zoomIn: () => void;
  readonly fitAll: () => void;
  readonly resetZoom: () => void;
  readonly exportImage: () => void;
  /** Ouvre le menu des réglages sous le bouton `at`. */
  readonly settings: (at: HTMLElement) => void;
  /** Ouvre l'aide (la liste des raccourcis) sous le bouton `at`. */
  readonly help: (at: HTMLElement) => void;
}

/** La barre de contrôles de la vue du canvas : la barre commune, avec ses deux boutons propres (réglages, rétablir le zoom) et son aide. */
export function createCanvasControls(actions: CanvasControlActions): ViewControls {
  return createViewControls({
    ...{ zoomOut: actions.zoomOut, zoomIn: actions.zoomIn, fitAll: actions.fitAll },
    exportImage: actions.exportImage,
    exportDisabledLabel: t("canvas-commande-exporter-vide"),
    extras: [
      { icon: "settings", label: t("canvas-commande-reglages"), run: actions.settings },
      { icon: "reset-zoom", label: t("canvas-commande-retablir-zoom"), run: actions.resetZoom },
    ],
    help: actions.help,
  });
}

export interface BarActions {
  /** Ajoute une carte : au centre de la vue pour un clic, à `at` (point de l'écran) pour un bouton glissé. */
  readonly addText: (at: { x: number; y: number } | null) => void;
  readonly addNote: (at: { x: number; y: number } | null) => void;
  readonly addMedia: (at: { x: number; y: number } | null) => void;
}

/** Plus loin que cela (pixels), un appui sur un bouton de la barre qui bouge est un glissement vers le canvas. */
const BAR_DRAG = 8;

/** Un bouton de la barre : un clic ajoute la carte au centre de la vue, un glissement la dépose où on relâche. */
function barButton(
  icon: CanvasIcon,
  label: string,
  add: (at: { x: number; y: number } | null) => void,
): HTMLButtonElement {
  const button = iconButton(icon, label, () => add(null));
  button.addEventListener("pointerdown", (down) => {
    window.addEventListener(
      "pointerup",
      (up) => {
        if (button.contains(up.target as Node)) return;
        if (Math.hypot(up.clientX - down.clientX, up.clientY - down.clientY) > BAR_DRAG)
          add({ x: up.clientX, y: up.clientY });
      },
      { once: true },
    );
  });
  return button;
}

/** La barre du bas : le fichier vierge (carte texte), le document (note), l'image (média). */
export function createBar(actions: BarActions): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "canvas-bar";
  bar.append(
    barButton("new-card", t("canvas-barre-carte-texte"), actions.addText),
    barButton("note", t("canvas-ajouter-note-espace"), actions.addNote),
    barButton("image", t("canvas-barre-media"), actions.addMedia),
  );
  return bar;
}
