import { describe, expect, it } from "vitest";
import { cardOfFicheNote, cardToReveal } from "./crm-reveal";

describe("la fiche d'un CRM que la recherche fait ouvrir dans son CRM", () => {
  it("une action se montre dans le CRM dont son chemin donne le fichier, sous sa référence", () => {
    expect(cardToReveal("crmAction", "clients/actions/2026-11-24-devis.md")).toEqual({
      ...{ crm: "clients.md", kind: "action" },
      name: "2026-11-24-devis",
    });
    expect(cardToReveal("crmAction", "Ventes/clients/actions/a.md")).toEqual({
      ...{ crm: "Ventes/clients.md", kind: "action" },
      name: "a",
    });
  });

  it("un projet se montre de même, sous son nom de fichier", () => {
    expect(cardToReveal("crmProject", "clients/projets/refonte.md")).toEqual({
      ...{ crm: "clients.md", kind: "project" },
      name: "refonte",
    });
  });

  it("une personne ou une entreprise se montre de même, dans le CRM dont son chemin donne le fichier", () => {
    expect(cardToReveal("crmPerson", "clients/personnes/jean.md")).toEqual({
      ...{ crm: "clients.md", kind: "person" },
      name: "jean",
    });
    expect(cardToReveal("crmCompany", "Ventes/clients/entreprises/acme.md")).toEqual({
      ...{ crm: "Ventes/clients.md", kind: "company" },
      name: "acme",
    });
  });

  it("le CRM et une note s'ouvrent comme une note : rien à montrer", () => {
    expect(cardToReveal("crm", "clients.md")).toBeNull();
    expect(cardToReveal("note", "clients/actions/a.md")).toBeNull();
    expect(cardToReveal("note", "clients/personnes/a.md")).toBeNull();
  });

  it("une action hors du dossier de son CRM n'a pas de CRM : rien à montrer", () => {
    expect(cardToReveal("crmAction", "actions/a.md")).toBeNull();
    expect(cardToReveal("crmAction", "a.md")).toBeNull();
    expect(cardToReveal("crmAction", "clients/projets/a.md")).toBeNull();
    expect(cardToReveal("crmProject", "clients/actions/a.md")).toBeNull();
    expect(cardToReveal("crmPerson", "personnes/a.md")).toBeNull();
    expect(cardToReveal("crmPerson", "clients/entreprises/a.md")).toBeNull();
    expect(cardToReveal("crmCompany", "clients/personnes/a.md")).toBeNull();
  });
});

describe("la fiche d'une personne ou d'une entreprise ouverte comme une note (lien, liens entrants)", () => {
  const PERSON = "---\ntype: crm-personne\n---\n# Jean\n";
  const COMPANY = '---\ntype: "crm-entreprise"\n---\n# Acme\n';

  it("se montre dans son CRM quand son texte la déclare et que son chemin est celui d'une fiche", () => {
    expect(cardOfFicheNote("clients/personnes/jean.md", PERSON)).toEqual({
      ...{ crm: "clients.md", kind: "person" },
      name: "jean",
    });
    expect(cardOfFicheNote("clients/entreprises/acme.md", COMPANY)).toEqual({
      ...{ crm: "clients.md", kind: "company" },
      name: "acme",
    });
  });

  it("n'est rien à montrer pour une note ordinaire, une action ou une fiche rangée ailleurs", () => {
    expect(cardOfFicheNote("clients/personnes/jean.md", "# Jean\n")).toBeNull();
    expect(cardOfFicheNote("clients/actions/jean.md", PERSON)).toBeNull();
    expect(cardOfFicheNote("jean.md", PERSON)).toBeNull();
  });
});
