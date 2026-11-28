import { afterEach, describe, expect, it } from "vitest";
import { countryName, sortedCountries } from "./countries";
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
