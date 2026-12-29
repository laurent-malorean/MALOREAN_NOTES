// La hauteur de la zone de saisie d'un cahier de recherche : elle suit son texte entre les deux bornes du style ; la
// poignée de hauteur, en haut de la zone, lui donne une hauteur choisie, gardée d'un lancement à l'autre. Le cahier garde
// toujours de quoi se lire : dans une fenêtre plus petite, la zone se réduit, et reprend sa hauteur avec la place.
import type { EditorView } from "@codemirror/view";
import { connectHeightHandle } from "../components/assembled/height-handle";
import { t } from "../i18n";
import type { KeptHeight } from "../state/kept-height";

/** Les lignes du cahier qui restent visibles au-dessus de la zone de saisie, si grande soit-elle. */
const READING_LINES = 5;
const SIZED = "entry-sized";
/** La hauteur que la mise en page laisse au champ, lue par le style. */
const ROOM = "--entry-room";

const heightOf = (element: Element) => element.getBoundingClientRect().height;

/** La hauteur que le champ peut prendre : l'éditeur, sans ses autres panneaux ni les lignes à lire. */
function roomFor(view: EditorView, field: HTMLElement): number {
  const panels = [...view.dom.querySelectorAll(":scope > .cm-panels")];
  const others = panels.reduce((sum, panel) => sum + heightOf(panel), 0) - heightOf(field);
  // La ligne du style : celle que l'éditeur mesure (`defaultLineHeight`) n'est pas encore connue quand la zone arrive.
  const line = Number.parseFloat(getComputedStyle(view.contentDOM).lineHeight);
  return heightOf(view.dom) - others - READING_LINES * line;
}

/** La zone de saisie dont on règle la hauteur. */
export interface EntryZone {
  /** La zone entière, qui reçoit la poignée en haut. */
  readonly area: HTMLElement;
  readonly field: HTMLElement;
  /** Remet la hauteur du champ à son texte. */
  fit(): void;
}

export interface EntryHeight {
  /** La hauteur est choisie à la main : le champ ne suit plus son texte. */
  sized(): boolean;
  /** La zone est à l'écran : elle se mesure, et prend la hauteur gardée. */
  mount(): void;
  /** La zone quitte l'écran. */
  destroy(): void;
}

/** Règle la hauteur de la zone de saisie ; sans `kept`, elle n'a pas de poignée et suit seulement son texte. */
export function entryHeight(
  view: EditorView,
  { area, field, fit }: EntryZone,
  kept: KeptHeight | undefined,
): EntryHeight {
  const setSized = (on: boolean) => field.classList.toggle(SIZED, on);
  const sized = () => field.classList.contains(SIZED);
  // Une colonne cachée n'a pas de hauteur : la place connue reste.
  const measure = () => {
    if (heightOf(view.dom) > 0) field.style.setProperty(ROOM, `${roomFor(view, field)}px`);
  };
  const observer = new ResizeObserver(measure);
  let disconnect: (() => void) | undefined;
  const connect = (height: KeptHeight) =>
    connectHeightHandle({
      label: t("cahier-de-recherche-entree-hauteur"),
      container: area,
      place: (handle) => area.prepend(handle),
      side: "below",
      zone: {
        fix: (pixels) => {
          setSized(true);
          field.style.height = `${pixels}px`;
        },
        release: () => {
          setSized(false);
          fit();
        },
        bounds: () => {
          const min = Number.parseFloat(getComputedStyle(field).minHeight);
          return { now: heightOf(field), min, max: Math.max(min, roomFor(view, field)) };
        },
      },
      kept: height,
    });
  return {
    sized,
    mount: () => {
      if (kept) disconnect = connect(kept);
      measure();
      observer.observe(view.scrollDOM);
    },
    destroy: () => {
      observer.disconnect();
      disconnect?.();
    },
  };
}
