import { describe, expect, it } from "vitest";
import { escapeHtml } from "./claude-html";

describe("un texte écrit dans un gabarit HTML", () => {
  it("garde les lettres, les accents et les guillemets français", () => {
    expect(escapeHtml("Arrêter la réponse « vite »")).toBe("Arrêter la réponse « vite »");
  });

  it("neutralise les caractères que HTML lirait comme du balisage", () => {
    expect(escapeHtml(`a & b <i> "c"`)).toBe("a &amp; b &lt;i&gt; &quot;c&quot;");
  });
});
