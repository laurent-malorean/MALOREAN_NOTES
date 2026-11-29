import { describe, expect, it } from "vitest";
import {
  AUTOMATIC,
  automaticLanguage,
  choiceOfKept,
  keptOfChoice,
  languageOfChoice,
  loadLanguageChoice,
  saveLanguageChoice,
  startLanguage,
} from "./language-choice";

const SUPPORTED = ["de", "en", "es", "fr", "it", "pt-BR"];

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

const refused = {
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

describe("la langue automatique", () => {
  it("prend la première des langues préférées du Mac que le catalogue parle", () => {
    expect(automaticLanguage(["ja-JP", "fr-FR", "en-US"], SUPPORTED)).toBe("fr");
    expect(automaticLanguage(["en-GB", "fr"], SUPPORTED)).toBe("en");
  });

  it("préfère le code exact à la même langue de base", () => {
    expect(automaticLanguage(["pt-BR"], SUPPORTED)).toBe("pt-BR");
    expect(automaticLanguage(["PT-br"], SUPPORTED)).toBe("pt-BR");
    expect(automaticLanguage(["pt-PT"], SUPPORTED)).toBe("pt-BR");
    expect(automaticLanguage(["it-CH", "fr"], SUPPORTED)).toBe("it");
    for (const mac of ["de-DE", "de-AT", "de-CH"])
      expect(automaticLanguage([mac, "fr"], SUPPORTED)).toBe("de");
    for (const mac of ["es-ES", "es-MX", "es-419", "ES-ar"])
      expect(automaticLanguage([mac, "fr"], SUPPORTED)).toBe("es");
  });

  it("donne l'anglais quand aucune langue préférée n'est connue, ou s'il n'y en a aucune", () => {
    expect(automaticLanguage(["ja-JP", "ko"], ["fr", "en"])).toBe("en");
    expect(automaticLanguage([], ["fr", "en"])).toBe("en");
  });
});

describe("la langue d'un choix", () => {
  it("est celle choisie quand le catalogue la parle", () => {
    expect(languageOfChoice("fr", ["en-US"], SUPPORTED)).toBe("fr");
    expect(languageOfChoice("en", ["fr-FR"], SUPPORTED)).toBe("en");
  });

  it("suit le Mac pour « auto » et pour une langue que le catalogue n'a plus", () => {
    expect(languageOfChoice(AUTOMATIC, ["fr-FR"], SUPPORTED)).toBe("fr");
    expect(languageOfChoice("ja", ["fr-FR"], SUPPORTED)).toBe("fr");
  });
});

describe("la copie du choix dans le stockage", () => {
  it("vaut automatique tant qu'il n'y a rien, ou si le stockage est refusé", () => {
    expect(loadLanguageChoice(memory())).toBe(AUTOMATIC);
    expect(loadLanguageChoice(refused)).toBe(AUTOMATIC);
  });

  it("relit ce qui est gardé", () => {
    const storage = memory();
    saveLanguageChoice(storage, "en");
    expect(storage.values.get("malorean.language")).toBe("en");
    expect(loadLanguageChoice(storage)).toBe("en");
  });

  it("ne plante pas quand le stockage est refusé", () => {
    expect(() => saveLanguageChoice(refused, "en")).not.toThrow();
  });
});

describe("le choix selon Rust et selon l'interface", () => {
  it("passe de `null` à « auto » et retour", () => {
    expect(choiceOfKept(null)).toBe("auto");
    expect(choiceOfKept("en")).toBe("en");
    expect(keptOfChoice("auto")).toBeNull();
    expect(keptOfChoice("fr")).toBe("fr");
  });
});

describe("la langue au démarrage", () => {
  it("est celle du choix gardé, sinon celle du Mac, sinon l'anglais", () => {
    expect(startLanguage(memory({ "malorean.language": "fr" }), ["en-US"], SUPPORTED)).toBe("fr");
    expect(startLanguage(memory(), ["fr-FR"], SUPPORTED)).toBe("fr");
    expect(startLanguage(memory(), ["ja-JP"], SUPPORTED)).toBe("en");
    expect(startLanguage(refused, ["fr-FR"], SUPPORTED)).toBe("fr");
  });
});
