import { describe, expect, it } from "vitest";
import {
  type Column,
  type Columns,
  activeTabClosed,
  closableTabs,
  columnActivated,
  columnSplit,
  noteClosed,
  noteFollowed,
  noteShown,
  notesRemoved,
  tabClosed,
  tabDropped,
  tabPinToggled,
  tabPlaced,
  tabsClosed,
} from "./columns";

const tab = (id: number, note: string) => ({ id, note, title: null });

/**
 * Trois colonnes : à gauche `a`, `b`, `c` (actif : `b`), au milieu `d` et `e` (actif : `e`, colonne
 * active), à droite `f` seul.
 */
const three: Columns = {
  list: [
    { id: 0, tabs: [tab(1, "a.md"), tab(2, "b.md"), tab(3, "c.md")], activeTab: 2, width: 0.4 },
    { id: 10, tabs: [tab(11, "d.md"), tab(12, "e.md")], activeTab: 12, width: 0.4 },
    { id: 20, tabs: [tab(21, "f.md")], activeTab: 21, width: 0.2 },
  ],
  active: 10,
  nextId: 30,
};
const column = (columns: Columns, index: number) => columns.list[index] as Column;
const ids = (c: Column) => c.tabs.map((t) => t.id);

describe("fermer les autres onglets", () => {
  it("ne garde que l'onglet visé dans sa colonne, qui devient son onglet actif", () => {
    const next = tabsClosed(three, 1, "others");
    expect(ids(column(next, 0))).toEqual([1]);
    expect(column(next, 0).activeTab).toBe(1);
  });

  it("l'onglet visé rend sa colonne active", () => {
    expect(tabsClosed(three, 1, "others").active).toBe(0);
    expect(tabsClosed(three, 12, "others").active).toBe(10);
  });

  it("les onglets des autres colonnes, leur onglet actif et les largeurs ne changent pas", () => {
    const next = tabsClosed(three, 1, "others");
    expect(column(next, 1)).toBe(column(three, 1));
    expect(column(next, 2)).toBe(column(three, 2));
    expect(next.list.map((c) => c.width)).toEqual([0.4, 0.4, 0.2]);
    expect(next.nextId).toBe(three.nextId);
  });

  it("garde l'onglet visé, même quand il n'est pas l'onglet actif de sa colonne", () => {
    expect(column(tabsClosed(three, 3, "others"), 0).activeTab).toBe(3);
    expect(ids(column(tabsClosed(three, 3, "others"), 0))).toEqual([3]);
  });

  it("un onglet seul dans sa colonne, ou inconnu, ne change rien", () => {
    expect(tabsClosed(three, 21, "others")).toBe(three);
    expect(tabsClosed(three, 99, "others")).toBe(three);
  });

  it("jamais une colonne n'est fermée, même quand elle n'est pas la colonne active", () => {
    const next = tabsClosed(columnActivated(three, 20), 11, "others");
    expect(next.list.map((c) => c.id)).toEqual([0, 10, 20]);
  });
});

describe("fermer tout", () => {
  it("ferme tous les onglets de la colonne, qui se ferme avec ses voisines qui se partagent sa largeur", () => {
    const next = tabsClosed(three, 2, "all");
    expect(next.list.map((c) => c.id)).toEqual([10, 20]);
    expect(next.list[0]?.width).toBeCloseTo(0.8, 9);
    expect(next.list[1]?.width).toBeCloseTo(0.2, 9);
  });

  it("les onglets des autres colonnes ne changent pas", () => {
    const next = tabsClosed(three, 2, "all");
    expect(column(next, 0)).toEqual({ ...column(three, 1), width: column(next, 0).width });
    expect(ids(column(next, 0))).toEqual([11, 12]);
    expect(column(next, 0).activeTab).toBe(12);
  });

  it("la colonne fermée, si elle est active, laisse la place à sa voisine de droite, sinon de gauche", () => {
    expect(tabsClosed(three, 11, "all").active).toBe(20);
    const right = tabsClosed(columnActivated(three, 20), 21, "all");
    expect(right.active).toBe(10);
    expect(tabsClosed(three, 1, "all").active).toBe(10);
  });

  it("la dernière colonne reste, sans onglet", () => {
    const alone: Columns = {
      list: [{ id: 0, tabs: [tab(1, "a.md"), tab(2, "b.md")], activeTab: 2, width: 1 }],
      active: 0,
      nextId: 3,
    };
    expect(tabsClosed(alone, 1, "all")).toEqual({
      list: [{ id: 0, tabs: [], activeTab: null, width: 1 }],
      active: 0,
      nextId: 3,
    });
  });

  it("une colonne vide à côté d'elle n'est pas fermée", () => {
    const withEmpty: Columns = {
      ...three,
      list: [...three.list, { id: 30, tabs: [], activeTab: null, width: 0.1 }],
    };
    expect(tabsClosed(withEmpty, 21, "all").list.map((c) => c.id)).toEqual([0, 10, 30]);
  });

  it("un onglet inconnu ne change rien", () => {
    expect(tabsClosed(three, 99, "all")).toBe(three);
  });
});

