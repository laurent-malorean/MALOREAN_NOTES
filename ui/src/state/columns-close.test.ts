import { describe, expect, it } from "vitest";
import {
  type Column,
  type Columns,
  columnActivated,
  columnTabsClosed,
  otherTabsClosed,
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
    const next = otherTabsClosed(three, 1);
    expect(ids(column(next, 0))).toEqual([1]);
    expect(column(next, 0).activeTab).toBe(1);
  });

  it("l'onglet visé rend sa colonne active", () => {
    expect(otherTabsClosed(three, 1).active).toBe(0);
    expect(otherTabsClosed(three, 12).active).toBe(10);
  });

  it("les onglets des autres colonnes, leur onglet actif et les largeurs ne changent pas", () => {
    const next = otherTabsClosed(three, 1);
    expect(column(next, 1)).toBe(column(three, 1));
    expect(column(next, 2)).toBe(column(three, 2));
    expect(next.list.map((c) => c.width)).toEqual([0.4, 0.4, 0.2]);
    expect(next.nextId).toBe(three.nextId);
  });

  it("garde l'onglet visé, même quand il n'est pas l'onglet actif de sa colonne", () => {
    expect(column(otherTabsClosed(three, 3), 0).activeTab).toBe(3);
    expect(ids(column(otherTabsClosed(three, 3), 0))).toEqual([3]);
  });

  it("un onglet seul dans sa colonne, ou inconnu, ne change rien", () => {
    expect(otherTabsClosed(three, 21)).toBe(three);
    expect(otherTabsClosed(three, 99)).toBe(three);
  });

  it("jamais une colonne n'est fermée, même quand elle n'est pas la colonne active", () => {
    const next = otherTabsClosed(columnActivated(three, 20), 11);
    expect(next.list.map((c) => c.id)).toEqual([0, 10, 20]);
  });
});

describe("fermer tout", () => {
  it("ferme tous les onglets de la colonne, qui se ferme avec ses voisines qui se partagent sa largeur", () => {
    const next = columnTabsClosed(three, 2);
    expect(next.list.map((c) => c.id)).toEqual([10, 20]);
    expect(next.list[0]?.width).toBeCloseTo(0.8, 9);
    expect(next.list[1]?.width).toBeCloseTo(0.2, 9);
  });

  it("les onglets des autres colonnes ne changent pas", () => {
    const next = columnTabsClosed(three, 2);
    expect(column(next, 0)).toEqual({ ...column(three, 1), width: column(next, 0).width });
    expect(ids(column(next, 0))).toEqual([11, 12]);
    expect(column(next, 0).activeTab).toBe(12);
  });

  it("la colonne fermée, si elle est active, laisse la place à sa voisine de droite, sinon de gauche", () => {
    expect(columnTabsClosed(three, 11).active).toBe(20);
    const right = columnTabsClosed(columnActivated(three, 20), 21);
    expect(right.active).toBe(10);
    expect(columnTabsClosed(three, 1).active).toBe(10);
  });

  it("la dernière colonne reste, sans onglet", () => {
    const alone: Columns = {
      list: [{ id: 0, tabs: [tab(1, "a.md"), tab(2, "b.md")], activeTab: 2, width: 1 }],
      active: 0,
      nextId: 3,
    };
    expect(columnTabsClosed(alone, 1)).toEqual({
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
    expect(columnTabsClosed(withEmpty, 21).list.map((c) => c.id)).toEqual([0, 10, 30]);
  });

  it("un onglet inconnu ne change rien", () => {
    expect(columnTabsClosed(three, 99)).toBe(three);
  });
});
