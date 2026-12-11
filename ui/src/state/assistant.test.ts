import { describe, expect, it } from "vitest";
import {
  type AssistantTexts,
  CLAUDE_TEXTS,
  CODEX_TEXTS,
  settingsStore,
  type StoredSettings,
} from "./assistant";

/** Chaque texte de l'assistant, appelé avec un argument quand il en prend un. */
const allTexts = (texts: AssistantTexts): [string, string][] =>
  Object.entries(texts).map(([name, text]) => [name, (text as (value: string) => string)("X")]);

describe("les textes qui nomment l'assistant de la colonne (fiche 0176)", () => {
  it("Codex : chaque texte vient du catalogue et nomme Codex ou le compte ChatGPT", () => {
    for (const [name, text] of allTexts(CODEX_TEXTS)) {
      expect(text, name).not.toMatch(/^codex-/u);
      expect(text, name).toMatch(/Codex|ChatGPT/u);
    }
  });

  it("Codex : les textes qui reçoivent une valeur la reprennent", () => {
    expect(CODEX_TEXTS.failed("plus de jetons")).toBe("Codex n'a pas pu répondre : plus de jetons");
    expect(CODEX_TEXTS.tabTitleReplying("Plan")).toBe("Plan · Codex répond");
    expect(CODEX_TEXTS.accountNamed("Plus")).toBe("Compte ChatGPT · Plus");
    expect(CODEX_TEXTS.name()).toBe("Codex");
    expect(CODEX_TEXTS.hide()).toBe("Masquer la colonne Codex");
  });

  it("Claude Code : chaque texte vient du catalogue, différent de celui de Codex", () => {
    const codex = new Map(allTexts(CODEX_TEXTS));
    for (const [name, text] of allTexts(CLAUDE_TEXTS)) {
      expect(text, name).not.toMatch(/^claude-|^commun-/u);
      expect(text, name).not.toBe(codex.get(name));
    }
    expect(CLAUDE_TEXTS.name()).toBe("Claude Code");
    expect(CLAUDE_TEXTS.accountNamed("Acme")).toContain("Acme");
  });
});

describe("le magasin des réglages d'un tour, un seul pour les deux assistants", () => {
  const memory = () => {
    const items = new Map<string, string>();
    return {
      items,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    };
  };
  const asIs = ({ model, effort }: StoredSettings) => ({
    model: typeof model === "string" ? model : null,
    effort: effort === "low" ? ("low" as const) : null,
  });

  it("une entrée par assistant, indépendantes ; ce que l'assistant reconnaît seulement", () => {
    const storage = memory();
    const claude = settingsStore("claude", asIs);
    const codex = settingsStore("codex", asIs);
    claude.save(storage, { model: "opus", effort: "low" });
    codex.save(storage, { model: "gpt-5.5", effort: null });
    expect([...storage.items.keys()]).toEqual([
      "malorean.claudeSettings",
      "malorean.codexSettings",
    ]);
    expect(claude.load(storage)).toEqual({ model: "opus", effort: "low" });
    expect(codex.load(storage)).toEqual({ model: "gpt-5.5", effort: null });
    storage.items.set("malorean.claudeSettings", '{"model":3,"effort":"max"}');
    expect(claude.load(storage)).toEqual({ model: null, effort: null });
    codex.save(storage, { model: null, effort: null });
    expect([...storage.items.keys()]).toEqual(["malorean.claudeSettings"]);
  });
});
