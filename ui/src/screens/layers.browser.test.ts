import { afterEach, describe, expect, it } from "vitest";
import "../theme.css";
import "../style.css";
import "./agenda-12.css";
import "./crm.css";
import "./crm-action-window.css";
import "./search-window.css";
import "../components/base/tooltip.css";
import "../editor/links/link-menu.css";

// Les superpositions de l'interface (doc/developpement/design-system.md, § 2.3 bis) : chaque élément est posé sur
// la même zone que celui de la couche du dessous ; le pointeur doit atteindre celui de la couche du dessus.

const ZONE = { left: 40, top: 60, width: 200, height: 120 };

/** Pose un élément d'une classe donnée sur la zone de test (sauf `fullScreen` : il garde sa place, plein écran). */
function place(className: string, fullScreen = false): HTMLElement {
  const element = document.createElement("div");
  element.className = className;
  document.body.append(element);
  if (!fullScreen) {
    // Un élément de grille (la bande du haut) prend sa couche sans être positionné : ici, on le positionne.
    const position = getComputedStyle(element).position;
    Object.assign(element.style, {
      position: position === "static" ? "absolute" : position,
      left: `${ZONE.left}px`,
      top: `${ZONE.top}px`,
      width: `${ZONE.width}px`,
      height: `${ZONE.height}px`,
      right: "auto",
      bottom: "auto",
      transform: "none",
      maxHeight: "none",
    });
  }
  return element;
}

/** L'élément que le pointeur atteint au milieu de la zone. */
function hit(): Element | null {
  return document.elementFromPoint(ZONE.left + ZONE.width / 2, ZONE.top + ZONE.height / 2);
}

afterEach(() => document.body.replaceChildren());

describe("superpositions", () => {
  const MENUS = [
    "context-menu",
    "claude-account",
    "claude-settings-menu",
    "agenda-country-list",
    "link-menu",
  ];

  it.each(MENUS)("le menu %s s'affiche au-dessus de la fenêtre d'une action du CRM", (menu) => {
    place("crm-aw", true);
    const shown = place(menu);
    expect(hit()).toBe(shown);
  });

  it.each(MENUS)("le menu %s s'affiche au-dessus de la bande du haut", (menu) => {
    const shown = place(menu);
    place("window-bar");
    expect(hit()).toBe(shown);
  });

  it("la fenêtre de recherche s'affiche au-dessus de la bande du haut et de son fond assombri", () => {
    const win = place("search-window");
    place("window-bar");
    place("search-backdrop", true);
    expect(hit()).toBe(win);
  });

  it("la bande du haut reste au-dessus du fond assombri de la recherche (son champ reste utilisable)", () => {
    const strip = place("window-bar");
    place("search-backdrop", true);
    expect(hit()).toBe(strip);
  });

  it("un message passe au-dessus des menus, la bulle d'aide au-dessus des messages", () => {
    // Messages, image d'une fiche glissée et bulle d'aide laissent passer le pointeur : on compare leur couche.
    const layer = (className: string) => Number(getComputedStyle(place(className)).zIndex);
    expect(layer("status")).toBeGreaterThan(layer("context-menu"));
    expect(layer("crm-ghost")).toBe(layer("status"));
    expect(layer("help-tooltip")).toBeGreaterThan(layer("status"));
  });
});
