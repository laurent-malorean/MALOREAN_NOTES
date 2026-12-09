// Bord des panneaux : la liste des dossiers et celle des notes changent de largeur quand on tire
// leur bord droit, la colonne Claude Code quand on tire son bord gauche ; un double-clic rend la
// largeur par défaut. Au clavier (fiche 0164), le bord est un séparateur réglable atteint par Tab : les
// flèches gauche et droite le déplacent de 16 pixels, Début et Fin mettent la largeur à son minimum et
// à son maximum, et il annonce sa largeur. Le minimum et le maximum
// sont ceux du thème, appliqués par la grille de la fenêtre : la largeur gardée est celle qu'elle
// a vraiment prise, pour que le bord reparte aussitôt quand le pointeur revient.
import { t } from "../../i18n";
import { reachable } from "../base/reachable";
import type { PreferenceStorage } from "../../state/focus-preference";
import {
  forgetPanelWidth,
  loadPanelWidth,
  type Panel,
  savePanelWidth,
} from "../../state/panel-width";

/**
 * Chaque panneau : son élément dans la fenêtre, la variable du thème de sa largeur, son nom, et
 * le sens de son bord : 1 s'il est à droite (tiré vers la droite, le panneau s'élargit), -1 s'il
 * est à gauche.
 */
const PANELS: readonly {
  panel: Panel;
  selector: string;
  variable: string;
  label: () => string;
  side: 1 | -1;
}[] = [
  {
    panel: "folders",
    selector: ".folders",
    variable: "--folders-width",
    label: () => t("fenetre-largeur-dossiers"),
    side: 1,
  },
  {
    panel: "notes",
    selector: ".notes-panel",
    variable: "--notes-panel-width",
    label: () => t("fenetre-largeur-notes"),
    side: 1,
  },
  {
    panel: "claude",
    selector: ".claude-column:not(.codex-column)",
    variable: "--claude-column-width",
    label: () => t("fenetre-largeur-claude"),
    side: -1,
  },
  {
    panel: "codex",
    selector: ".codex-column",
    variable: "--codex-column-width",
    label: () => t("fenetre-largeur-codex"),
    side: -1,
  },
];

/** Le pas d'une flèche du clavier, en pixels. */
const KEY_STEP = 16;

/** Une largeur que la grille ne laisse jamais atteindre : demandée, elle donne le minimum (0) ou le maximum. */
const BEYOND = 100_000;

/** Ce que le bord d'un panneau règle : la largeur montrée, demandée, ou essayée sans rien changer. */
interface Sizing {
  readonly shown: () => number;
  /** La largeur demandée, ramenée par la grille entre le minimum et le maximum : celle prise. */
  readonly resize: (width: number) => number;
  /** La largeur que donnerait la demande, sans rien changer à ce qui est posé. */
  readonly probe: (width: number) => number;
}

/** Le bord au clavier : séparateur réglable qui annonce sa largeur ; flèches, Début et Fin la changent. */
function connectKeyboard(
  edge: HTMLElement,
  sizing: Sizing,
  side: 1 | -1,
  save: (width: number) => void,
) {
  const announce = () => {
    const now = Math.round(sizing.shown());
    edge.setAttribute("aria-valuenow", String(now));
    edge.setAttribute("aria-valuetext", t("fenetre-largeur-valeur", { pixels: now }));
    edge.setAttribute("aria-valuemin", String(sizing.probe(0)));
    edge.setAttribute("aria-valuemax", String(sizing.probe(BEYOND)));
  };
  edge.addEventListener("focus", announce);
  edge.addEventListener("keydown", (event) => {
    const from = sizing.shown();
    const wanted = {
      ArrowRight: from + side * KEY_STEP,
      ArrowLeft: from - side * KEY_STEP,
      Home: 0,
      End: BEYOND,
    }[event.key];
    if (wanted === undefined) return;
    event.preventDefault();
    save(sizing.resize(wanted));
    announce();
  });
}

/** Pose un bord sur chaque panneau de `mainArea`, aux largeurs gardées dans `storage`. */
export function connectPanelEdges(mainArea: HTMLElement, storage: PreferenceStorage): void {
  for (const { panel, selector, variable, label, side } of PANELS) {
    const element = mainArea.querySelector(selector) as HTMLElement;
    const setWidth = (width: number) => mainArea.style.setProperty(variable, `${width}px`);
    const shown = () => element.getBoundingClientRect().width;
    const resize = (width: number) => {
      setWidth(width);
      setWidth(shown());
      return shown();
    };
    const probe = (width: number) => {
      const posed = mainArea.style.getPropertyValue(variable);
      setWidth(width);
      const taken = shown();
      if (posed === "") mainArea.style.removeProperty(variable);
      else mainArea.style.setProperty(variable, posed);
      return Math.round(taken);
    };
    const stored = loadPanelWidth(storage, panel);
    if (stored !== null) setWidth(stored);

    const edge = reachable(document.createElement("div"));
    edge.className = "panel-edge";
    edge.setAttribute("role", "separator");
    edge.setAttribute("aria-orientation", "vertical");
    edge.setAttribute("aria-label", label());
    edge.title = t("fenetre-bord-aide");
    connectKeyboard(edge, { shown, resize, probe }, side, (width) =>
      savePanelWidth(storage, panel, width),
    );
    // Le bord suit le pointeur depuis là où on l'a pris : un simple clic ne change rien.
    edge.addEventListener("pointerdown", (start) => {
      start.preventDefault();
      mainArea.classList.add("resizing");
      const from = shown();
      const follow = (x: number) => resize(from + side * (x - start.clientX));
      const move = (event: PointerEvent) => void follow(event.clientX);
      const stop = (event: PointerEvent) => {
        document.removeEventListener("pointermove", move);
        mainArea.classList.remove("resizing");
        if (event.clientX !== start.clientX) savePanelWidth(storage, panel, follow(event.clientX));
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", stop, { once: true });
    });
    edge.addEventListener("dblclick", () => {
      mainArea.style.removeProperty(variable);
      forgetPanelWidth(storage, panel);
    });
    element.append(edge);
  }
}
