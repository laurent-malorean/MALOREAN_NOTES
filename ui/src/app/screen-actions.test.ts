import { describe, expect, it } from "vitest";
import { fakeColumns } from "../../test-support/app-fixture";
import type { NoteContent } from "../bridge";
import { columnsStarted, noteOpened } from "../state/columns";
import type { Pane } from "../screens/note-pane";
import type { CurrentScreen } from "./current-screen";
import { createCardOpening } from "./crm-card-opening";
import { screenActions } from "./screen-actions";

const content = (path: string, text = ""): NoteContent => ({
  path,
  content: text,
  title: "",
  fingerprint: "",
});

/** Les seuls fichiers lisibles : un CRM et l'une de ses actions. */
const FILES: Record<string, string> = {
  "clients.md": "---\ntype: crm\n---\n# CRM\n",
  "clients/actions/devis.md": "---\ntype: crm-action\n---\n# Devis\n",
};

function setup(searching: string | null = null) {
  const calls: string[] = [];
  const ran: unknown[] = [];
  const done = (call: string) => async () => void calls.push(call);
  const columns = fakeColumns(noteOpened(columnsStarted, "a.md"));
  const backend = {
    pinNote: async (path: string) => content(path),
    unpinNote: async (path: string) => content(path),
    readNote: async (path: string) => {
      const text = FILES[path];
      if (text === undefined) throw new Error("Note introuvable");
      return content(path, text);
    },
  };
  const cards = createCardOpening({ backend, columns: columns.open });
  columns.panes.set(0, {
    editor: { reveal: (query: string) => void calls.push(`montrer ${query}`) },
    revealNode: (node: string) => void calls.push(`nœud ${node}`),
    revealCrmCard: (card: { kind: string; name: string }) =>
      void calls.push(`CRM ${card.kind} ${card.name}`),
  } as unknown as Pane);
  const screen = {
    get: () => ({ kind: "workspace", search: searching && { query: searching, results: null } }),
    show: (next: { search: { query: string } | null }) =>
      void calls.push(`écran ${next.search === null ? "sans recherche" : next.search.query}`),
  } as unknown as CurrentScreen;
  const renaming = {
    available: async () => true,
    start: (path: string) => void calls.push(`renommer la note ${path}`),
  };
  const actions = screenActions({
    backend,
    screen,
    columns: columns.open,
    folders: {
      select: (folder) => done(`choisir ${folder}`)(),
      create: (parent, name) => done(`créer ${parent} ${name}`)(),
      rename: (path, name) => done(`renommer ${path} ${name}`)(),
      move: (path, into) => done(`déplacer ${path} ${into}`)(),
      fold: (path) => void calls.push(`plier ${path}`),
    },
    workspace: {
      moveNote: (path, into) => done(`déplacer la note ${path} ${into}`)(),
      changePin: (path, change) =>
        done(`${change === backend.pinNote ? "épingler" : "désépingler"} ${path}`)(),
      sortBy: (order) => done(`trier par ${order}`)(),
      createNote: (folder) => done(`nouvelle note ${folder}`)(),
      openPath: cards.open,
      revealCard: cards.reveal,
    },
    notebooks: {
      create: (folder) => done(`nouveau cahier ${folder}`)(),
      createMindMap: (folder) => done(`nouvelle carte mentale ${folder}`)(),
      createCanvas: (folder) => done(`nouveau canvas ${folder}`)(),
      createCrm: (folder) => done(`nouveau CRM ${folder}`)(),
      createAgenda12: (folder) => done(`nouvel agenda 12 ${folder}`)(),
    },
    trash: {
      trashNote: (path) => done(`jeter ${path}`)(),
      trashFolder: (path) => done(`jeter le dossier ${path}`)(),
      restoreNote: (path) => done(`rendre ${path}`)(),
      restoreFolder: (path) => done(`rendre le dossier ${path}`)(),
      empty: done("vider"),
    },
    tags: {
      select: (tag) => done(`filtrer #${tag}`)(),
      clear: () => (calls.push("retirer le filtre"), true),
    },
    recent: { show: done("récentes") },
    exporting: {
      exportNote: (path) => void calls.push(`exporter ${path}`),
      printNote: (path) => void calls.push(`imprimer ${path}`),
      copyNote: (path) => void calls.push(`copier ${path}`),
      copyMarkdown: (path) => void calls.push(`copier en Markdown ${path}`),
    },
    history: { show: (path) => void calls.push(`historique ${path}`) },
    renaming,
    settings: { openCategory: (name) => void calls.push(`réglages ${name}`) },
    run: (action) => void ran.push(action),
  });
  return { actions, calls, ran, columns, renaming };
}

