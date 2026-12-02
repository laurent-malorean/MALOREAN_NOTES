// Lecteur de PDF (fiche 0145) : les calculs du zoom et de la page montrée, sans toucher à l'écran.

/** Le choix de zoom : « automatique », « ajusté à la largeur », ou une échelle fixe (1 pour 100 %). */
export type ZoomChoice = "auto" | "width" | number;

/** Les échelles proposées dans la liste, et franchies par − et + (50 % à 200 %). */
export const ZOOM_STEPS: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2];
/** Le plus petit et le plus grand zoom proposés. */
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2;
/** Le zoom automatique ajuste la page à la largeur sans dépasser 125 % : une page étroite n'est pas agrandie à l'excès. */
export const AUTO_ZOOM_MAX = 1.25;
/** Le zoom ajusté à la largeur ne descend pas sous 10 % : un lecteur très étroit ne rend pas des pages invisibles. */
export const MIN_FIT_ZOOM = 0.1;
/** Deux échelles plus proches que cela sont la même (les arrondis de la mise en page). */
const SAME_ZOOM = 0.001;

/** L'échelle que donne ce choix pour des pages dont la plus large fait `pageWidth` à 100 %, dans `availableWidth` pixels. */
export function effectiveZoom(
  choice: ZoomChoice,
  pageWidth: number,
  availableWidth: number,
): number {
  if (typeof choice === "number") return choice;
  const fit = Math.max(MIN_FIT_ZOOM, availableWidth / pageWidth);
  return choice === "width" ? fit : Math.min(fit, AUTO_ZOOM_MAX);
}

/** L'échelle proposée juste au-dessus (`direction` 1) ou juste en dessous (−1) de `current` ; les bornes restent les bornes. */
export function steppedZoom(current: number, direction: 1 | -1): number {
  if (direction === 1) return ZOOM_STEPS.find((step) => step > current + SAME_ZOOM) ?? MAX_ZOOM;
  return [...ZOOM_STEPS].reverse().find((step) => step < current - SAME_ZOOM) ?? MIN_ZOOM;
}

/** Une page posée dans la zone qui défile : où elle commence et sa hauteur. */
export interface PagePlace {
  readonly top: number;
  readonly height: number;
}

/**
 * La page montrée : celle dont la plus grande partie est visible dans la zone qui défile (la première si deux
 * pages sont également visibles). Les pages sont numérotées à partir de 1.
 */
export function shownPage(
  places: readonly PagePlace[],
  scrollTop: number,
  viewHeight: number,
): number {
  const end = scrollTop + viewHeight;
  let best = 1;
  let bestVisible = Number.NEGATIVE_INFINITY;
  places.forEach(({ top, height }, index) => {
    const visible = Math.min(top + height, end) - Math.max(top, scrollTop);
    if (visible > bestVisible) {
      best = index + 1;
      bestVisible = visible;
    }
  });
  return best;
}

/** Le numéro tapé, ramené entre 1 et `count` ; `null` si ce n'est pas un nombre entier. */
export function typedPage(text: string, count: number): number | null {
  const number = Number.parseInt(text.trim(), 10);
  if (!/^\s*\d+\s*$/.test(text)) return null;
  return Math.min(Math.max(number, 1), count);
}

/** Au-delà, WebKit refuse de dessiner un canvas : la surface d'une page ne dépasse pas 16 millions de pixels d'écran. */
export const MAX_CANVAS_PIXELS = 16_000_000;

/** Les pixels d'écran par pixel de page : celui de l'écran (2 sur un écran Retina), réduit si la page serait trop grande. */
export function pixelRatio(screenRatio: number, pageWidth: number, pageHeight: number): number {
  const room = Math.sqrt(MAX_CANVAS_PIXELS / (pageWidth * pageHeight));
  return Math.min(screenRatio, room);
}
