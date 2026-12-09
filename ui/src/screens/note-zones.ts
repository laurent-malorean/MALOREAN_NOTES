// La colonne à deux zones (`doc/developpement/design-system.md` § 5.6) : l'enveloppe, puis la zone du texte et celle du
// panneau des annotations, côte à côte à partir de 36 rem de largeur d'enveloppe, le panneau en bande dessous en deçà.
import "./note-zones.css";

/** La largeur d'enveloppe, en rem, à partir de laquelle le panneau passe à droite du texte (validée le 08/12/2026). */
export const SIDE_BY_SIDE_FROM_REM = 36;

/** La classe de l'enveloppe quand le panneau est à droite du texte ; sans elle, il est en bande dessous. */
export const SIDE_BY_SIDE_CLASS = "side-by-side";

/**
 * L'enveloppe, puis la zone du texte et celle du panneau, cachée ; le panneau vient après le texte, donc Tab y passe
 * depuis le texte. La bascule suit la largeur de l'enveloppe par un `ResizeObserver`, pas par une règle `@container` :
 * un conteneur de requêtes autour de l'éditeur fait reprendre à WebKit, à la mise en page qui suit un défilement, une
 * hauteur de défilement périmée (un saut au bas d'une note longue s'arrêtait vers les deux tiers du texte). Le
 * changement de classe ne déplace aucun élément : rien ne perd son focus ni son défilement.
 */
export function noteZones(): { body: HTMLElement; text: HTMLElement; annotations: HTMLElement } {
  const body = document.createElement("div");
  body.className = "note-body";
  const zones = document.createElement("div");
  zones.className = "note-zones";
  const text = document.createElement("div");
  text.className = "note-text";
  const annotations = document.createElement("div");
  annotations.className = "annotations-zone";
  annotations.hidden = true;
  zones.append(text, annotations);
  body.append(zones);
  new ResizeObserver(() => placePanel(body)).observe(body);
  return { body, text, annotations };
}

/** Met le panneau à droite du texte si l'enveloppe a au moins 36 rem de large, en bande dessous sinon. */
function placePanel(body: HTMLElement): void {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  body.classList.toggle(SIDE_BY_SIDE_CLASS, body.clientWidth >= SIDE_BY_SIDE_FROM_REM * rem);
}
