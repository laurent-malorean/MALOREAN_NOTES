import { describe, expect, it } from "vitest";
import type { CodexModelItem } from "../bridge";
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

const MODELS: CodexModelItem[] = [
  { id: "gpt-5.5", label: "GPT-5.5", efforts: ["low", "high", "max", "ultra"] },
  { id: "gpt-5.4-mini", label: "GPT-5.4-Mini", efforts: [] },
];

const COMMON = ["Low", "Medium", "High", "Extra high", "Max"];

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

  it("propose les niveaux que le modèle déclare, « Ultra » compris ; les cinq communs sinon", () => {
    const catalog = createCodexCatalog();
    const labels = (model: string | null) => catalog.efforts(model).map(({ label }) => label);
    expect(labels(null)).toEqual(COMMON);
    catalog.known(MODELS);
    expect(labels("gpt-5.5")).toEqual(["Low", "High", "Max", "Ultra"]);
    expect(catalog.efforts("gpt-5.5").at(-1)?.value).toBe("ultra");
    expect(labels("gpt-5.4-mini")).toEqual(COMMON);
    expect(labels("inconnu")).toEqual(COMMON);
    expect(labels(null)).toEqual(COMMON);
  });

  it("ramène un niveau que le modèle ne déclare pas au plus proche en dessous, sinon au plus bas", () => {
    const catalog = createCodexCatalog();
    catalog.known(MODELS);
    const ultra = { model: "gpt-5.5", effort: "ultra" } as const;
    expect(catalog.settled(ultra)).toBe(ultra);
    expect(catalog.settled({ model: "gpt-5.4-mini", effort: "ultra" })).toEqual({
      model: "gpt-5.4-mini",
      effort: "max",
    });
    expect(catalog.settled({ model: null, effort: "ultra" })).toEqual({
      model: null,
      effort: "max",
    });
    expect(catalog.settled({ model: "gpt-5.5", effort: "medium" })).toEqual({
      model: "gpt-5.5",
      effort: "low",
    });
    expect(catalog.settled({ model: "gpt-5.5", effort: "extraHigh" })).toEqual({
      model: "gpt-5.5",
      effort: "high",
    });
    catalog.known([{ id: "haut", label: "Haut", efforts: ["high", "max"] }]);
    expect(catalog.settled({ model: "haut", effort: "low" })).toEqual({
      model: "haut",
      effort: "high",
    });
    catalog.known(MODELS);
    const none = { model: "gpt-5.4-mini", effort: null };
    expect(catalog.settled(none)).toBe(none);
    expect(catalog.text(ultra, null)).toBe("GPT-5.5 · Ultra");
  });

  it("n'envoie qu'un modèle de la liste que Codex a donnée, vérifiée par Rust ; un autre nom revient au modèle par défaut", () => {
    const catalog = createCodexCatalog();
    const gone = { model: "-x", effort: "high" } as const;
    expect(catalog.settled(gone)).toEqual({ model: null, effort: "high" });
    catalog.known(MODELS);
    expect(catalog.settled(gone)).toEqual({ model: null, effort: "high" });
    expect(catalog.settled({ model: "gpt 6", effort: null })).toEqual({
      model: null,
      effort: null,
    });
    const listed = { model: "gpt-5.4-mini", effort: "high" } as const;
    expect(catalog.settled(listed)).toBe(listed);
  });

  it("garde « Ultra » d'un lancement à l'autre", () => {
    const catalog = createCodexCatalog();
    const storage = memoryStorage();
    catalog.save(storage, { model: "gpt-5.5", effort: "ultra" });
    expect(catalog.load(storage)).toEqual({ model: "gpt-5.5", effort: "ultra" });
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

  it("garde tel quel un nom de modèle ; écarte ce qui n'est pas un nom, un niveau inconnu ; un stockage refusé ne casse rien", () => {
    const catalog = createCodexCatalog();
    const stored = (value: unknown) =>
      catalog.load(memoryStorage({ "malorean.codexSettings": JSON.stringify(value) }));
    expect(stored({ model: "-x", effort: "énorme" })).toEqual({ model: "-x", effort: null });
    expect(stored({ model: "gpt-5.5", effort: "high" })).toEqual({
      model: "gpt-5.5",
      effort: "high",
    });
    expect(stored({ model: 12 })).toEqual({ model: null, effort: null });
    expect(catalog.load(memoryStorage({ "malorean.codexSettings": "{" }))).toEqual({
      model: null,
      effort: null,
    });
    expect(catalog.load(refusing)).toEqual({ model: null, effort: null });
    expect(() => catalog.save(refusing, { model: "gpt-5.5", effort: null })).not.toThrow();
  });
});
