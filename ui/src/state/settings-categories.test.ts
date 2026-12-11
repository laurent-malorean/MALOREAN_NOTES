import { describe, expect, it } from "vitest";
import {
  loadSettingsCategory,
  placeInCategories,
  SETTINGS_CATEGORIES,
  sectionTitle,
  saveSettingsCategory,
  categoryMoved,
} from "./settings-categories";

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    items,
  };
}

const broken = {
  getItem: (): string | null => {
    throw new Error("stockage interdit");
  },
  setItem: () => {
    throw new Error("stockage interdit");
  },
  removeItem: () => {
    throw new Error("stockage interdit");
  },
};

describe("catégories des réglages", () => {
  it("sont Affichage, Écriture, Favoris, IN/OUT, Inbox, Saisie vocale, Journal technique, puis Claude, Codex, Index et Brancher une IA", () => {
    expect(SETTINGS_CATEGORIES.map((category) => category.name)).toEqual([
      "Affichage",
      "Écriture",
      "Favoris",
      "IN/OUT",
      "Inbox",
      "Saisie vocale",
      "Journal technique",
      "Claude",
      "Codex",
      "Index",
      "Brancher une IA",
    ]);
  });

  it("gardent des identifiants qui ne changent pas avec la langue (ceux des anciens onglets)", () => {
    expect(SETTINGS_CATEGORIES.map((category) => category.id)).toEqual([
      "Affichage",
      "Écriture",
      "Favoris",
      "IN/OUT",
      "Inbox",
      "Saisie vocale",
      "Journal technique",
      "Claude",
      "Codex",
      "Index",
      "Brancher une IA",
    ]);
  });

  it("regroupent chaque catégorie avec ses parties, dans l'ordre", () => {
    expect(SETTINGS_CATEGORIES.map((category) => category.groups)).toEqual([
      ["Affichage", "Langue"],
      ["Écriture", "Modèles", "Journal", "Reporting"],
      ["Favoris"],
      ["IN/OUT"],
      ["Inbox"],
      ["Saisie vocale"],
      ["Journal technique", "État des composants", "Diagnostic local"],
      ["Claude", "Serveurs MCP"],
      ["Codex", "Serveurs MCP"],
      ["Index", "Recherche par le sens"],
      ["Brancher une IA", "Ce que les IA peuvent faire"],
    ]);
  });

  it("rangent les sept premières dans le groupe sans titre, les quatre autres sous « Intelligence »", () => {
    expect(SETTINGS_CATEGORIES.map((category) => category.section)).toEqual([
      "general",
      "general",
      "general",
      "general",
      "general",
      "general",
      "general",
      "intelligence",
      "intelligence",
      "intelligence",
      "intelligence",
    ]);
    expect(SETTINGS_CATEGORIES.map((_, index) => sectionTitle(index))).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      "Intelligence",
      null,
      null,
      null,
    ]);
    expect(sectionTitle(99)).toBeNull();
  });

  it("rangent chaque partie dans sa catégorie, dans l'ordre reçu", () => {
    const groups = [
      "Écriture",
      "Affichage",
      "Claude",
      "Serveurs MCP",
      "Codex",
      "Modèles",
      "Journal",
      "Reporting",
      "Brancher une IA",
      "Ce que les IA peuvent faire",
      "Favoris",
      "Saisie vocale",
      "Journal technique",
      "Index",
      "Recherche par le sens",
    ].map((name) => ({ name }));
    expect(placeInCategories(groups).map((placed) => placed.map((group) => group.name))).toEqual([
      ["Affichage"],
      ["Écriture", "Modèles", "Journal", "Reporting"],
      ["Favoris"],
      [],
      [],
      ["Saisie vocale"],
      ["Journal technique"],
      ["Claude", "Serveurs MCP"],
      ["Codex"],
      ["Index", "Recherche par le sens"],
      ["Brancher une IA", "Ce que les IA peuvent faire"],
    ]);
  });

  it("rangent une partie qui nomme sa catégorie dans celle-ci, même si une autre a son titre", () => {
    const placed = placeInCategories([
      { name: "Serveurs MCP" },
      { name: "Serveurs MCP", category: "Codex" },
      { name: "Serveurs MCP", category: "Inconnue" },
    ]);
    expect(placed.map((category) => category.length)).toEqual([0, 0, 0, 0, 0, 0, 0, 2, 1, 0, 0]);
  });

  it("mettent une partie inconnue dans la première catégorie", () => {
    const placed = placeInCategories([{ name: "Autre" }, { name: "Claude" }]);
    expect(placed.map((category) => category.length)).toEqual([1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  });

  it("passent à la catégorie voisine avec les flèches haut et bas, en faisant le tour", () => {
    expect(categoryMoved(0, "ArrowDown", 4)).toBe(1);
    expect(categoryMoved(3, "ArrowDown", 4)).toBe(0);
    expect(categoryMoved(2, "ArrowUp", 4)).toBe(1);
    expect(categoryMoved(0, "ArrowUp", 4)).toBe(3);
  });

  it("vont à la première ou à la dernière avec Début et Fin, et ignorent les autres touches", () => {
    expect(categoryMoved(2, "Home", 4)).toBe(0);
    expect(categoryMoved(1, "End", 4)).toBe(3);
    expect(categoryMoved(1, "a", 4)).toBeNull();
    expect(categoryMoved(1, "Tab", 4)).toBeNull();
    // Dans une colonne, les flèches gauche et droite ne changent pas de catégorie.
    expect(categoryMoved(1, "ArrowRight", 4)).toBeNull();
    expect(categoryMoved(1, "ArrowLeft", 4)).toBeNull();
  });

  it("rouvrent la dernière catégorie ouverte, gardée sous la clé d'avant les catégories", () => {
    const storage = memoryStorage();
    saveSettingsCategory(storage, 9);
    expect(storage.items.get("malorean.settings-tab")).toBe("Index");
    expect(loadSettingsCategory(storage)).toBe(9);
  });

  it("retombent sur la première catégorie si rien n'est gardé, si la valeur est illisible ou si le stockage est refusé", () => {
    expect(loadSettingsCategory(memoryStorage())).toBe(0);
    expect(loadSettingsCategory(memoryStorage({ "malorean.settings-tab": "Inconnu" }))).toBe(0);
    expect(loadSettingsCategory(broken)).toBe(0);
    expect(() => saveSettingsCategory(broken, 2)).not.toThrow();
  });
});
