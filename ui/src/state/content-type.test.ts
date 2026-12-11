import { describe, expect, it } from "vitest";
import { contentTypeLabel, fileTypeOf, placeLabel, titleWithType, typeIcon } from "./content-type";

describe("type de contenu", () => {
  it("chaque type a son nom", () => {
    expect(contentTypeLabel("note")).toBe("Note");
    expect(contentTypeLabel("researchNotebook")).toBe("Cahier de recherche");
    expect(contentTypeLabel("entry")).toBe("Entrée");
  });

  it("le CRM et ses fiches ont leur nom", () => {
    expect(contentTypeLabel("crm")).toBe("CRM");
    expect(contentTypeLabel("crmCompany")).toBe("Entreprise");
    expect(contentTypeLabel("crmPerson")).toBe("Personne");
    expect(contentTypeLabel("crmAction")).toBe("Action");
    expect(contentTypeLabel("crmProject")).toBe("Projet");
  });

  it("l'agenda 12 et ses événements ont leur nom", () => {
    expect(contentTypeLabel("agenda12")).toBe("Agenda 12");
    expect(contentTypeLabel("agenda12Event")).toBe("Événement");
    expect(contentTypeLabel("reporting")).toBe("Reporting");
  });

  it("un IN et un OUT ont leur nom et le dessin de l'IN/OUT", () => {
    expect(contentTypeLabel("in")).toBe("IN");
    expect(contentTypeLabel("out")).toBe("OUT");
    expect(typeIcon("in")).toBe("in-out");
    expect(typeIcon("out")).toBe("in-out");
  });

  it("un élément de l'Inbox a son nom et le dessin d'une note", () => {
    expect(contentTypeLabel("inboxItem")).toBe("Inbox");
    expect(typeIcon("inboxItem")).toBe("note");
  });

  it("un événement est suivi du titre de son agenda 12", () => {
    expect(placeLabel("agenda12Event", "Salons")).toBe("Événement · Salons");
  });

  it("une fiche est suivie du titre de son CRM", () => {
    expect(placeLabel("crmPerson", "Clients")).toBe("Personne · Clients");
  });

  it("une entrée est suivie du titre de son cahier, une note de rien", () => {
    expect(placeLabel("entry", "Levures")).toBe("Entrée · Levures");
    expect(placeLabel("note", null)).toBe("Note");
  });
});

describe("titre précédé de son type", () => {
  it("un contenu typé (fiche du CRM, CRM, agenda 12) : « Type · titre »", () => {
    expect(titleWithType("crmAction", "Devis")).toBe("Action · Devis");
    expect(titleWithType("crmProject", "Refonte")).toBe("Projet · Refonte");
    expect(titleWithType("agenda12Event", "Salon")).toBe("Événement · Salon");
  });

  it("une note, ou un contenu dont le type est inconnu : le titre seul", () => {
    expect(titleWithType("note", "Lundi")).toBe("Lundi");
    expect(titleWithType(undefined, "Lundi")).toBe("Lundi");
  });
});

describe("le dessin et la couleur d'un type de contenu", () => {
  it("chaque type a le dessin du menu de création, un nœud celui de sa carte, une entrée celui de son cahier", () => {
    expect(typeIcon("note")).toBe("note");
    expect(typeIcon("researchNotebook")).toBe("notebook");
    expect(typeIcon("entry")).toBe("notebook");
    expect(typeIcon("mindMap")).toBe("mind-map");
    expect(typeIcon("node")).toBe("mind-map");
    expect(typeIcon("canvas")).toBe("canvas");
    expect(typeIcon("crmAction")).toBe("crm");
    expect(typeIcon("agenda12Event")).toBe("agenda-12");
  });

  it("un nœud prend le type de fichier de sa carte, une entrée celui de son cahier, le reste le sien", () => {
    expect(fileTypeOf("node")).toBe("mindMap");
    expect(fileTypeOf("entry")).toBe("researchNotebook");
    expect(fileTypeOf("canvas")).toBe("canvas");
    expect(fileTypeOf("note")).toBe("note");
  });
});
