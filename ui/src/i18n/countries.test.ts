import { afterEach, describe, expect, it } from "vitest";
import { countryName, searchedWithFrenchCountries, sortedCountries } from "./countries";
import { setLanguage } from "./index";

const GERMANY = { code: "DE", name: "Allemagne" };
const IVORY_COAST = { code: "CI", name: "Côte d'Ivoire" };
const MYANMAR = { code: "MM", name: "Birmanie" };

afterEach(() => setLanguage("fr"));

describe("le nom d'un pays dans la langue de l'interface", () => {
  it("en français, le nom de Rust, tel quel, même quand Intl l'écrit autrement", () => {
    expect(countryName(GERMANY)).toBe("Allemagne");
    expect(countryName(IVORY_COAST)).toBe("Côte d'Ivoire");
    expect(countryName(MYANMAR)).toBe("Birmanie");
    expect(new Intl.DisplayNames("fr", { type: "region" }).of("MM")).not.toBe("Birmanie");
  });

  it("dans une autre langue, le nom d'Intl d'après le code", () => {
    setLanguage("en");
    expect(countryName(GERMANY)).toBe("Germany");
    expect(countryName(IVORY_COAST)).toMatch(/^Côte d.Ivoire$/);
    setLanguage("pt-BR");
    expect(countryName(GERMANY)).toBe("Alemanha");
    setLanguage("it");
    expect(countryName(GERMANY)).toBe("Germania");
    setLanguage("es");
    expect(countryName(GERMANY)).toBe("Alemania");
    setLanguage("de");
    expect(countryName(GERMANY)).toBe("Deutschland");
  });

  it("un code qu'Intl ne connaît pas garde le nom français", () => {
    setLanguage("en");
    expect(countryName({ code: "XX", name: "Pays inventé" })).toBe("Pays inventé");
  });

  it("en français la liste de Rust garde son ordre ; ailleurs elle se range par nom dans la langue", () => {
    const rust = [
      { code: "DE", name: "Allemagne" },
      { code: "ES", name: "Espagne" },
      { code: "FR", name: "France" },
    ];
    expect(sortedCountries(rust).map((c) => c.code)).toEqual(["DE", "ES", "FR"]);
    setLanguage("en");
    // France, Germany, Spain.
    expect(sortedCountries(rust).map((c) => c.code)).toEqual(["FR", "DE", "ES"]);
    expect(rust.map((c) => c.code)).toEqual(["DE", "ES", "FR"]);
  });
});

describe("la recherche écrite avec le nom d'un pays dans la langue de l'interface", () => {
  const countries = [
    { code: "DE", name: "Allemagne" },
    { code: "NE", name: "Niger" },
    { code: "NG", name: "Nigéria" },
    { code: "US", name: "États-Unis" },
    { code: "CI", name: "Côte d'Ivoire" },
  ];

  it("est réécrite avec le nom français, mot entier, sans tenir compte de la casse", () => {
    setLanguage("en");
    expect(searchedWithFrenchCountries("salon germany", countries)).toBe("salon Allemagne");
    expect(searchedWithFrenchCountries("GERMANY", countries)).toBe("Allemagne");
    setLanguage("it");
    expect(searchedWithFrenchCountries("fiera Germania", countries)).toBe("fiera Allemagne");
    expect(searchedWithFrenchCountries("Stati Uniti", countries)).toBe("États-Unis");
    setLanguage("es");
    expect(searchedWithFrenchCountries("feria Alemania", countries)).toBe("feria Allemagne");
    expect(searchedWithFrenchCountries("Estados Unidos", countries)).toBe("États-Unis");
    setLanguage("de");
    expect(searchedWithFrenchCountries("Messe Deutschland", countries)).toBe("Messe Allemagne");
    expect(searchedWithFrenchCountries("Vereinigte Staaten", countries)).toBe("États-Unis");
    setLanguage("en");
    expect(searchedWithFrenchCountries("United States fair", countries)).toBe("États-Unis fair");
    expect(searchedWithFrenchCountries("Germanyx", countries)).toBe("Germanyx");
  });

  it("garde chaque pays entier : Niger n'abîme pas Nigeria", () => {
    setLanguage("en");
    expect(searchedWithFrenchCountries("Nigeria Niger", countries)).toBe("Nigéria Niger");
  });

  it("laisse tel quel ce qui n'est pas un pays, et tout en français", () => {
    setLanguage("en");
    expect(searchedWithFrenchCountries("budget notes", countries)).toBe("budget notes");
    expect(searchedWithFrenchCountries("budget", [])).toBe("budget");
    setLanguage("fr");
    expect(searchedWithFrenchCountries("Germany", countries)).toBe("Germany");
  });

  it("n'écrit pas ses caractères spéciaux comme une expression : un point ou une parenthèse reste un texte", () => {
    setLanguage("en");
    expect(searchedWithFrenchCountries("(Germany)", countries)).toBe("(Allemagne)");
    expect(searchedWithFrenchCountries("a.b", countries)).toBe("a.b");
  });
});
