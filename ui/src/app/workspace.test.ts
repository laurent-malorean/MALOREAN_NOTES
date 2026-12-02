import { describe, expect, it } from "vitest";
import {
  fakeColumns,
  fakePane,
  workspaceScreen,
  listed,
  recordedScreen,
} from "../../test-support/app-fixture";
import type { NoteContent } from "../bridge";
import { activeNote, type Columns, columnsStarted, noteOpened } from "../state/columns";
import type { NoteOrder } from "../state/note-order";
import {
  noteOrder,
  recentShown,
  type Screen,
  searchTyped,
  tagSelected,
  welcome,
} from "../state/screen";
import { createWorkspace } from "./workspace";

const content = (path: string, text: string): NoteContent => ({
  path,
  content: text,
  title: text,
  fingerprint: text,
});

function setup(
  start: Screen = workspaceScreen(),
  columnsStart = columnsStarted,
  crms: string[] = [],
) {
  const { screen, shown } = recordedScreen(start);
  const columns = fakeColumns(columnsStart);
  const calls: string[] = [];
  const messages: string[] = [];
  const storage = memoryStorage();
  const state = {
    restored: null as Columns | null,
    counts: [{ folder: "", count: 2 }] as { folder: string; count: number }[],
  };
  const recentMoves: string[] = [];
  const linkSources: (string | undefined)[] = [];
  const reads: string[] = [];
  const workspace = createWorkspace({
    backend: {
      listFolders: async () => (calls.push("dossiers"), ["projets"]),
      listNotes: async (folder, order) => (
        calls.push(`notes de «${folder}»${sortedBy(order)}`),
        [listed(`${folder}n.md`)]
      ),
      listTaggedNotes: async (tag, order) => (
        calls.push(`notes #${tag}${sortedBy(order)}`),
        [listed(`${tag}.md`)]
      ),
      listTags: async () => (calls.push("étiquettes"), [{ name: "perso", count: 2 }]),
      countNotesByFolder: async () => state.counts,
      createNote: async (folder) => (calls.push(`créer dans «${folder}»`), { path: "neuve.md" }),
      resolveLinks: async ([title = ""], from) => (
        calls.push(`lien ${title}`),
        linkSources.push(from),
        [
          title === "A"
            ? { kind: "found", path: "a.md" }
            : title === "Jean"
              ? { kind: "found", path: "clients/personnes/jean.md" }
              : title === "Devis"
                ? { kind: "found", path: "clients/actions/devis.md" }
                : title === "Acme"
                  ? { kind: "found", path: "clients/entreprises/acme.md" }
                  : title === "Sans CRM"
                    ? { kind: "found", path: "perdu/personnes/zoe.md" }
                    : title === "Simple"
                      ? { kind: "found", path: "clients/personnes/simple.md" }
                      : title === "Double"
                        ? { kind: "ambiguous", paths: ["a.md", "Vieux/a.md"] }
                        : title.startsWith("Levures#")
                          ? { kind: "entry", path: "levures.md", number: Number(title.slice(8)) }
                          : { kind: "missing" },
        ]
      ),
      moveNote: async (path, into) => (
        calls.push(`déplacer ${path} ${into}`),
        { path: `${into}/${path}` }
      ),
      readNote: async (path) => {
        reads.push(path);
        if (path === "perdu.md") throw new Error("Note introuvable");
        if (path.includes("/personnes/") && !path.endsWith("simple.md"))
          return content(path, "---\ntype: crm-personne\n---\n# Jean");
        if (path.includes("/actions/")) return content(path, "---\ntype: crm-action\n---\n# Devis");
        if (path.includes("/entreprises/"))
          return content(path, "---\ntype: crm-entreprise\n---\n# Acme");
        return content(path, crms.includes(path) ? "---\ntype: crm\n---\n# CRM" : "# Note");
      },
      rebuildIndex: async () => (calls.push("reconstruire l'index"), null),
      indexOverview: async () => ({ notes: 0, total: 0, rebuilt: null }),
    },
    screen,
    columns: columns.open,
    layout: { restore: async (path) => (calls.push(`disposition de ${path}`), state.restored) },
    folds: { load: (path) => (path === "/notes" ? ["projets"] : []) },
    storage,
    show: (message, kind) => messages.push(kind ? `[${kind}] ${message}` : message),
    run: () => {},
    search: async (query) => void calls.push(`chercher ${query}`),
    recent: {
      list: async () => (calls.push("notes récentes"), [listed("r.md")]),
      moved: (rename) => void recentMoves.push(`${rename("a.md")} ${rename("b.md")}`),
    },
  });
  return {
    workspace,
    screen,
    shown,
    columns,
    calls,
    messages,
    state,
    storage,
    recentMoves,
    linkSources,
    reads,
  };
}

