import { describe, expect, it } from "vitest";
import { cardToReveal } from "./crm-reveal";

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

  it("une personne, une entreprise, le CRM et une note s'ouvrent comme une note : rien à montrer", () => {
    expect(cardToReveal("crmPerson", "clients/personnes/jean.md")).toBeNull();
    expect(cardToReveal("crmCompany", "clients/entreprises/acme.md")).toBeNull();
    expect(cardToReveal("crm", "clients.md")).toBeNull();
    expect(cardToReveal("note", "clients/actions/a.md")).toBeNull();
  });

  it("une action hors du dossier de son CRM n'a pas de CRM : rien à montrer", () => {
    expect(cardToReveal("crmAction", "actions/a.md")).toBeNull();
    expect(cardToReveal("crmAction", "a.md")).toBeNull();
    expect(cardToReveal("crmAction", "clients/projets/a.md")).toBeNull();
    expect(cardToReveal("crmProject", "clients/actions/a.md")).toBeNull();
  });
});
