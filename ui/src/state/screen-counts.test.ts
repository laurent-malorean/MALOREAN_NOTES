import { describe, expect, it } from "vitest";
import { countsRefreshed, welcome, workspaceOpened } from "./screen";

const opened = workspaceOpened({ name: "Notes", path: "/Users/moi/Notes" }, ["Travail"], []);

describe("nombre de notes de chaque dossier", () => {
  it("un espace de travail s'ouvre sans compteur connu", () => {
    expect(opened).toMatchObject({ counts: {} });
  });

  it("les compteurs relus remplacent les anciens, par chemin, la racine étant le chemin vide", () => {
    const first = countsRefreshed(opened, [
      { folder: "", count: 4 },
      { folder: "Travail", count: 3 },
    ]);
    expect(first).toMatchObject({ counts: { "": 4, Travail: 3 } });
    const second = countsRefreshed(first, [{ folder: "Travail", count: 1 }]);
    expect(second).toMatchObject({ counts: { Travail: 1 } });
    expect(second.kind === "workspace" && Object.keys(second.counts)).toEqual(["Travail"]);
  });

  it("l'accueil n'a pas de compteurs", () => {
    expect(countsRefreshed(welcome, [{ folder: "", count: 1 }])).toBe(welcome);
  });
});
