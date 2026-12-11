import { describe, expect, it } from "vitest";
import { NEW_CONTENT_MENU } from "../../state/new-content-menu";
import { FORMAT_BAR } from "../../state/format-bar";
import {
  APP_ICONS,
  appIcon,
  CANVAS_ICON_PATHS,
  CANVAS_ICONS,
  canvasIcon,
  FORMAT_ICON_PATHS,
  formatIcon,
} from "./icon";

const shape = (svg: SVGElement) =>
  [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")).join("|");

describe("jeu d'icônes de l'application", () => {
  it("chaque dessin est décoratif, à trait fin de la couleur du texte", () => {
    for (const icon of APP_ICONS) {
      const svg = appIcon(icon);
      expect(svg.querySelectorAll("path").length).toBeGreaterThan(0);
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.getAttribute("focusable")).toBe("false");
      expect(svg.getAttribute("fill")).toBe("none");
      expect(svg.getAttribute("stroke")).toBe("currentColor");
      expect(svg.getAttribute("stroke-linecap")).toBe("round");
      expect(svg.getAttribute("stroke-linejoin")).toBe("round");
      expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    }
  });

  it("les dessins sont tous différents (aucun doublon dans le jeu)", () => {
    const shapes = APP_ICONS.map((icon) => shape(appIcon(icon)));
    expect(new Set(shapes).size).toBe(APP_ICONS.length);
  });

  it("contient les sept contenus du menu de création, le chevron et les dessins des menus", () => {
    for (const { icon } of NEW_CONTENT_MENU) expect(APP_ICONS).toContain(icon);
    expect(APP_ICONS).toContain("chevron");
    expect(APP_ICONS.length).toBe(67);
    expect(APP_ICONS).toContain("in-out");
    expect(APP_ICONS).toContain("inbox");
    expect(APP_ICONS).toContain("pdf");
    expect(APP_ICONS).toContain("cut");
    expect(APP_ICONS).toContain("codex");
  });

  it("a les six dessins des catégories des réglages, dont les rayons de Claude et ceux repris de la barre et du canvas", () => {
    for (const icon of ["palette", "microphone", "star", "claude", "search", "plug"] as const)
      expect(APP_ICONS).toContain(icon);
    expect(shape(appIcon("palette"))).toBe(CANVAS_ICON_PATHS.palette.join("|"));
    expect(shape(appIcon("microphone"))).toBe(FORMAT_ICON_PATHS.microphone.join("|"));
    expect(appIcon("claude").querySelectorAll("path")).toHaveLength(12);
  });

  it("a le dessin d'« Annoter » : une bulle de dialogue (queue en bas à gauche) et une ligne de texte", () => {
    expect(APP_ICONS).toContain("annotate");
    expect(shape(appIcon("annotate"))).toBe("M4 5h16v11H9l-5 4z|M8 10.5h8");
  });

  it("a deux dessins pour le bouton des panneaux latéraux : panneau plein (montrés), panneau vide (cachés)", () => {
    expect(APP_ICONS).toContain("side-panels-shown");
    expect(APP_ICONS).toContain("side-panels-hidden");
  });

  it("reprend sans les redessiner ceux de la barre de mise en forme et du canvas", () => {
    expect(shape(appIcon("copy"))).toBe(FORMAT_ICON_PATHS.copy.join("|"));
    expect(shape(appIcon("markdown"))).toBe(FORMAT_ICON_PATHS.markdown.join("|"));
    expect(shape(appIcon("trash"))).toBe(CANVAS_ICON_PATHS.trash.join("|"));
    expect(shape(appIcon("export"))).toBe(CANVAS_ICON_PATHS.export.join("|"));
    expect(shape(appIcon("edit"))).toBe(CANVAS_ICON_PATHS.edit.join("|"));
  });

  it("les rayons de Claude sont les mêmes dans la barre de mise en forme et dans les menus", () => {
    expect(shape(formatIcon("claude"))).toBe(shape(appIcon("claude")));
  });
});

describe("icônes du canvas et de la barre de contrôles de la vue", () => {
  it("gardent leur rendu : classe du thème qui fixe taille et trait, décoratives", () => {
    for (const icon of CANVAS_ICONS) {
      const svg = canvasIcon(icon);
      expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.classList.contains("canvas-icon")).toBe(true);
      expect(shape(svg)).toBe(CANVAS_ICON_PATHS[icon].join("|"));
    }
  });
});

describe("icônes de la barre de mise en forme", () => {
  it("gardent leur rendu : trait de 1,6, couleur du texte, décoratives", () => {
    for (const { icon } of FORMAT_BAR.flat()) {
      const svg = formatIcon(icon);
      expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.getAttribute("focusable")).toBe("false");
      expect(svg.getAttribute("fill")).toBe("none");
      expect(svg.getAttribute("stroke")).toBe("currentColor");
      expect(svg.getAttribute("stroke-width")).toBe("1.6");
      expect(shape(svg)).toBe(FORMAT_ICON_PATHS[icon].join("|"));
    }
  });
});
