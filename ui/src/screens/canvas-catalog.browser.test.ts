import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { createBar, createControls } from "./canvas-controls";
import { alignMenu, canvasMenu, helpMenu, senseMenu } from "./canvas-menus";
import { createSelectionBar } from "./canvas-selection-bar";

const MENU_ACTIONS = new Proxy({}, { get: () => () => undefined }) as Parameters<
  typeof canvasMenu
>[0];
const CONTROL_ACTIONS = new Proxy({}, { get: () => () => undefined }) as Parameters<
  typeof createControls
>[0];

const BAR_ACTIONS = new Proxy({}, { get: () => () => undefined }) as Parameters<
  typeof createBar
>[0];

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Le vrai catalogue français, plus un anglais réduit à quelques textes du canvas. */
function translatedCatalog() {
  return {
    ...FRENCH,
    "/locales/en/commun.ftl": ["commun-defaire = Undo", "commun-supprimer = Delete"].join("\n"),
    "/locales/en/canvas.ftl": [
      "canvas-ajouter-note-espace = Add a workspace note",
      "canvas-creer-groupe = Create a group",
      "canvas-sens-simple = One-way",
      "canvas-commande-exporter-vide = Export as image (an empty canvas cannot be exported)",
      "canvas-aide-double-clic = Double-click the canvas: a text card.",
    ].join("\n"),
  };
}

const labels = (entries: readonly { label: string }[]) => entries.map((entry) => entry.label);

describe("le canvas lit ses textes dans le catalogue", () => {
  it("montre le français du catalogue, mot pour mot", () => {
    expect(labels(canvasMenu(MENU_ACTIONS, true))).toEqual([
      "Ajouter une note de l'espace de travail",
      "Ajouter un média de l'espace de travail",
      "Ajouter une page web",
      "Créer un groupe",
      "Aller à un groupe",
    ]);
    expect(labels(senseMenu(MENU_ACTIONS, null))).toEqual([
      "Non directionnel",
      "Unidirectionnel",
      "Bidirectionnel",
    ]);
    expect(labels(alignMenu(MENU_ACTIONS, 3)).at(-1)).toBe("Répartir l'espace vertical");
    expect(labels(helpMenu())[0]).toBe("Double-clic sur le canvas : une carte texte.");
    const controls = createControls(CONTROL_ACTIONS);
    controls.exportable(false);
    const titles = [...controls.element.querySelectorAll("button")].map((b) => b.title);
    expect(titles).toContain("Exporter en image (un canvas vide ne s'exporte pas)");
    expect(titles).toContain("Dézoomer");
    expect([...createBar(BAR_ACTIONS).querySelectorAll("button")].map((b) => b.title)).toEqual([
      "Ajouter une carte texte",
      "Ajouter une note de l'espace de travail",
      "Ajouter un média",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog(translatedCatalog());
    setLanguage("en");
    expect(labels(canvasMenu(MENU_ACTIONS, true))[0]).toBe("Add a workspace note");
    expect(labels(canvasMenu(MENU_ACTIONS, true))[3]).toBe("Create a group");
    expect(labels(canvasMenu(MENU_ACTIONS, true))[2]).toBe("Ajouter une page web");
    expect(labels(senseMenu(MENU_ACTIONS, null))[1]).toBe("One-way");
    expect(labels(helpMenu())[0]).toBe("Double-click the canvas: a text card.");
    const controls = createControls(CONTROL_ACTIONS);
    controls.exportable(false);
    const titles = [...controls.element.querySelectorAll("button")].map((b) => b.title);
    expect(titles).toContain("Undo");
    expect(titles).toContain("Export as image (an empty canvas cannot be exported)");
    const bar = createSelectionBar(
      { cards: 1, arrows: 0, sense: undefined, color: null, editable: false },
      new Proxy({}, { get: () => () => undefined }) as Parameters<typeof createSelectionBar>[1],
    );
    expect(bar?.querySelector("button")?.title).toBe("Delete");
  });
});
