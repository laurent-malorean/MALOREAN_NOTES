import { describe, expect, it } from "vitest";
import { type AssistantTexts, CLAUDE_TEXTS, CODEX_TEXTS } from "./assistant";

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
