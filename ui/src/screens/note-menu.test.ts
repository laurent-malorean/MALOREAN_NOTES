import { describe, expect, it } from "vitest";
import { noteMenu, renameLabel, withRename } from "./note-menu";

describe("menu d'une note", () => {
  it("propose de l'ouvrir dans un nouvel onglet, à gauche, à droite, ou de la fermer", () => {
    const asked: string[] = [];
    const entries = noteMenu({
      place: (placement) => asked.push(placement),
      close: () => asked.push("fermer"),
    });
    expect(entries.map((entry) => entry.label)).toEqual([
      "Ouvrir dans un nouvel onglet",
      "Ouvrir à gauche",
      "Ouvrir à droite",
      "Fermer",
    ]);
    for (const entry of entries) entry.run();
    expect(asked).toEqual(["newTab", "left", "right", "fermer"]);
  });

  it("sur un onglet, propose « Fermer les autres » puis « Fermer tout » juste sous « Fermer », avec l'icône de la croix", () => {
    const asked: string[] = [];
    const entries = noteMenu({
      place: () => undefined,
      close: () => undefined,
      closing: {
        others: () => asked.push("les autres"),
        all: () => asked.push("tout"),
        alone: false,
      },
      rename: () => undefined,
    });
    expect(entries.map((entry) => entry.label)).toEqual([
      "Ouvrir dans un nouvel onglet",
      "Ouvrir à gauche",
      "Ouvrir à droite",
      "Fermer",
      "Fermer les autres",
      "Fermer tout",
      "Renommer…",
    ]);
    expect(entries.slice(4, 6).map((entry) => entry.icon)).toEqual(["close", "close"]);
    expect(entries.map((entry) => entry.disabled === true)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    entries[4]?.run();
    entries[5]?.run();
    expect(asked).toEqual(["les autres", "tout"]);
  });

  it("pour un onglet seul dans sa colonne, « Fermer les autres » est grisé et « Fermer tout » reste", () => {
    const entries = noteMenu({
      place: () => undefined,
      close: () => undefined,
      closing: { others: () => undefined, all: () => undefined, alone: true },
    });
    expect(entries.map((entry) => [entry.label, entry.disabled === true])).toEqual([
      ["Ouvrir dans un nouvel onglet", false],
      ["Ouvrir à gauche", false],
      ["Ouvrir à droite", false],
      ["Fermer", false],
      ["Fermer les autres", true],
      ["Fermer tout", false],
    ]);
  });

  it("propose « Renommer… », avec l'icône du crayon, quand on peut renommer la note", () => {
    const asked: string[] = [];
    const entries = noteMenu({
      place: () => undefined,
      close: () => undefined,
      rename: () => asked.push("renommer"),
    });
    expect(renameLabel()).toBe("Renommer…");
    expect(entries.map((entry) => entry.label)).toEqual([
      "Ouvrir dans un nouvel onglet",
      "Ouvrir à gauche",
      "Ouvrir à droite",
      "Fermer",
      "Renommer…",
    ]);
    const rename = entries[4];
    expect(rename?.icon).toBe("edit");
    rename?.run();
    expect(asked).toEqual(["renommer"]);
  });
});

describe("« Renommer… » dans un menu qui s'ouvre après la question posée à l'application", () => {
  const offer = (available: boolean | Error) => {
    const started: string[] = [];
    return {
      started,
      renaming: {
        available: async (path: string) => {
          if (available instanceof Error) throw available;
          return available && path !== "";
        },
        start: (path: string) => started.push(path),
      },
    };
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("sans de quoi renommer, le menu s'ouvre tout de suite, sans « Renommer… »", () => {
    const shown: ((() => void) | undefined)[] = [];
    withRename("a.md", undefined, (rename) => shown.push(rename));
    expect(shown).toEqual([undefined]);
  });

  it("quand la note peut être renommée, le menu reçoit de quoi la renommer", async () => {
    const { renaming, started } = offer(true);
    const shown: ((() => void) | undefined)[] = [];
    withRename("a.md", renaming, (rename) => shown.push(rename));
    expect(shown).toEqual([]);
    await settle();
    expect(shown).toHaveLength(1);
    shown[0]?.();
    expect(started).toEqual(["a.md"]);
  });

  it("quand elle ne peut pas l'être, ou que la question échoue, le menu s'ouvre sans « Renommer… »", async () => {
    for (const available of [false, new Error("échec")]) {
      const { renaming } = offer(available);
      const shown: ((() => void) | undefined)[] = [];
      withRename("a.md", renaming, (rename) => shown.push(rename));
      await settle();
      expect(shown).toEqual([undefined]);
    }
  });
});
