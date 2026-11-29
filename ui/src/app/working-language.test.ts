import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { journalName, useJournalNames } from "../state/default-names";
import { fixWorkingLanguage } from "./working-language";

afterEach(() => (setLanguage("fr"), useJournalNames([])));

describe("langue de travail de Rust", () => {
  it("lui donne la langue de l'interface", async () => {
    const given: string[] = [];
    await fixWorkingLanguage({
      bridge: {
        setWorkingLanguage: async (language) => (given.push(language), language),
        journalNames: async () => ["Journal"],
      },
      error: () => undefined,
    });
    expect(given).toEqual(["fr"]);
  });

  it("reprend de Rust le nom du journal, celui de la langue de travail d'abord", async () => {
    await fixWorkingLanguage({
      bridge: {
        setWorkingLanguage: async (language) => language,
        journalNames: async () => ["Diário"],
      },
      error: () => undefined,
    });
    expect(journalName()).toBe("Diário");
  });

  it("dit l'erreur sans la rejeter", async () => {
    const said: string[] = [];
    await fixWorkingLanguage({
      bridge: {
        setWorkingLanguage: async () => {
          throw new Error("Rust absent");
        },
        journalNames: async () => [],
      },
      error: (error) => said.push((error as Error).message),
    });
    expect(said).toEqual(["Rust absent"]);
  });
});
