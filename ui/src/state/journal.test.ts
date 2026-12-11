import { afterEach, describe, expect, it } from "vitest";
import { useJournalNames } from "./default-names";
import { defaultJournal, journalTemplate, loadJournal, saveJournal } from "./journal";
import { memoryStorage, refusingStorage } from "../../test-support/storage";

afterEach(() => useJournalNames([]));

describe("réglages du journal", () => {
  it("par défaut, le dossier Journal et la note du jour créée au lancement", () => {
    expect(defaultJournal()).toEqual({ folder: "Journal", atLaunch: true });
    expect(loadJournal(memoryStorage(), "/notes")).toEqual(defaultJournal());
  });

  it("le dossier par défaut porte le nom du journal dans la langue de travail, donné par Rust", () => {
    useJournalNames(["Diário", "Journal"]);
    expect(loadJournal(memoryStorage(), "/notes")).toEqual({
      folder: "Diário",
      atLaunch: true,
    });
  });

  it("chaque espace de travail garde les siens", () => {
    const storage = memoryStorage();
    saveJournal(storage, "/notes", { folder: "Perso/Jours", atLaunch: false });
    saveJournal(storage, "/autres", { folder: "Carnet", atLaunch: true });
    expect(loadJournal(storage, "/notes")).toEqual({ folder: "Perso/Jours", atLaunch: false });
    expect(loadJournal(storage, "/autres")).toEqual({ folder: "Carnet", atLaunch: true });
    expect(JSON.parse(storage.items.get("malorean.journal:/notes") ?? "")).toEqual({
      folder: "Perso/Jours",
      atLaunch: false,
    });
  });

  it("une valeur gardée illisible redonne les réglages par défaut, champ par champ", () => {
    const storage = memoryStorage();
    const stored = (value: string) => (
      storage.items.set("malorean.journal:/notes", value),
      loadJournal(storage, "/notes")
    );
    expect(stored("{pas du json")).toEqual(defaultJournal());
    expect(stored("null")).toEqual(defaultJournal());
    expect(stored("3")).toEqual(defaultJournal());
    expect(stored('{"folder": 3, "atLaunch": "oui"}')).toEqual(defaultJournal());
    expect(stored('{"folder": "", "atLaunch": false}')).toEqual({
      folder: "Journal",
      atLaunch: false,
    });
    expect(stored('{"folder": "Carnet"}')).toEqual({ folder: "Carnet", atLaunch: true });
  });

  it("un stockage refusé redonne les réglages par défaut et n'empêche rien", () => {
    const storage = refusingStorage();
    expect(() => saveJournal(storage, "/notes", defaultJournal())).not.toThrow();
    expect(loadJournal(storage, "/notes")).toEqual(defaultJournal());
  });
});

describe("modèle du journal", () => {
  const notes = [
    { path: "Modèles/reunion.md", title: "Réunion", folder: "Modèles" },
    { path: "Modèles/Archives/journal.md", title: "Journal", folder: "Modèles/Archives" },
    { path: "Modèles/jour.md", title: "Journal", folder: "Modèles" },
    { path: "journal.md", title: "Journal", folder: "" },
  ];

  it("est la note titrée Journal, directement dans le dossier des modèles", () => {
    expect(journalTemplate(notes, "Modèles")).toBe("Modèles/jour.md");
    expect(journalTemplate(notes, "Travail")).toBeNull();
    expect(journalTemplate(notes.slice(0, 2), "Modèles")).toBeNull();
  });

  it("se reconnaît sous le nom du journal de n'importe quelle langue", () => {
    useJournalNames(["Diário", "Journal"]);
    const other = [{ path: "Modèles/dia.md", title: "Diário", folder: "Modèles" }];
    expect(journalTemplate(other, "Modèles")).toBe("Modèles/dia.md");
    expect(journalTemplate(notes, "Modèles")).toBe("Modèles/jour.md");
    useJournalNames(["Diary"]);
    expect(journalTemplate(notes, "Modèles")).toBeNull();
  });
});
