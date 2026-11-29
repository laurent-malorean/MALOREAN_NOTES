// Le catalogue portugais du Brésil tel qu'il est écrit dans `locales/pt-BR/` (spécification multilingue, étape 3).
import { afterEach, describe, expect, it } from "vitest";
import { currentLanguage, setLanguage, supportedLanguages, t } from "./index";
import { automaticLanguage } from "./language-choice";

afterEach(() => setLanguage("fr"));

describe("le catalogue portugais du Brésil", () => {
  it("est une langue du catalogue, reconnue pour pt-BR et pour tout pt-*", () => {
    expect(supportedLanguages()).toContain("pt-BR");
    for (const tag of ["pt-BR", "pt", "pt-PT"])
      expect(automaticLanguage([tag, "fr"], supportedLanguages())).toBe("pt-BR");
    expect(automaticLanguage(["es-ES", "de"], supportedLanguages())).toBe("en");
  });

  it("met au singulier 0 et 1, au pluriel 2 et plus", () => {
    setLanguage("pt-BR");
    expect(currentLanguage()).toBe("pt-BR");
    expect([0, 1, 2, 21].map((nombre) => t("etiquettes-nombre-notes", { nombre }))).toEqual([
      "0 nota",
      "1 nota",
      "2 notas",
      "21 notas",
    ]);
  });

  it("écrit les noms par défaut et le nom des langues comme le prévoit la spécification", () => {
    setLanguage("pt-BR");
    expect(t("fichiers-sans-titre")).toBe("Sem título");
    expect(t("fichiers-journal")).toBe("Diário");
    expect(t("reglages-langue-portugues-do-brasil")).toBe("Português (Brasil)");
    expect(t("commun-automatique")).toBe("Automático");
    expect(t("commun-touche-maj")).toBe("Shift");
  });
});