describe("demandes de l'écran", () => {
  it("le menu d'une note de la liste et des résultats renomme par le module du renommage", () => {
    const t = setup();
    expect(t.actions.renaming).toBe(t.renaming);
    t.actions.renaming?.start("a.md");
    expect(t.calls).toEqual(["renommer la note a.md"]);
  });

  it("une carte mentale trouvée par un nœud s'ouvre sur lui, sans chercher le terme dans le texte", async () => {
    const t = setup("pain");
    t.actions.open("carte.md", "0.1");
    await Promise.all(t.ran);
    expect(t.calls).toContain("nœud 0.1");
    expect(t.calls).not.toContain("montrer pain");
  });

  it("chaque demande des dossiers, des notes, de Récentes et de la corbeille va au module de son domaine", async () => {
    const t = setup();
    t.actions.select("projets");
    t.actions.create("projets", "neuf");
    t.actions.rename("projets", "travaux");
    t.actions.move("projets", "archives");
    t.actions.moveNote("a.md", "projets");
    t.actions.pin("a.md");
    t.actions.unpin("b.md");
    t.actions.exportNote("c.md");
    t.actions.printNote("b.md");
    t.actions.copyNote("c.md");
    t.actions.copyMarkdown("a.md");
    t.actions.showHistory("b.md");
    t.actions.trash("a.md");
    t.actions.trashFolder("projets");
    t.actions.restoreNote("a.md");
    t.actions.restoreFolder("projets");
    t.actions.empty();
    t.actions.fold("projets");
    t.actions.newNote("projets");
    t.actions.newMindMap("projets");
    t.actions.newNotebook("projets");
    t.actions.newCrm("projets");
    t.actions.newAgenda12("projets");
    t.actions.selectTag("perso");
    t.actions.clearTag();
    t.actions.sortNotes("title");
    t.actions.showRecent();
    await Promise.all(t.ran);
    expect(t.calls).toEqual([
      "choisir projets",
      "créer projets neuf",
      "renommer projets travaux",
      "déplacer projets archives",
      "déplacer la note a.md projets",
      "épingler a.md",
      "désépingler b.md",
      "exporter c.md",
      "imprimer b.md",
      "copier c.md",
      "copier en Markdown a.md",
      "historique b.md",
      "jeter a.md",
      "jeter le dossier projets",
      "rendre a.md",
      "rendre le dossier projets",
      "vider",
      "plier projets",
      "nouvelle note projets",
      "nouvelle carte mentale projets",
      "nouveau cahier projets",
      "nouveau CRM projets",
      "nouvel agenda 12 projets",
      "filtrer #perso",
      "retirer le filtre",
      "trier par title",
      "récentes",
    ]);
    expect(t.ran).toHaveLength(20);
  });

  it("ouvre une note, la place ou la ferme dans les colonnes", async () => {
    const t = setup();
    t.actions.open("b.md");
    await Promise.all(t.ran);
    t.actions.place("c.md", "newTab");
    t.actions.closeNote("a.md");
    await Promise.all(t.ran);
    expect(t.columns.log).toEqual(["ouvrir b.md", "colonnes", "colonnes"]);
    expect(t.columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual(["b.md", "c.md"]);
  });

  it("la fiche d'un CRM ouverte par son chemin (liens entrants, récentes) s'ouvre dans son CRM, qui la montre", async () => {
    const t = setup();
    t.actions.open("clients/actions/devis.md");
    await Promise.all(t.ran);
    expect(t.columns.log).toEqual(["ouvrir clients.md"]);
    expect(t.calls).toEqual(["CRM action devis"]);
  });

  it("la fiche d'un CRM placée par un menu place son CRM, qui la montre", async () => {
    const t = setup();
    t.actions.place("clients/actions/devis.md", "newTab");
    await Promise.all(t.ran);
    expect(t.columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual([
      "a.md",
      "clients.md",
    ]);
    expect(t.calls).toEqual(["CRM action devis"]);
  });

  it("une fiche dont le CRM est introuvable s'ouvre comme une note", async () => {
    const t = setup();
    t.actions.open("perdu/actions/devis.md");
    await Promise.all(t.ran);
    expect(t.columns.log).toEqual(["ouvrir perdu/actions/devis.md"]);
    expect(t.calls).toEqual([]);
  });

  it("ouvre une note trouvée par une recherche sur le terme cherché, et sans recherche, au début", async () => {
    const searched = setup("beagle");
    searched.actions.open("b.md");
    await Promise.all(searched.ran);
    expect(searched.calls).toEqual(["écran sans recherche", "montrer beagle"]);
    const shortSearch = setup("be");
    shortSearch.actions.open("b.md");
    await Promise.all(shortSearch.ran);
    expect(shortSearch.calls).toEqual([]);
    const plain = setup();
    plain.actions.open("b.md");
    await Promise.all(plain.ran);
    expect(plain.calls).toEqual([]);
  });

  it("ouvrir un résultat ferme la recherche ; dans un nouvel onglet aussi, mais pas hors recherche", async () => {
    const searched = setup("beagle");
    searched.actions.place("c.md", "newTab");
    await Promise.all(searched.ran);
    expect(searched.calls).toEqual(["écran sans recherche"]);
    const plain = setup();
    plain.actions.place("c.md", "newTab");
    plain.actions.open("b.md");
    await Promise.all(plain.ran);
    expect(plain.calls).toEqual([]);
  });

  it("une action trouvée s'ouvre par son CRM, qui la montre, et la recherche se ferme avant", async () => {
    const t = setup("devis");
    t.actions.openCard({ crm: "clients.md", kind: "action", name: "devis" });
    await Promise.all(t.ran);
    expect(t.columns.log).toEqual(["ouvrir clients.md"]);
    expect(t.calls).toEqual(["écran sans recherche", "CRM action devis"]);
    expect(t.calls).not.toContain("montrer devis");
  });

  it("une personne ou une entreprise trouvée s'ouvre de même : son CRM montre sa fiche", async () => {
    const t = setup("jean");
    t.actions.openCard({ crm: "clients.md", kind: "person", name: "jean-dupont" });
    t.actions.openCard({ crm: "clients.md", kind: "company", name: "acme" });
    await Promise.all(t.ran);
    expect(t.calls).toContain("CRM person jean-dupont");
    expect(t.calls).toContain("CRM company acme");
  });

  it("un projet trouvé s'ouvre de même, sans chercher le terme dans le texte", async () => {
    const t = setup("refonte");
    t.actions.openCard({ crm: "clients.md", kind: "project", name: "refonte" });
    await Promise.all(t.ran);
    expect(t.calls).toEqual(["écran sans recherche", "CRM project refonte"]);
  });

  it("une fiche trouvée placée dans un nouvel onglet place son CRM, le montre, et ferme la recherche", async () => {
    const t = setup("devis");
    t.actions.openCard({ crm: "clients.md", kind: "action", name: "devis" }, "newTab");
    await Promise.all(t.ran);
    expect(t.columns.log).toEqual(["colonnes"]);
    expect(t.columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual([
      "a.md",
      "clients.md",
    ]);
    expect(t.calls).toEqual(["écran sans recherche", "CRM action devis"]);
  });

  it("une carte mentale ouverte par un nœud ferme aussi la recherche", async () => {
    const t = setup("pain");
    t.actions.open("carte.md", "0.1");
    await Promise.all(t.ran);
    expect(t.calls).toEqual(["écran sans recherche", "nœud 0.1"]);
  });

  it("ferme la recherche à la demande de la fenêtre, et ne touche à rien sans recherche", () => {
    const searched = setup("beagle");
    searched.actions.closeSearch();
    expect(searched.calls).toEqual(["écran sans recherche"]);
    const plain = setup();
    plain.actions.closeSearch();
    expect(plain.calls).toEqual([]);
  });

  it("mène la fenêtre de recherche aux réglages de l'index", () => {
    const t = setup("beagle");
    t.actions.openIndexSettings();
    expect(t.calls).toEqual(["réglages Index"]);
  });
});
