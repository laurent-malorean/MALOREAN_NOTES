import { describe, expect, it } from "vitest";
import { forgetTemplatesFolders, storedTemplatesFolders, templatesIn } from "./templates-folder";
import { memoryStorage, refusingStorage } from "../../test-support/storage";

describe("dossiers des modèles gardés autrefois par l'interface", () => {
  it("chaque espace de travail a le sien, rangé sous son dossier sur le disque", () => {
    const storage = memoryStorage();
    storage.items.set("malorean.templates:/Users/moi/Notes", "Modèles");
    storage.items.set("malorean.templates:/Users/moi/Travail", "Perso/Gabarits");
    expect(storedTemplatesFolders(storage)).toEqual([
      {
        key: "malorean.templates:/Users/moi/Notes",
        location: "/Users/moi/Notes",
        folder: "Modèles",
      },
      {
        key: "malorean.templates:/Users/moi/Travail",
        location: "/Users/moi/Travail",
        folder: "Perso/Gabarits",
      },
    ]);
  });

  it("ne retient que les clés des modèles, et pas un choix vide", () => {
    const storage = memoryStorage();
    storage.items.set("malorean.journal:/Users/moi/Notes", '{"folder":"Journal"}');
    storage.items.set("malorean.templates-autre:/x", "Modèles");
    storage.items.set("malorean.templates:/Users/moi/Vide", "");
    storage.items.set("malorean.templates:/Users/moi/Notes", "Modèles");
    expect(storedTemplatesFolders(storage).map((stored) => stored.location)).toEqual([
      "/Users/moi/Notes",
    ]);
  });

  it("rien à reprendre sans clé", () => {
    expect(storedTemplatesFolders(memoryStorage())).toEqual([]);
  });

  it("oublier efface les clés données et rien d'autre", () => {
    const storage = memoryStorage();
    storage.items.set("malorean.templates:/a", "A");
    storage.items.set("malorean.templates:/b", "B");
    storage.items.set("malorean.journal:/a", "{}");
    forgetTemplatesFolders(storage, ["malorean.templates:/a", "malorean.templates:/b"]);
    expect([...storage.items.keys()]).toEqual(["malorean.journal:/a"]);
  });

  it("un stockage refusé ne donne rien et ne bloque rien", () => {
    const storage = refusingStorage();
    expect(storedTemplatesFolders(storage)).toEqual([]);
    expect(() => forgetTemplatesFolders(storage, ["malorean.templates:/a"])).not.toThrow();
  });
});

describe("modèles d'un dossier", () => {
  it("les modèles sont les notes du dossier, pas celles de ses sous-dossiers", () => {
    const notes = [
      { path: "Modèles/a.md", title: "A", folder: "Modèles" },
      { path: "Modèles/Vieux/b.md", title: "B", folder: "Modèles/Vieux" },
      { path: "c.md", title: "C", folder: "" },
      { path: "Modèles-bis/d.md", title: "D", folder: "Modèles-bis" },
    ];
    expect(templatesIn(notes, "Modèles").map((note) => note.path)).toEqual(["Modèles/a.md"]);
  });
});
