import { describe, expect, it } from "vitest";
import { PALETTE } from "./palette";
import { type FileContentType, TYPE_COLORS, typeColor, typeColorVariable } from "./type-colors";

// Les types qu'une note (un fichier) peut avoir : `ContentType::FILES` côté Rust.
const FILE_TYPES: readonly FileContentType[] = [
  "note",
  "researchNotebook",
  "mindMap",
  "canvas",
  "crm",
  "crmCompany",
  "crmPerson",
  "crmAction",
  "crmProject",
  "agenda12",
  "agenda12Event",
  "reporting",
  "in",
  "out",
  "inboxItem",
];

describe("repère de type : la couleur de chaque type de contenu", () => {
  it("donne une couleur de la palette à chacun des types d'un fichier, et la table n'en a pas d'autre", () => {
    expect(Object.keys(TYPE_COLORS).sort()).toEqual([...FILE_TYPES].sort());
    for (const type of FILE_TYPES) expect(PALETTE).toContain(TYPE_COLORS[type]);
  });

  it("choisit la couleur de chaque famille de types", () => {
    expect(typeColor("note")).toBe("ardoise");
    expect(typeColor("researchNotebook")).toBe("bleu");
    expect(typeColor("mindMap")).toBe("vert");
    expect(typeColor("canvas")).toBe("orange");
    expect(typeColor("crm")).toBe("rose");
    expect(typeColor("agenda12")).toBe("turquoise");
    expect(typeColor("in")).toBe("bleu");
    expect(typeColor("out")).toBe("orange");
    expect(typeColor("inboxItem")).toBe("ardoise");
  });

  it("garde la couleur de son CRM aux fiches, et celle de son agenda 12 aux événements", () => {
    for (const type of ["crmCompany", "crmPerson", "crmAction", "crmProject"] as const)
      expect(typeColor(type)).toBe(typeColor("crm"));
    expect(typeColor("agenda12Event")).toBe(typeColor("agenda12"));
  });

  it("donne au reporting de la semaine le turquoise de l'Agenda 12, sans couleur nouvelle", () => {
    expect(typeColor("reporting")).toBe("turquoise");
    expect(typeColor("reporting")).toBe(typeColor("agenda12"));
    expect(typeColorVariable("reporting")).toBe("var(--palette-turquoise)");
    expect(PALETTE).toContain(typeColor("reporting"));
  });

  it("ne donne jamais la même couleur à deux familles différentes", () => {
    const families: FileContentType[] = [
      "note",
      "researchNotebook",
      "mindMap",
      "canvas",
      "crm",
      "agenda12",
    ];
    expect(new Set(families.map(typeColor)).size).toBe(families.length);
  });

  it("donne la couleur de la note à un type inconnu, à l'entrée et au nœud, et à un type absent", () => {
    for (const type of ["kanban", "entry", "node", "", "toString", "constructor", undefined])
      expect(typeColor(type)).toBe("ardoise");
  });

  it("écrit la couleur comme la variable de la palette du thème", () => {
    expect(typeColorVariable("mindMap")).toBe("var(--palette-vert)");
    expect(typeColorVariable("kanban")).toBe("var(--palette-ardoise)");
  });
});
