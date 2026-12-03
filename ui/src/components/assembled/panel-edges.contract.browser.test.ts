// Contrat des bords des panneaux (fiche 0164) : chaque bord se lit comme un séparateur nommé d'après son panneau, avec
// sa bulle d'aide qui dit le geste (tirer, double-cliquer).
import { afterEach, describe, expect, it } from "vitest";
import "../../theme.css";
import "../../style.css";
import { spokenName } from "../../../test-support/contract";
import { connectPanelEdges } from "./panel-edges";

function mount() {
  const mainArea = document.createElement("div");
  for (const name of ["folders", "notes-panel", "claude-column"]) {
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

afterEach(() => document.body.replaceChildren());

describe("contrat des bords des panneaux", () => {
  it("chaque bord est un séparateur vertical nommé d'après son panneau", () => {
    const edges = mount();
    expect(edges.map((edge) => edge.getAttribute("role"))).toEqual([
      "separator",
      "separator",
      "separator",
    ]);
    expect(edges.map((edge) => edge.getAttribute("aria-orientation"))).toEqual([
      "vertical",
      "vertical",
      "vertical",
    ]);
    expect(edges.map(spokenName)).toEqual([
      "Largeur des dossiers",
      "Largeur de la liste des notes",
      "Largeur de la colonne Claude Code",
    ]);
  });

  it("chaque bord a sa bulle d'aide, qui dit le geste", () => {
    const edges = mount();
    expect(edges.map((edge) => edge.title)).toEqual([
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
      "Tirer pour changer la largeur ; double-clic : largeur par défaut",
    ]);
  });
});
