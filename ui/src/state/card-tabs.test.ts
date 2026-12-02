import { describe, expect, it } from "vitest";
import type { Columns } from "./columns";
import { cardTabsConverted } from "./card-tabs";

const tab = (id: number, note: string, title: string | null = null) => ({ id, note, title });

/** Une colonne : une note, la fiche d'une personne (active) ; une autre colonne : le CRM et la fiche d'une entreprise. */
const saved: Columns = {
  list: [
    {
      id: 0,
      tabs: [tab(1, "a.md", "A"), tab(2, "clients/personnes/jean.md", "Jean")],
      activeTab: 2,
      width: 0.5,
    },
    {
      id: 3,
      tabs: [tab(4, "clients.md", "Clients"), tab(5, "clients/entreprises/acme.md", "Acme")],
      activeTab: 5,
      width: 0.5,
    },
  ],
  active: 0,
  nextId: 6,
};

const CRMS = new Map([
  ["clients/personnes/jean.md", "clients.md"],
  ["clients/entreprises/acme.md", "clients.md"],
]);

describe("onglets de fiche déjà enregistrés", () => {
  it("sans onglet de fiche, les colonnes ne changent pas (même objet)", () => {
    expect(cardTabsConverted(saved, new Map())).toBe(saved);
  });

  it("l'onglet d'une fiche montre son CRM, à la même place, actif comme avant, sans titre périmé", () => {
    const converted = cardTabsConverted(saved, CRMS);
    expect(converted.list[0]?.tabs).toEqual([tab(1, "a.md", "A"), tab(2, "clients.md", null)]);
    expect(converted.list[0]?.activeTab).toBe(2);
  });

  it("un CRM déjà ouvert dans la colonne absorbe l'onglet de la fiche, qui devient celui du CRM actif", () => {
    const converted = cardTabsConverted(saved, CRMS);
    expect(converted.list[1]?.tabs).toEqual([tab(4, "clients.md", "Clients")]);
    expect(converted.list[1]?.activeTab).toBe(4);
  });

  it("l'onglet d'une fiche non active qui double le CRM disparaît sans changer l'onglet actif", () => {
    const columns: Columns = {
      list: [
        {
          id: 0,
          tabs: [tab(1, "clients/personnes/jean.md"), tab(2, "clients.md"), tab(3, "b.md")],
          activeTab: 3,
          width: 1,
        },
      ],
      active: 0,
      nextId: 4,
    };
    const converted = cardTabsConverted(columns, CRMS);
    expect(converted.list[0]?.tabs.map((t) => t.note)).toEqual(["clients.md", "b.md"]);
    expect(converted.list[0]?.activeTab).toBe(3);
  });

  it("deux fiches du même CRM dans une colonne n'y font qu'un onglet du CRM", () => {
    const columns: Columns = {
      list: [
        {
          id: 0,
          tabs: [tab(1, "clients/personnes/jean.md"), tab(2, "clients/entreprises/acme.md")],
          activeTab: 2,
          width: 1,
        },
      ],
      active: 0,
      nextId: 3,
    };
    const converted = cardTabsConverted(columns, CRMS);
    expect(converted.list[0]?.tabs.map((t) => t.id)).toEqual([1]);
    expect(converted.list[0]?.activeTab).toBe(1);
  });

  it("garde les colonnes, la colonne active, la largeur et l'identifiant suivant", () => {
    const converted = cardTabsConverted(saved, CRMS);
    expect(converted.active).toBe(0);
    expect(converted.nextId).toBe(6);
    expect(converted.list.map((c) => [c.id, c.width])).toEqual([
      [0, 0.5],
      [3, 0.5],
    ]);
  });
});
