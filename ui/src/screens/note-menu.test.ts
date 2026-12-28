import { describe, expect, it } from "vitest";
import type { TabGroup } from "../state/columns";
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

  /** Le menu d'un onglet, épinglé ou non, dont seuls les groupes `closable` ont un onglet à fermer. */
  function tabMenu(pinned: boolean, closable: readonly TabGroup[]) {
    const asked: string[] = [];
    const entries = noteMenu({
      place: () => undefined,
      close: () => asked.push("fermer"),
      tab: {
        pinned,
        togglePin: () => asked.push("épingle"),
        closable: (group) => closable.includes(group),
        closeGroup: (group) => asked.push(group),
      },
      rename: () => undefined,
    });
    return { asked, entries };
  }

  it("sur un onglet, propose de l'épingler, puis de fermer à droite, à gauche, les autres ou tout sous « Fermer »", () => {
    const { asked, entries } = tabMenu(false, ["right", "left", "others", "all"]);
    expect(entries.map((entry) => [entry.label, entry.icon, entry.disabled === true])).toEqual([
      ["Ouvrir dans un nouvel onglet", "new-tab", false],
      ["Ouvrir à gauche", "open-left", false],
      ["Ouvrir à droite", "open-right", false],
      ["Épingler l'onglet", "pin", false],
      ["Fermer", "close", false],
      ["Fermer les onglets à droite", "close", false],
      ["Fermer les onglets à gauche", "close", false],
      ["Fermer les autres", "close", false],
      ["Fermer tout", "close", false],
      ["Renommer…", "edit", false],
    ]);
    for (const entry of entries.slice(3, 9)) entry.run();
    expect(asked).toEqual(["épingle", "fermer", "right", "left", "others", "all"]);
  });

  it("chaque choix qui n'a rien à fermer est grisé, les autres non", () => {
    for (const group of ["right", "left", "others", "all"] as const) {
      const { entries } = tabMenu(false, [group]);
      const open = entries.slice(5, 9).filter((entry) => entry.disabled !== true);
      expect(open).toHaveLength(1);
      open[0]?.run();
    }
  });

  it("pour un onglet épinglé, propose de le désépingler et grise « Fermer »", () => {
    const { entries } = tabMenu(true, ["others"]);
    expect(entries[3]).toMatchObject({ label: "Désépingler l'onglet", icon: "unpin" });
    expect(entries[4]).toMatchObject({ label: "Fermer", disabled: true });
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
