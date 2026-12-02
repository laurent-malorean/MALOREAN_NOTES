import { describe, expect, it } from "vitest";
import { fakeColumns, fakePane } from "../../test-support/app-fixture";
import type { NoteContent } from "../bridge";
import { columnsStarted, noteOpened } from "../state/columns";
import { createCardOpening } from "./crm-card-opening";

const typed = (type: string) => `---\ntype: ${type}\n---\n# Titre\n`;

/** Les fichiers de l'espace d'essai ; un chemin absent est introuvable. */
const FILES: Record<string, string> = {
  "clients.md": typed("crm"),
  "clients/actions/devis.md": typed("crm-action"),
  "clients/projets/refonte.md": typed("crm-projet"),
  "clients/personnes/jean.md": typed("crm-personne"),
  "clients/entreprises/acme.md": typed("crm-entreprise"),
  "clients/personnes/simple.md": "# Une note rangée comme une fiche\n",
  "perdu/personnes/zoe.md": typed("crm-personne"),
  "faux/actions/a.md": typed("crm-action"),
  "faux.md": "# Pas un CRM\n",
  "a.md": "# Note\n",
};

function setup() {
  const columns = fakeColumns(noteOpened(columnsStarted, "a.md"));
  const reads: string[] = [];
  const pane = fakePane("a.md", []);
  columns.panes.set(0, pane);
  const cards = createCardOpening({
    backend: {
      readNote: async (path) => {
        reads.push(path);
        const text = FILES[path];
        if (text === undefined) throw new Error("Note introuvable");
        return { path, content: text, title: "", fingerprint: "" } satisfies NoteContent;
      },
    },
    columns: columns.open,
  });
  return { cards, columns, reads, pane };
}

describe("fiche de CRM ouverte par son chemin", () => {
  it("chaque sorte de fiche rangée dans son CRM se montre dans ce CRM", async () => {
    const { cards } = setup();
    expect(await cards.cardAt("clients/actions/devis.md")).toEqual({
      ...{ crm: "clients.md", kind: "action" },
      name: "devis",
    });
    expect((await cards.cardAt("clients/projets/refonte.md"))?.kind).toBe("project");
    expect((await cards.cardAt("clients/personnes/jean.md"))?.kind).toBe("person");
    expect((await cards.cardAt("clients/entreprises/acme.md"))?.kind).toBe("company");
  });

  it("une note, une note rangée comme une fiche, un CRM introuvable ou qui n'en est pas un : rien à montrer", async () => {
    const { cards } = setup();
    expect(await cards.cardAt("a.md")).toBeNull();
    expect(await cards.cardAt("clients/personnes/simple.md")).toBeNull();
    expect(await cards.cardAt("perdu/personnes/zoe.md")).toBeNull();
    expect(await cards.cardAt("faux/actions/a.md")).toBeNull();
    expect(await cards.cardAt("clients/actions/disparue.md")).toBeNull();
  });

  it("ne lit rien pour un chemin qui n'est pas celui d'une fiche", async () => {
    const t = setup();
    await t.cards.cardAt("a.md");
    await t.cards.cardAt("clients.md");
    expect(t.reads).toEqual([]);
  });

  it("lit la fiche, puis son CRM", async () => {
    const t = setup();
    await t.cards.cardAt("clients/actions/devis.md");
    expect(t.reads).toEqual(["clients/actions/devis.md", "clients.md"]);
  });

  it("ouvrir une fiche ouvre son CRM ici, qui la montre ; vrai", async () => {
    const t = setup();
    expect(await t.cards.open("clients/personnes/jean.md")).toBe(true);
    expect(t.columns.log).toEqual(["ouvrir clients.md"]);
    expect(t.pane.revealCrmCard).toHaveBeenCalledWith({
      ...{ crm: "clients.md", kind: "person" },
      name: "jean",
    });
  });

  it("ouvrir une fiche à un emplacement place son CRM à cet emplacement, qui la montre", async () => {
    const t = setup();
    await t.cards.open("clients/actions/devis.md", "newTab");
    expect(t.columns.log).toEqual(["colonnes"]);
    expect(t.columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual([
      "a.md",
      "clients.md",
    ]);
    expect(t.pane.revealCrmCard).toHaveBeenCalledTimes(1);
  });

  it("ouvrir autre chose que la fiche d'un CRM ouvre une note, sans rien montrer ; faux", async () => {
    const t = setup();
    expect(await t.cards.open("b.md")).toBe(false);
    expect(await t.cards.open("clients/personnes/simple.md")).toBe(false);
    expect(await t.cards.open("c.md", "newTab")).toBe(false);
    expect(t.columns.log).toEqual([
      "ouvrir b.md",
      "ouvrir clients/personnes/simple.md",
      "colonnes",
    ]);
    expect(t.pane.revealCrmCard).not.toHaveBeenCalled();
  });

  it("montrer une fiche appelle ce qui doit se faire entre l'ouverture du CRM et sa demande", async () => {
    const t = setup();
    const order: string[] = [];
    t.pane.revealCrmCard.mockImplementation(() => void order.push("montrer"));
    await t.cards.reveal({ crm: "clients.md", kind: "action", name: "devis" }, undefined, () =>
      order.push("entre"),
    );
    expect(order).toEqual(["entre", "montrer"]);
    expect(t.columns.log).toEqual(["ouvrir clients.md"]);
  });

  it("les colonnes gardées : l'onglet d'une fiche (avant la fiche 0144) montre son CRM, qui montre la fiche de l'onglet actif de sa colonne", async () => {
    const t = setup();
    const saved = noteOpened(
      noteOpened(noteOpened(columnsStarted, "a.md"), "clients/personnes/jean.md"),
      "clients/entreprises/acme.md",
    );
    const { columns, reveals } = await t.cards.restored(saved);
    expect(columns.list[0]?.tabs.map((tab) => tab.note)).toEqual(["a.md", "clients.md"]);
    expect(reveals).toEqual(
      new Map([[0, { ...{ crm: "clients.md", kind: "company" }, name: "acme" }]]),
    );
  });

  it("les colonnes gardées : l'onglet d'une fiche qui n'est plus une fiche (CRM perdu, simple note) reste tel quel, rien à montrer", async () => {
    const t = setup();
    const saved = noteOpened(
      noteOpened(noteOpened(columnsStarted, "perdu/personnes/zoe.md"), "a.md"),
      "clients/personnes/simple.md",
    );
    const { columns, reveals } = await t.cards.restored(saved);
    expect(columns).toBe(saved);
    expect(reveals.size).toBe(0);
  });

  it("les colonnes gardées : l'onglet d'une fiche qui n'est pas actif est absorbé par le CRM déjà ouvert, sans rien montrer ; ne lit que les chemins de fiche", async () => {
    const t = setup();
    const saved = noteOpened(
      noteOpened(noteOpened(columnsStarted, "clients/personnes/jean.md"), "a.md"),
      "clients.md",
    );
    const { columns, reveals } = await t.cards.restored(saved);
    expect(columns.list[0]?.tabs.map((tab) => tab.note)).toEqual(["clients.md", "a.md"]);
    expect(reveals.size).toBe(0);
    expect(t.reads).toEqual(["clients/personnes/jean.md", "clients.md"]);
  });
});
