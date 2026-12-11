import { describe, expect, it } from "vitest";
import { loadTypewriter, nextTypewriter, saveTypewriter } from "./typewriter-preference";
import { memoryStorage, refusingStorage } from "../../test-support/storage";

const broken = refusingStorage();

describe("réglage du mode machine à écrire", () => {
  it("passe de l'arrêt à la marche, et inversement", () => {
    expect(nextTypewriter("off")).toBe("on");
    expect(nextTypewriter("on")).toBe("off");
  });

  it("est retrouvé d'un lancement à l'autre, sous sa propre clé", () => {
    const storage = memoryStorage();
    saveTypewriter(storage, "on");
    expect([...storage.items]).toEqual([["malorean.typewriter", "on"]]);
    expect(loadTypewriter(storage)).toBe("on");
    saveTypewriter(storage, "off");
    expect([...storage.items]).toEqual([]);
    expect(loadTypewriter(storage)).toBe("off");
  });

  it("est arrêté au premier lancement ou si la valeur gardée est inconnue", () => {
    expect(loadTypewriter(memoryStorage())).toBe("off");
    expect(loadTypewriter(memoryStorage({ "malorean.typewriter": "oui" }))).toBe("off");
  });

  it("ne bloque rien si le stockage est refusé", () => {
    expect(loadTypewriter(broken)).toBe("off");
    expect(() => saveTypewriter(broken, "on")).not.toThrow();
    expect(() => saveTypewriter(broken, "off")).not.toThrow();
  });
});
