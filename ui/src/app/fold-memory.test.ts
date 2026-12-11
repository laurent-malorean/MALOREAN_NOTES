import { describe, expect, it } from "vitest";
import { workspaceScreen } from "../../test-support/app-fixture";
import { welcome } from "../state/screen";
import { createFoldMemory } from "./fold-memory";
import { memoryStorage } from "../../test-support/storage";

describe("dossiers pliés gardés", () => {
  it("garde les dossiers pliés de l'espace de travail affiché, et les rend pour lui", () => {
    const storage = memoryStorage();
    const memory = createFoldMemory(storage);
    memory.save(workspaceScreen([], (screen) => ({ ...screen, folded: ["Travail"] })));
    expect(storage.items.get("malorean.folded:/lib")).toBe('["Travail"]');
    expect(memory.load("/lib")).toEqual(["Travail"]);
    expect(memory.load("/autre")).toEqual([]);
  });

  it("sur l'accueil, ne garde rien", () => {
    const storage = memoryStorage();
    createFoldMemory(storage).save(welcome);
    expect(storage.items.size).toBe(0);
  });
});
