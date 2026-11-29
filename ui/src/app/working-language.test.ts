import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { fixWorkingLanguage } from "./working-language";

afterEach(() => setLanguage("fr"));

describe("langue de travail de Rust", () => {
  it("lui donne la langue de l'interface", async () => {
    const given: string[] = [];
    await fixWorkingLanguage({
      bridge: { setWorkingLanguage: async (language) => (given.push(language), language) },
      error: () => undefined,
    });
    expect(given).toEqual(["fr"]);
  });

  it("dit l'erreur sans la rejeter", async () => {
    const said: string[] = [];
    await fixWorkingLanguage({
      bridge: {
        setWorkingLanguage: async () => {
          throw new Error("Rust absent");
        },
      },
      error: (error) => said.push((error as Error).message),
    });
    expect(said).toEqual(["Rust absent"]);
  });
});
