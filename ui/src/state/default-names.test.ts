import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { journalName, journalNames, useJournalNames } from "./default-names";

afterEach(() => {
  useJournalNames([]);
  useCatalog();
  setLanguage("fr");
});

describe("noms par défaut écrits dans les fichiers", () => {
  it("avant la réponse de Rust, le journal se nomme comme le catalogue de l'interface", () => {
    expect(journalName()).toBe("Journal");
    expect(journalNames()).toEqual(["Journal"]);
  });

  it("rien n'est figé à l'import : la langue du catalogue décide à chaque lecture", () => {
    useCatalog({
      "/locales/fr/fichiers.ftl": "fichiers-journal = Journal",
      "/locales/en/fichiers.ftl": "fichiers-journal = Diary",
    });
    setLanguage("en");
    expect(journalName()).toBe("Diary");
    setLanguage("fr");
    expect(journalName()).toBe("Journal");
  });

  it("une fois donnés par Rust, ses noms l'emportent : la langue de travail d'abord", () => {
    useJournalNames(["Diário", "Journal"]);
    expect(journalName()).toBe("Diário");
    expect(journalNames()).toEqual(["Diário", "Journal"]);
  });

  it("une liste vide de Rust redonne le catalogue", () => {
    useJournalNames(["Diário"]);
    useJournalNames([]);
    expect(journalName()).toBe("Journal");
  });
});