/** Le tri demandé, noté seulement s'il n'est pas celui par défaut. */
const sortedBy = (order: NoteOrder) => (order === "modified" ? "" : ` par ${order}`);

function memoryStorage() {
  const values: Record<string, string> = {};
  return {
    values,
    getItem: (key: string) => values[key] ?? null,
    setItem: (key: string, value: string) => void (values[key] = value),
    removeItem: (key: string) => void Reflect.deleteProperty(values, key),
  };
}

describe("espace de travail ouvert", () => {
  it("ne donne aucune partie de réglages sans espace de travail ouvert", () => {
    expect(setup(welcome).workspace.settingsGroups()).toEqual([]);
  });

  it("s'ouvre sur sa racine ; les colonnes oublient les notes de la précédente", async () => {
    const t = setup(welcome, noteOpened(noteOpened(columnsStarted, "un.md"), "deux.md"));
    expect(t.workspace.path()).toBe("");
    await t.workspace.open({ name: "Notes", path: "/notes" });
    expect(t.workspace.path()).toBe("/notes");
    expect(t.calls).toEqual(["dossiers", "notes de «»", "étiquettes", "disposition de /notes"]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.folders).toEqual(["projets"]);
    expect(now.kind === "workspace" && now.tags).toEqual([{ name: "perso", count: 2 }]);
    expect(now.kind === "workspace" && now.workspace.path).toBe("/notes");
    expect(activeNote(t.columns.columns())).toBe("n.md");
    expect(t.columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual(["n.md"]);
  });

  it("s'ouvre avec le nombre de notes de chaque dossier, relu à chaque relecture de la liste", async () => {
    const t = setup(welcome);
    await t.workspace.open({ name: "Notes", path: "/notes" });
    expect(t.screen.get().kind === "workspace" && t.screen.get()).toMatchObject({
      counts: { "": 2 },
    });
    t.state.counts = [
      { folder: "", count: 3 },
      { folder: "projets", count: 1 },
    ];
    await t.workspace.refreshList();
    expect(t.screen.get()).toMatchObject({ counts: { "": 3, projets: 1 } });
  });

  it("s'ouvre avec ses dossiers pliés gardés", async () => {
    const t = setup(welcome);
    await t.workspace.open({ name: "Notes", path: "/notes" });
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.folded).toEqual(["projets"]);
    await t.workspace.open({ name: "Autres", path: "/autres" });
    const other = t.screen.get();
    expect(other.kind === "workspace" && other.folded).toEqual([]);
  });

  it("s'ouvre avec le tri gardé pour lui", async () => {
    const t = setup(welcome);
    t.storage.values["malorean.order:/notes"] = "title";
    await t.workspace.open({ name: "Notes", path: "/notes" });
    expect(t.calls[1]).toBe("notes de «» par title");
    expect(noteOrder(t.screen.get())).toBe("title");
    await t.workspace.open({ name: "Autres", path: "/autres" });
    expect(noteOrder(t.screen.get())).toBe("modified");
  });

  it("trie la liste autrement, relit la liste et la recherche, et garde ce tri", async () => {
    const t = setup(welcome);
    await t.workspace.open({ name: "Notes", path: "/notes" });
    t.screen.show(searchTyped(t.screen.get(), "courses"));
    t.calls.length = 0;
    await t.workspace.sortBy("title");
    expect(noteOrder(t.screen.get())).toBe("title");
    expect(t.calls).toEqual(["notes de «» par title", "chercher courses"]);
    expect(t.storage.values).toEqual({ "malorean.order:/notes": "title" });
  });

  it("le filtre par étiquette suit le tri de la liste", async () => {
    const t = setup(
      tagSelected(
        workspaceScreen([], (s) => ({ ...s, order: "title" })),
        "perso",
        [],
      ),
    );
    await t.workspace.refreshList();
    expect(t.calls).toEqual(["notes #perso par title"]);
  });

  it("retrouve les colonnes gardées pour lui, s'il y en a", async () => {
    const t = setup(welcome, noteOpened(columnsStarted, "un.md"));
    t.state.restored = noteOpened(noteOpened(columnsStarted, "a.md"), "b.md");
    await t.workspace.open({ name: "Notes", path: "/notes" });
    expect(t.columns.columns()).toBe(t.state.restored);
  });

  it("les colonnes gardées avec l'onglet d'une fiche d'avant la fiche 0144 s'ouvrent sur son CRM, qui montre la fiche", async () => {
    const t = setup(welcome, columnsStarted, ["clients.md"]);
    const pane = fakePane("clients.md", []);
    t.columns.panes.set(0, pane);
    t.state.restored = noteOpened(noteOpened(columnsStarted, "a.md"), "clients/personnes/jean.md");
    await t.workspace.open({ name: "Notes", path: "/notes" });
    expect(t.columns.columns().list[0]?.tabs.map((tab) => tab.note)).toEqual([
      "a.md",
      "clients.md",
    ]);
    expect(pane.revealCrmCard).toHaveBeenCalledWith({
      ...{ crm: "clients.md", kind: "person" },
      name: "jean",
    });
  });

  it("sans colonnes gardées, ou sans fiche parmi elles, aucune fiche n'est lue ni montrée", async () => {
    const t = setup(welcome, columnsStarted, ["clients.md"]);
    await t.workspace.open({ name: "Notes", path: "/notes" });
    t.state.restored = noteOpened(columnsStarted, "a.md");
    await t.workspace.open({ name: "Notes", path: "/notes" });
    expect(t.reads).toEqual([]);
  });

  it("relit ses dossiers, et la liste du dossier affiché avec la recherche en cours", async () => {
    const t = setup(workspaceScreen([], (screen) => ({ ...screen, folder: "projets" })));
    await t.workspace.refreshFolders();
    await t.workspace.refreshList();
    expect(t.calls).toEqual(["dossiers", "étiquettes", "notes de «projets»"]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.notes).toEqual([listed("projetsn.md")]);
    expect(now.kind === "workspace" && now.tags).toEqual([{ name: "perso", count: 2 }]);
    t.screen.show(searchTyped(t.screen.get(), "courses"));
    await t.workspace.refreshList();
    expect(t.calls.slice(3)).toEqual(["notes de «projets»", "chercher courses"]);
  });

  it("si le dossier affiché n'est plus dans la liste des dossiers, la liste des notes passe à son dossier parent", async () => {
    const t = setup(workspaceScreen([], (screen) => ({ ...screen, folder: "projets/crm1" })));
    await t.workspace.refreshFolders();
    expect(t.calls).toEqual(["dossiers", "étiquettes", "notes de «projets»"]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.folder).toBe("projets");
    expect(now.kind === "workspace" && now.notes).toEqual([listed("projetsn.md")]);
  });

  it("avec un filtre par étiquette, la liste relue est celle des notes qui la portent", async () => {
    const t = setup(tagSelected(workspaceScreen(), "perso", []));
    await t.workspace.refreshList();
    expect(t.calls).toEqual(["notes #perso"]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.notes).toEqual([listed("perso.md")]);
    expect(now.kind === "workspace" && now.tag).toBe("perso");
  });

  it("sur Récentes, la liste relue est celle des notes récentes, sans tri", async () => {
    const t = setup(
      recentShown(
        workspaceScreen([], (s) => ({ ...s, order: "title" })),
        [],
      ),
    );
    await t.workspace.refreshList();
    expect(t.calls).toEqual(["notes récentes"]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.notes).toEqual([listed("r.md")]);
    expect(now.kind === "workspace" && now.recent).toBe(true);
  });

  it("relit la liste des étiquettes seule", async () => {
    const t = setup();
    await t.workspace.refreshTags();
    expect(t.calls).toEqual(["étiquettes"]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.tags).toEqual([{ name: "perso", count: 2 }]);
  });

  it("reconstruit l'index, puis relit dossiers, étiquettes et liste, et le dit", async () => {
    const t = setup(workspaceScreen([], (screen) => ({ ...screen, folder: "projets" })));
    await t.workspace.rebuildIndex();
    expect(t.calls).toEqual([
      "reconstruire l'index",
      "dossiers",
      "étiquettes",
      "notes de «projets»",
    ]);
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.notes).toEqual([listed("projetsn.md")]);
    expect(t.messages).toEqual(["Index reconstruit"]);
  });

  it("sur l'accueil, la liste relue ne cherche rien", async () => {
    const t = setup(welcome);
    await t.workspace.refreshList();
    expect(t.calls).toEqual(["notes de «»"]);
  });

  it("crée une note dans le dossier affiché, l'ouvre et y met le curseur", async () => {
    const t = setup(workspaceScreen([], (screen) => ({ ...screen, folder: "projets" })));
    const pane = fakePane();
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.createNote();
    expect(t.calls).toEqual(["créer dans «projets»", "notes de «projets»"]);
    expect(t.columns.log).toEqual(["ouvrir neuve.md"]);
    expect(pane.editor.focus).toHaveBeenCalled();
  });

  it("suit un lien une fois ce qui est tapé enregistré ; un titre inconnu est signalé", async () => {
    const t = setup();
    const log: string[] = [];
    t.columns.panes.set(t.columns.columns().active, fakePane("b.md", log));
    await t.workspace.followLink("A", false);
    expect(log).toEqual(["enregistrer b.md"]);
    expect(t.columns.log).toEqual(["suivre a.md"]);
    await t.workspace.followLink("A", true);
    expect(t.columns.log).toEqual(["suivre a.md", "ouvrir a.md"]);
    await t.workspace.followLink("Inconnu", false);
    expect(t.messages).toEqual(["[info] Aucune note ne porte le titre « Inconnu »."]);
    expect(t.columns.log).toEqual(["suivre a.md", "ouvrir a.md"]);
  });

  it("un lien vers la fiche d'une personne ou d'une entreprise ouvre son CRM et lui fait montrer la fiche", async () => {
    const t = setup(workspaceScreen(), columnsStarted, ["clients.md"]);
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Jean", false);
    expect(t.columns.log).toEqual(["suivre clients.md"]);
    expect(pane.revealCrmCard).toHaveBeenLastCalledWith({
      ...{ crm: "clients.md", kind: "person" },
      name: "jean",
    });
    await t.workspace.followLink("Acme", true);
    expect(t.columns.log).toEqual(["suivre clients.md", "ouvrir clients.md"]);
    expect(pane.revealCrmCard).toHaveBeenLastCalledWith({
      ...{ crm: "clients.md", kind: "company" },
      name: "acme",
    });
  });

  it("un lien vers une action ouvre de même son CRM et lui fait montrer l'action", async () => {
    const t = setup(workspaceScreen(), columnsStarted, ["clients.md"]);
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Devis", false);
    expect(t.columns.log).toEqual(["suivre clients.md"]);
    expect(pane.revealCrmCard).toHaveBeenLastCalledWith({
      ...{ crm: "clients.md", kind: "action" },
      name: "devis",
    });
  });

  it("ouvre par son chemin une fiche dans son CRM, une note comme une note", async () => {
    const t = setup(workspaceScreen(), columnsStarted, ["clients.md"]);
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    expect(await t.workspace.openPath("clients/actions/devis.md")).toBe(true);
    expect(t.columns.log).toEqual(["ouvrir clients.md"]);
    expect(pane.revealCrmCard).toHaveBeenCalledTimes(1);
    expect(await t.workspace.openPath("a.md", "newTab")).toBe(false);
    expect(t.columns.log).toEqual(["ouvrir clients.md", "colonnes"]);
    await t.workspace.revealCard({ crm: "clients.md", kind: "person", name: "jean" });
    expect(pane.revealCrmCard).toHaveBeenCalledTimes(2);
  });

  it("un lien vers une fiche dont le CRM est introuvable, ou vers une note rangée comme une fiche, s'ouvre comme une note", async () => {
    const t = setup(workspaceScreen(), columnsStarted, ["clients.md"]);
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Sans CRM", false);
    expect(t.columns.log).toEqual(["suivre perdu/personnes/zoe.md"]);
    await t.workspace.followLink("Simple", false);
    expect(t.columns.log).toEqual([
      "suivre perdu/personnes/zoe.md",
      "suivre clients/personnes/simple.md",
    ]);
    expect(pane.revealCrmCard).not.toHaveBeenCalled();
  });

  it("un lien vers une note ordinaire ne lit pas la note avant de l'ouvrir", async () => {
    const t = setup();
    t.columns.panes.set(t.columns.columns().active, fakePane("b.md", []));
    await t.workspace.followLink("A", false);
    expect(t.reads).toEqual([]);
  });

  it("un lien vers une fiche dont le « CRM » n'est pas un CRM s'ouvre comme une note", async () => {
    const t = setup();
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Jean", false);
    expect(t.columns.log).toEqual(["suivre clients/personnes/jean.md"]);
    expect(pane.revealCrmCard).not.toHaveBeenCalled();
  });

  it("dit à Rust dans quelle note le lien est écrit, pour qu'un nom partagé vise cette note", async () => {
    const t = setup();
    t.columns.panes.set(t.columns.columns().active, fakePane("b.md", []));
    await t.workspace.followLink("A", false, "b.md");
    await t.workspace.followLink("A", true);
    await t.workspace.followLink("A", true, null);
    expect(t.linkSources).toEqual(["b.md", undefined, undefined]);
  });

  it("un lien vers une entrée ouvre le cahier, comme un lien, et défile jusqu'à l'entrée", async () => {
    const t = setup();
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Levures#0007", false);
    expect(t.columns.log).toEqual(["suivre levures.md"]);
    expect(pane.editor.revealEntry).toHaveBeenCalledExactlyOnceWith(7);
    expect(t.messages).toEqual([]);
    await t.workspace.followLink("Levures#0002", true);
    expect(t.columns.log).toEqual(["suivre levures.md", "ouvrir levures.md"]);
    expect(pane.editor.revealEntry).toHaveBeenLastCalledWith(2);
    expect(t.messages).toEqual([]);
  });

  it("un numéro d'entrée qui n'existe pas ouvre le cahier sans défiler et le dit", async () => {
    const t = setup();
    const pane = fakePane("b.md", []);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Levures#0000", false);
    expect(t.columns.log).toEqual(["suivre levures.md"]);
    expect(t.messages).toEqual(["[info] Entrée 0000 introuvable dans ce cahier"]);
  });

  it("le message d'une entrée introuvable écrit son numéro sur 4 chiffres, entier au-delà de 9999", async () => {
    const t = setup();
    const pane = fakePane("b.md", []);
    pane.editor.revealEntry.mockResolvedValue(false);
    t.columns.panes.set(t.columns.columns().active, pane);
    await t.workspace.followLink("Levures#7", false);
    await t.workspace.followLink("Levures#12345", false);
    expect(t.messages).toEqual([
      "[info] Entrée 0007 introuvable dans ce cahier",
      "[info] Entrée 12345 introuvable dans ce cahier",
    ]);
  });

  it("n'ouvre aucun contenu pour un lien ambigu : il dit comment préciser le dossier", async () => {
    const t = setup();
    t.columns.panes.set(t.columns.columns().active, fakePane("b.md", []));
    await t.workspace.followLink("Double", false);
    expect(t.messages).toEqual([
      "[info] Plusieurs contenus portent le nom « Double » : écrivez le dossier devant, [[Dossier/Double]].",
    ]);
    expect(t.columns.log).toEqual([]);
  });

  it("déplace une note : la liste est relue, ses onglets suivent son nouveau chemin", async () => {
    const t = setup(workspaceScreen(), noteOpened(noteOpened(columnsStarted, "a.md"), "b.md"));
    await t.workspace.moveNote("a.md", "projets");
    expect(t.calls).toEqual(["déplacer a.md projets", "notes de «»"]);
    expect(t.columns.log).toEqual(["enregistrer a.md", "colonnes"]);
    const tabs = t.columns.columns().list[0]?.tabs.map((tab) => tab.note);
    expect(tabs).toEqual(["projets/a.md", "b.md"]);
  });

  it("déplacer un CRM déplace aussi les onglets de ses fiches", async () => {
    const opened = ["c.md", "c/actions/x.md", "cc/y.md"].reduce(noteOpened, columnsStarted);
    const t = setup(workspaceScreen(), opened, ["c.md"]);
    await t.workspace.moveNote("c.md", "projets");
    const tabs = t.columns.columns().list[0]?.tabs.map((tab) => tab.note);
    expect(tabs).toEqual(["projets/c.md", "projets/c/actions/x.md", "cc/y.md"]);
  });

  it("une note ordinaire déplacée laisse les onglets d'un dossier du même nom en place", async () => {
    const opened = ["a.md", "a/x.md"].reduce(noteOpened, columnsStarted);
    const t = setup(workspaceScreen(), opened);
    await t.workspace.moveNote("a.md", "projets");
    const tabs = t.columns.columns().list[0]?.tabs.map((tab) => tab.note);
    expect(tabs).toEqual(["projets/a.md", "a/x.md"]);
  });

  it("une note déplacée reste dans les notes récentes, sous son nouveau chemin", async () => {
    const t = setup();
    await t.workspace.moveNote("a.md", "projets");
    expect(t.recentMoves).toEqual(["projets/a.md b.md"]);
  });

  it("une note déposée dans un dossier déplie ceux qui le contiennent", async () => {
    const folded = ["a", "a/b", "a/b/c", "x"];
    const t = setup(workspaceScreen([], (screen) => ({ ...screen, folded })));
    await t.workspace.moveNote("n.md", "a/b/c");
    const now = t.screen.get();
    expect(now.kind === "workspace" && now.folded).toEqual(["a/b/c", "x"]);
  });

  it("épingle une note : les colonnes qui la montrent affichent son nouvel en-tête", async () => {
    const t = setup();
    const showing = fakePane("a.md");
    const other = fakePane("b.md");
    t.columns.panes.set(1, showing);
    t.columns.panes.set(2, other);
    const pinned: string[] = [];
    await t.workspace.changePin("a.md", async (path) => {
      pinned.push(path);
      return content(path, "---\npinned: true\n---\n# A");
    });
    expect(pinned).toEqual(["a.md"]);
    expect(showing.editor.show).toHaveBeenCalledWith("---\npinned: true\n---\n# A");
    expect(other.editor.show).not.toHaveBeenCalled();
    expect(t.calls).toEqual(["notes de «»"]);
  });
});
