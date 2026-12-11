import { describe, expect, it } from "vitest";
import shared from "../../test-support/notebook-months.json";
import { MONTH_TITLE } from "./research-notebook-reading";

const upperFirst = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

describe("titres de mois d'un cahier de recherche (noms partagés avec Rust)", () => {
  it("reconnaît chaque mois que Rust écrit, sans compter les majuscules", () => {
    for (const name of shared.months) {
      expect(MONTH_TITLE.test(`### ${upperFirst(name)}`), name).toBe(true);
      expect(MONTH_TITLE.test(`### ${name.toUpperCase()}`), name).toBe(true);
    }
  });

  it("ne reconnaît ni un nom sans ses accents ni un autre titre", () => {
    expect(MONTH_TITLE.test("### Fevrier")).toBe(false);
    expect(MONTH_TITLE.test("### Brumaire")).toBe(false);
    expect(MONTH_TITLE.test("### Novembre 2026")).toBe(false);
  });
});
