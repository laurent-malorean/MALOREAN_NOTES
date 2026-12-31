// Contrat des bords des panneaux (fiche 0164) : chaque bord se lit comme un séparateur nommé d'après son panneau, avec
// sa bulle d'aide qui dit le geste (tirer, double-cliquer).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { spokenName, tabbable } from "../../../test-support/contract";
import { createLayout } from "../../screens/layout";
import { connectPanelEdges } from "./panel-edges";

function mount() {
  const mainArea = document.createElement("div");
  for (const name of ["folders", "notes-panel", "claude-column", "claude-column codex-column"]) {
    const panel = document.createElement("div");
    panel.className = name;
    mainArea.append(panel);
  }
  document.body.append(mainArea);
  const items = new Map<string, string>();
  connectPanelEdges(mainArea, {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  });
  return [...mainArea.querySelectorAll<HTMLElement>(".panel-edge")];
}

/** La vraie fenêtre, panneaux montrés : la grille borne la largeur entre le minimum et le maximum du thème. */
function mountWindow() {
  const root = document.createElement("div");
  root.style.height = "600px";
  document.body.append(root);
  const layout = createLayout(root);
  layout.mainArea.hidden = false;
  const items = new Map<string, string>();
  connectPanelEdges(layout.mainArea, {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  });
  const folders = layout.mainArea.querySelector(".folders") as HTMLElement;
  const edge = folders.querySelector(".panel-edge") as HTMLElement;
  const width = () => Math.round(folders.getBoundingClientRect().width);
  return { layout, items, edge, width };
}

beforeEach(async () => {
  await page.viewport(1200, 800);
});

afterEach(() => document.body.replaceChildren());

describe("contrat des bords des panneaux", () => {
  it("chaque bord est un séparateur vertical nommé d'après son panneau", () => {
    const edges = mount();
    expect(edges.map((edge) => edge.getAttribute("role"))).toEqual([
      "separator",
      "separator",
      "separator",
      "separator",
    ]);
    expect(edges.map((edge) => edge.getAttribute("aria-orientation"))).toEqual([
      "vertical",
      "vertical",
      "vertical",
      "vertical",
    ]);
    expect(edges.map(spokenName)).toEqual([
      "Largeur des dossiers",
      "Largeur de la liste des notes",
      "Largeur de la colonne Claude Code",
      "Largeur de la colonne Codex",
    ]);
  });

  it("chaque bord a sa bulle d'aide, qui dit le geste", () => {
    const edges = mount();
    expect(edges.map((edge) => edge.title)).toEqual([
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
    ]);
  });

  it("chaque bord est atteint par Tab", () => {
    const edges = mount();
    const reached = tabbable(document.body);
    for (const edge of edges) expect(reached).toContain(edge);
  });

  it("les flèches gauche et droite changent la largeur de 16 pixels, gardée ; la valeur est annoncée", async () => {
    const { edge, width, items } = mountWindow();
    edge.focus();
    expect(edge.getAttribute("aria-valuenow")).toBe("200");
    await userEvent.keyboard("{ArrowRight}");
    expect(width()).toBe(216);
    expect(edge.getAttribute("aria-valuenow")).toBe("216");
    expect(items.get("malorean.panel-width.folders")).toBe("216");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(width()).toBe(184);
    expect(edge.getAttribute("aria-valuenow")).toBe("184");
    expect(edge.getAttribute("aria-valuetext")).toBe("184 pixels");
  });

  it("Début et Fin mettent la largeur à son minimum et à son maximum, annoncés", async () => {
    const { edge, width } = mountWindow();
    edge.focus();
    // 9rem au moins, 30 % de la fenêtre (1200 pixels) au plus.
    expect(edge.getAttribute("aria-valuemin")).toBe("144");
    expect(edge.getAttribute("aria-valuemax")).toBe("360");
    expect(width()).toBe(200);
    await userEvent.keyboard("{Home}");
    expect(width()).toBe(144);
    await userEvent.keyboard("{End}");
    expect(width()).toBe(360);
    expect(edge.getAttribute("aria-valuenow")).toBe("360");
  });

  it("le bord de la colonne Claude Code, à sa gauche, s'élargit vers la gauche", async () => {
    const { layout } = mountWindow();
    const column = layout.mainArea.querySelector(".claude-column") as HTMLElement;
    column.hidden = false;
    const edge = column.querySelector(".panel-edge") as HTMLElement;
    edge.focus();
    const before = Math.round(column.getBoundingClientRect().width);
    await userEvent.keyboard("{ArrowLeft}");
    expect(Math.round(column.getBoundingClientRect().width)).toBe(before + 16);
  });

  it("la colonne Codex a son propre bord et sa propre largeur, gardée à part de celle de Claude Code", async () => {
    // Une fenêtre assez large pour les deux colonnes : aucune n'est resserrée.
    await page.viewport(1600, 800);
    const { layout, items } = mountWindow();
    const claude = layout.claudeColumn;
    const codex = layout.codexColumn;
    claude.hidden = false;
    codex.hidden = false;
    const claudeBefore = Math.round(claude.getBoundingClientRect().width);
    const codexBefore = Math.round(codex.getBoundingClientRect().width);
    (codex.querySelector(".panel-edge") as HTMLElement).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(Math.round(codex.getBoundingClientRect().width)).toBe(codexBefore + 16);
    expect(Math.round(claude.getBoundingClientRect().width)).toBe(claudeBefore);
    expect(items.get("malorean.panel-width.codex")).toBe(String(codexBefore + 16));
    expect(items.has("malorean.panel-width.claude")).toBe(false);
    // La colonne Codex est à droite de la colonne Claude Code.
    expect(codex.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      claude.getBoundingClientRect().right,
    );
  });
});
