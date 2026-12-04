import { describe, expect, it } from "vitest";
import layout from "../../test-support/fiche-layout.json";
import { cardOfNote, cardToReveal, isCardPath } from "./crm-reveal";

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

  it("le dossier de la sorte de fiche se reconnaît à la casse près, comme dans Rust", () => {
    expect(cardToReveal("crmPerson", "Clients/Personnes/jean.md")?.kind).toBe("person");
    expect(cardToReveal("crmAction", "clients/ACTIONS/a.md")?.kind).toBe("action");
    expect(isCardPath("clients/Projets/a.md")).toBe(true);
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

describe("le chemin d'un fichier qui peut être une fiche de CRM", () => {
  it("est rangé sous le dossier d'une sorte de fiche, lui-même dans le dossier d'un CRM", () => {
    for (const folder of ["actions", "projets", "personnes", "entreprises"]) {
      expect(isCardPath(`clients/${folder}/a.md`)).toBe(true);
      expect(isCardPath(`Ventes/clients/${folder}/a.md`)).toBe(true);
    }
  });

  it("n'est pas une fiche sans dossier de CRM au-dessus, ni sous un autre dossier", () => {
    expect(isCardPath("actions/a.md")).toBe(false);
    expect(isCardPath("a.md")).toBe(false);
    expect(isCardPath("clients/notes/a.md")).toBe(false);
    expect(isCardPath("clients/actions/sous/a.md")).toBe(false);
  });
});

describe("la fiche de CRM ouverte comme une note (liens entrants, récentes, lien, ouverture rapide)", () => {
  const typed = (type: string) => `---\ntype: ${type}\n---\n# Titre\n`;

  it("se montre dans son CRM quand son texte la déclare et que son chemin est celui d'une fiche", () => {
    expect(cardOfNote("clients/personnes/jean.md", typed("crm-personne"))).toEqual({
      ...{ crm: "clients.md", kind: "person" },
      name: "jean",
    });
    expect(cardOfNote("clients/entreprises/acme.md", typed('"crm-entreprise"'))).toEqual({
      ...{ crm: "clients.md", kind: "company" },
      name: "acme",
    });
    expect(cardOfNote("Ventes/clients/actions/2026-11-24-devis.md", typed("crm-action"))).toEqual({
      ...{ crm: "Ventes/clients.md", kind: "action" },
      name: "2026-11-24-devis",
    });
    expect(cardOfNote("clients/projets/refonte.md", typed("crm-projet"))).toEqual({
      ...{ crm: "clients.md", kind: "project" },
      name: "refonte",
    });
  });

  it("n'est rien à montrer pour une note ordinaire, un autre type ou une fiche rangée ailleurs", () => {
    expect(cardOfNote("clients/personnes/jean.md", "# Jean\n")).toBeNull();
    expect(cardOfNote("clients/personnes/jean.md", typed("note"))).toBeNull();
    expect(cardOfNote("clients/personnes/jean.md", typed("crm"))).toBeNull();
    expect(cardOfNote("clients/actions/jean.md", typed("crm-personne"))).toBeNull();
    expect(cardOfNote("jean.md", typed("crm-personne"))).toBeNull();
    expect(cardOfNote("actions/a.md", typed("crm-action"))).toBeNull();
  });
});

describe("le rangement des fiches que Rust joue aussi", () => {
  // Les mêmes sorties sont jouées par `CrmKind::folder` et `CrmKind::name` (`crates/api/tests/ui_rules.rs`).
  it("reconnaît chaque sorte de fiche dans son sous-dossier, et nulle part ailleurs", () => {
    for (const { type, folder } of layout.kinds) {
      const content = `---\ntype: ${type}\n---\n# Titre\n`;
      expect(cardOfNote(`clients/${folder}/a.md`, content), type)?.toMatchObject({
        crm: "clients.md",
        name: "a",
      });
      expect(isCardPath(`clients/${folder}/a.md`), type).toBe(true);
      expect(cardOfNote(`clients/ailleurs/a.md`, content), type).toBeNull();
    }
  });
});
