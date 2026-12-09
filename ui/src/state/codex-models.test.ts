import { describe, expect, it } from "vitest";
import { createCodexCatalog } from "./codex-models";

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const refusing = {
  getItem: () => {
    throw new Error("refusé");
  },
  setItem: () => {
    throw new Error("refusé");
  },
  removeItem: () => {
    throw new Error("refusé");
  },
};

const MODELS = [
  { id: "gpt-5.5", label: "GPT-5.5" },
  { id: "gpt-5.4-mini", label: "GPT-5.4-Mini" },
];

describe("les modèles de Codex (fiche 0176)", () => {
  it("liste les modèles que Codex a donnés, aucun avant", () => {
    const catalog = createCodexCatalog();
    expect(catalog.models()).toEqual([]);
    catalog.known(MODELS);
    expect(catalog.models()).toEqual([
      { value: "gpt-5.5", label: "GPT-5.5" },
      { value: "gpt-5.4-mini", label: "GPT-5.4-Mini" },
    ]);
  });

  it("la pastille nomme le modèle choisi, sinon celui qui a répondu, sinon le modèle par défaut", () => {
    const catalog = createCodexCatalog();
    catalog.known(MODELS);
    expect(catalog.text({ model: "gpt-5.4-mini", effort: null }, "gpt-5.5")).toBe("GPT-5.4-Mini");
    expect(catalog.text({ model: null, effort: null }, "gpt-5.5")).toBe("GPT-5.5");
    expect(catalog.text({ model: null, effort: null }, "inconnu")).toBe("inconnu");
    expect(catalog.text({ model: null, effort: null }, null)).toBe("Modèle par défaut");
    expect(catalog.text({ model: "gpt-5.5", effort: "high" }, null)).toBe("GPT-5.5 · High");
  });

  it("garde le réglage d'un lancement à l'autre, et l'efface quand il revient au défaut", () => {
    const catalog = createCodexCatalog();
    const storage = memoryStorage();
    catalog.save(storage, { model: "gpt-5.5", effort: "low" });
    expect(storage.items.get("malorean.codexSettings")).toBe('{"model":"gpt-5.5","effort":"low"}');
    expect(catalog.load(storage)).toEqual({ model: "gpt-5.5", effort: "low" });
    catalog.save(storage, { model: null, effort: null });
    expect(storage.items.size).toBe(0);
    expect(catalog.load(storage)).toEqual({ model: null, effort: null });
  });

  it("écarte un nom de modèle impossible et un niveau inconnu ; un stockage refusé ne casse rien", () => {
    const catalog = createCodexCatalog();
    const stored = (value: unknown) =>
      catalog.load(memoryStorage({ "malorean.codexSettings": JSON.stringify(value) }));
    expect(stored({ model: "-x", effort: "énorme" })).toEqual({ model: null, effort: null });
    expect(stored({ model: "a b", effort: "high" })).toEqual({ model: null, effort: "high" });
    expect(stored({ model: "x".repeat(65) })).toEqual({ model: null, effort: null });
    expect(stored({ model: "x".repeat(64) })).toEqual({ model: "x".repeat(64), effort: null });
    expect(stored({ model: 12 })).toEqual({ model: null, effort: null });
    expect(catalog.load(memoryStorage({ "malorean.codexSettings": "{" }))).toEqual({
      model: null,
      effort: null,
    });
    expect(catalog.load(refusing)).toEqual({ model: null, effort: null });
    expect(() => catalog.save(refusing, { model: "gpt-5.5", effort: null })).not.toThrow();
  });
});
