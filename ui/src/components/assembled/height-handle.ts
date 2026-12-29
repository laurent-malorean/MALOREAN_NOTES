// Poignée de hauteur (`doc/developpement/design-system.md` § 4.2) : une ligne entre deux zones, avec un repère centré,
// qui se tire à la souris ou se règle au clavier pour partager la hauteur ; un double-clic rend la hauteur par défaut.
// La hauteur choisie est gardée. Ce que la hauteur change et ses bornes viennent de l'écran (`HeightZone`) : arborescence
// des dossiers, zone du message des colonnes Claude Code et Codex, zone de saisie d'un cahier de recherche.
import { t } from "../../i18n";
import type { KeptHeight } from "../../state/kept-height";
import "./height-handle.css";

/** La zone dont la poignée règle la hauteur. */
export interface HeightZone {
  /** Lui donne cette hauteur, en pixels. */
  fix(height: number): void;
  /** Lui rend sa hauteur par défaut. */
  release(): void;
  /** Sa hauteur, et les bornes entre lesquelles la mise en page la laisse aller. */
  bounds(): { readonly now: number; readonly min: number; readonly max: number };
}

export interface HeightHandleOptions {
  /** Nom lu par les lecteurs d'écran. */
  readonly label: string;
  readonly className?: string;
  /** Ce qui contient la poignée et ses zones : curseur et sélection de texte pendant le glissement. */
  readonly container: HTMLElement;
  /** Pose la poignée à sa place, avant qu'elle mesure. */
  readonly place: (handle: HTMLElement) => void;
  /** La zone réglée est au-dessus de la poignée, ou au-dessous (elle grandit alors vers le haut). */
  readonly side: "above" | "below";
  readonly zone: HeightZone;
  readonly kept: KeptHeight;
}

/** Le pas des flèches du clavier, en pixels. */
const KEY_STEP = 16;
const RESIZING = "resizing-height";

function createHandle({ label, className }: HeightHandleOptions): HTMLElement {
  const handle = document.createElement("div");
  handle.className = `height-handle ${className ?? ""}`.trim();
  handle.tabIndex = 0;
  handle.setAttribute("role", "separator");
  handle.setAttribute("aria-orientation", "horizontal");
  handle.setAttribute("aria-label", label);
  handle.title = t("commun-hauteur-aide");
  return handle;
}

/**
 * Pose une poignée de hauteur ; la zone prend la hauteur gardée, s'il y en a une. Rend de quoi la débrancher de la
 * fenêtre, pour une zone qui quitte l'écran avant elle.
 */
export function connectHeightHandle(options: HeightHandleOptions): () => void {
  const { container, zone, kept } = options;
  const down = options.side === "above" ? 1 : -1;
  const handle = createHandle(options);
  options.place(handle);

  /** Dit la hauteur, son minimum et son maximum aux lecteurs d'écran. */
  const describe = () => {
    const { now, min, max } = zone.bounds();
    handle.setAttribute("aria-valuenow", String(Math.round(now)));
    handle.setAttribute("aria-valuemin", String(Math.round(min)));
    handle.setAttribute("aria-valuemax", String(Math.round(max)));
  };
  /** Donne à la zone cette hauteur, ramenée entre ses bornes ; rend celle qu'elle prend. */
  const resize = (height: number) => {
    const { min, max } = zone.bounds();
    const clamped = Math.min(max, Math.max(min, height));
    zone.fix(clamped);
    describe();
    return clamped;
  };

  const stored = kept.load();
  if (stored !== null) zone.fix(stored);
  describe();
  handle.addEventListener("focus", describe);
  handle.addEventListener("pointerenter", describe);
  window.addEventListener("resize", describe);

  // La poignée suit le pointeur depuis là où on l'a prise : un simple clic ne change rien.
  handle.addEventListener("pointerdown", (start) => {
    start.preventDefault();
    container.classList.add(RESIZING);
    const from = zone.bounds().now;
    const follow = (y: number) => resize(from + down * (y - start.clientY));
    const move = (event: PointerEvent) => void follow(event.clientY);
    const stop = (event: PointerEvent) => {
      document.removeEventListener("pointermove", move);
      container.classList.remove(RESIZING);
      if (event.clientY !== start.clientY) kept.save(follow(event.clientY));
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", stop, { once: true });
  });
  handle.addEventListener("dblclick", () => {
    zone.release();
    kept.forget();
    describe();
  });
  handle.addEventListener("keydown", (event) => {
    const { now, min, max } = zone.bounds();
    const targets = new Map([
      ["ArrowUp", now - down * KEY_STEP],
      ["ArrowDown", now + down * KEY_STEP],
      ["Home", min],
      ["End", max],
    ]);
    const target = targets.get(event.key);
    if (target === undefined) return;
    event.preventDefault();
    kept.save(resize(target));
  });
  return () => window.removeEventListener("resize", describe);
}
