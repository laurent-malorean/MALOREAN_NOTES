import { describe, expect, it } from "vitest";
import shared from "../../test-support/folded-text.json";
import { folded } from "./folded-text";

const cases = shared.cases as [string, string][];

describe("texte sans majuscules ni accents (corpus partagé avec Rust)", () => {
  it("ramène chaque texte comme Rust", () => {
    for (const [text, expected] of cases) expect(folded(text), JSON.stringify(text)).toBe(expected);
  });
});