describe("fermer les onglets à droite, à gauche", () => {
  it("ferme les onglets de ce côté dans la colonne, l'onglet visé et l'autre côté restent", () => {
    expect(ids(column(tabsClosed(three, 2, "right"), 0))).toEqual([1, 2]);
    expect(ids(column(tabsClosed(three, 2, "left"), 0))).toEqual([2, 3]);
  });

  it("l'onglet actif reste actif s'il n'est pas fermé, et les autres colonnes ne changent pas", () => {
    const next = tabsClosed(three, 2, "left");
    expect(column(next, 0).activeTab).toBe(2);
    expect(next.active).toBe(10);
    expect(column(next, 1)).toBe(column(three, 1));
  });

  it("si l'onglet actif est fermé, l'onglet visé devient actif, et sa colonne aussi", () => {
    const next = tabsClosed(tabPinToggled(three, 1), 3, "left");
    expect(ids(column(next, 0))).toEqual([1, 3]);
    expect(column(next, 0).activeTab).toBe(3);
    expect(next.active).toBe(0);
    expect(column(tabsClosed(three, 1, "right"), 0).activeTab).toBe(1);
  });

  it("sans onglet de ce côté, ou pour un onglet inconnu, rien ne change", () => {
    expect(tabsClosed(three, 3, "right")).toBe(three);
    expect(tabsClosed(three, 1, "left")).toBe(three);
    expect(tabsClosed(three, 99, "right")).toBe(three);
    expect(tabsClosed(three, 99, "left")).toBe(three);
  });
});

describe("onglet épinglé", () => {
  /** `b` (actif de la colonne de gauche) est épinglé, et cette colonne est active. */
  const pinned = columnActivated(tabPinToggled(three, 2), 0);

  it("s'épingle, puis se désépingle, sans changer de place ; un onglet inconnu ne change rien", () => {
    expect(column(pinned, 0).tabs.map((t) => t.pinned === true)).toEqual([false, true, false]);
    expect(ids(column(pinned, 0))).toEqual([1, 2, 3]);
    const back = tabPinToggled(pinned, 2);
    expect(column(back, 0).tabs.some((t) => t.pinned === true)).toBe(false);
    expect(tabPinToggled(three, 99)).toEqual(three);
  });

  it("ne se ferme ni par sa croix, ni par ⌘W, ni par le menu de sa note", () => {
    expect(tabClosed(pinned, 2)).toBe(pinned);
    expect(activeTabClosed(pinned)).toBe(pinned);
    expect(noteClosed(pinned, "b.md")).toBe(pinned);
  });

  it("le menu de sa note ferme un autre onglet, non épinglé, sur la même note", () => {
    const twice = tabPlaced(pinned, 2, "newTab");
    expect(ids(column(twice, 0))).toEqual([1, 2, 30, 3]);
    expect(ids(column(noteClosed(twice, "b.md"), 0))).toEqual([1, 2, 3]);
  });

  it("reste quand on ferme à droite, à gauche, les autres ou tout", () => {
    expect(ids(column(tabsClosed(pinned, 1, "right"), 0))).toEqual([1, 2]);
    expect(ids(column(tabsClosed(pinned, 3, "left"), 0))).toEqual([2, 3]);
    expect(ids(column(tabsClosed(pinned, 1, "others"), 0))).toEqual([1, 2]);
    const all = tabsClosed(pinned, 1, "all");
    expect(all.list.map((c) => c.id)).toEqual([0, 10, 20]);
    expect(ids(column(all, 0))).toEqual([2]);
    expect(column(all, 0).activeTab).toBe(2);
  });

  it("n'est pas compté parmi les onglets que le menu peut fermer", () => {
    const count = (tabId: number) =>
      (["right", "left", "others", "all"] as const).map(
        (group) => closableTabs(column(pinned, 0), tabId, group).length,
      );
    expect(count(1)).toEqual([1, 0, 1, 2]);
    expect(count(2)).toEqual([1, 1, 2, 2]);
    expect(count(3)).toEqual([0, 1, 1, 2]);
  });

  it("garde sa note : une autre note, ou un lien suivi, s'ouvre dans un nouvel onglet à côté", () => {
    for (const next of [noteShown(pinned, "z.md"), noteFollowed(pinned, "z.md", null)]) {
      expect(column(next, 0).tabs.map((t) => t.note)).toEqual(["a.md", "b.md", "z.md", "c.md"]);
      expect(column(next, 0).activeTab).toBe(30);
      expect(column(next, 0).tabs[2]?.pinned).toBeUndefined();
    }
  });

  it("un lien suivi vers sa propre note, ou vers une note déjà ouverte à côté, n'ouvre rien de plus", () => {
    expect(ids(column(noteFollowed(pinned, "b.md", null), 0))).toEqual([1, 2, 3]);
    const other = noteFollowed(pinned, "c.md", null);
    expect(ids(column(other, 0))).toEqual([1, 2, 3]);
    expect(column(other, 0).activeTab).toBe(3);
  });

  it("se glisse dans une autre colonne et y reste épinglé", () => {
    const moved = tabDropped(pinned, 2, { column: 10, before: null });
    expect(ids(column(moved, 0))).toEqual([1, 3]);
    expect(column(moved, 1).tabs.at(-1)).toMatchObject({ id: 2, pinned: true });
  });

  it("diviser la colonne ouvre sa note dans un onglet qui n'est pas épinglé", () => {
    const split = columnSplit({ list: [column(pinned, 0)], active: 0, nextId: 30 });
    expect(column(split, 1).tabs[0]?.note).toBe("b.md");
    expect(column(split, 1).tabs[0]?.pinned).not.toBe(true);
    expect(column(split, 0).tabs[1]?.pinned).toBe(true);
  });

  it("se ferme quand sa note part à la corbeille", () => {
    expect(
      ids(
        column(
          notesRemoved(pinned, (n) => n === "b.md"),
          0,
        ),
      ),
    ).toEqual([1, 3]);
  });
});
