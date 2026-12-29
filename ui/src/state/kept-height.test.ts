import { describe, expect, it } from "vitest";
import { keptHeight } from "./kept-height";
import { memoryStorage, refusingStorage } from "../../test-support/storage";

const KEY = "malorean.folders-tree-height";
const kept = (storage = memoryStorage()) => keptHeight(storage, "folders-tree-height");

describe("hauteur gardée", () => {
  it("sans hauteur gardée, rien : la hauteur par défaut", () => {
    expect(kept().load()).toBeNull();
  });

  it("garde la hauteur en pixels entiers et la retrouve", () => {
    const storage = memoryStorage();
    kept(storage).save(312.6);
    expect(storage.items).toEqual(new Map([[KEY, "313"]]));
    expect(kept(storage).load()).toBe(313);
  });

  it("chaque zone a la sienne", () => {
    const storage = memoryStorage({ [KEY]: "300" });
    keptHeight(storage, "claude-input-height").save(120);
    expect(kept(storage).load()).toBe(300);
    expect(storage.items.get("malorean.claude-input-height")).toBe("120");
  });

  it("oublie la hauteur gardée", () => {
    const storage = memoryStorage({ [KEY]: "300" });
    kept(storage).forget();
    expect(storage.items.size).toBe(0);
    expect(kept(storage).load()).toBeNull();
  });

  it("une hauteur illisible, nulle ou négative est ignorée", () => {
    for (const value of ["haute", "", "0", "-40", "Infinity"])
      expect(kept(memoryStorage({ [KEY]: value })).load()).toBeNull();
  });

  it("un stockage refusé n'empêche rien", () => {
    const broken = keptHeight(refusingStorage(), "folders-tree-height");
    expect(broken.load()).toBeNull();
    expect(() => broken.save(300)).not.toThrow();
    expect(() => broken.forget()).not.toThrow();
  });
});
