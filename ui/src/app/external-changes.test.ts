import { describe, expect, it } from "vitest";
import {
  fakeColumns,
  fakePane,
  workspaceScreen,
  recordedScreen,
  settle,
} from "../../test-support/app-fixture";
import type { WorkspaceChanged, WorkspaceNoteItem } from "../bridge";
import { columnsStarted, noteOpened, noteTitled } from "../state/columns";
import { NOTE_UNREADABLE } from "../state/external-change";
import { type Screen, welcome } from "../state/screen";
import { connectExternalChanges } from "./external-changes";

function setup(
  start: Screen = workspaceScreen(),
  options: {
    failListen?: boolean;
    listing?: Promise<void>;
    listed?: WorkspaceNoteItem[];
    unreadable?: string[];
    failRead?: boolean;
  } = {},
) {
  const { screen } = recordedScreen(start);
  const columns = fakeColumns(noteOpened(noteOpened(columnsStarted, "a.md"), "b.md"));
  const log: string[] = [];
  let announce: (change: WorkspaceChanged) => void = () => {};
  connectExternalChanges({
    backend: {
      onWorkspaceChanged: async (handler) => {
        if (options.failListen) throw new Error("sourde");
        announce = handler;
        return () => {};
      },
      listAllNotes: async () => {
        log.push("toutes les notes");
        await options.listing;
        return options.listed ?? [{ path: "c.md", title: "Cé", folder: "" }];
      },
      readNote: async (path) => {
        log.push(`lire ${path}`);
        if (options.failRead) throw new Error("disque illisible");
        if (options.unreadable?.includes(path)) throw { key: NOTE_UNREADABLE, params: {} };
        return { path, content: "", title: "", fingerprint: "" };
      },
    },
    screen,
    columns: columns.open,
    workspace: {
      refreshFolders: async () => void log.push("dossiers"),
      refreshList: async () => void log.push("liste"),
    },
    messages: {
      run: (action) => void action.then(() => log.push("fini")),
      error: (error) => log.push(`erreur ${(error as Error).message}`),
    },
  });
  const tabs = () => columns.columns().list[0]?.tabs.map((tab) => `${tab.note} ${tab.title}`);
  return { announce: (notes: string[]) => announce({ notes }), log, columns, tabs };
}

describe("modifications faites hors de l'application", () => {
  it("dossiers, liste et onglets suivent ; seules les colonnes de notes touchées relisent le disque, les autres relisent leurs fiches", async () => {
    const t = setup();
    t.columns.panes.set(1, fakePane("a.md", t.log));
    t.columns.panes.set(2, fakePane("b.md", t.log));
    t.announce(["b.md", "c.md"]);
    await settle();
    expect(t.log).toEqual([
      "dossiers",
      "liste",
      "toutes les notes",
      "lire b.md",
      "liens a.md",
      "proches a.md",
      "étoile a.md",
      "fiches a.md b.md,c.md",
      "liens b.md",
      "proches b.md",
      "étoile b.md",
      "relire b.md",
      "fini",
    ]);
    expect(t.tabs()).toEqual(["a.md null", "c.md Cé"]);
  });

  it("une note ouverte pendant la lecture de l'espace de travail reste ouverte (réponse tardive)", async () => {
    let answer = () => {};
    const t = setup(workspaceScreen(), { listing: new Promise<void>((r) => (answer = r)) });
    t.announce(["c.md"]);
    await settle();
    await t.columns.open.openNote("d.md");
    answer();
    await settle();
    expect(t.tabs()).toEqual(["a.md null", "b.md null", "d.md null"]);
  });

  it("une note ouverte devenue illisible garde le titre de ses onglets ; les autres prennent celui de la liste", async () => {
    const t = setup(workspaceScreen(), {
      listed: [
        { path: "a.md", title: "\uFFFDt\uFFFD", folder: "" },
        { path: "b.md", title: "Bé", folder: "" },
      ],
      unreadable: ["a.md"],
    });
    await t.columns.open.update((now) => noteTitled(noteTitled(now, "a.md", "A"), "b.md", "B"));
    t.announce(["a.md", "b.md", "c.md"]);
    await settle();
    expect(t.tabs()).toEqual(["a.md A", "b.md Bé"]);
    expect(t.log.filter((line) => line.startsWith("lire"))).toEqual(["lire a.md", "lire b.md"]);
  });

  it("une note ouverte qui ne se lit pas pour une autre cause prend le titre de la liste", async () => {
    const t = setup(workspaceScreen(), {
      listed: [{ path: "a.md", title: "A2", folder: "" }],
      failRead: true,
    });
    t.announce(["a.md"]);
    await settle();
    expect(t.tabs()).toEqual(["a.md A2", "b.md null"]);
  });

  it("des liens entrants, des notes proches ou une étoile refusés n'empêchent pas la colonne de relire sa note", async () => {
    const t = setup();
    const pane = fakePane("b.md", t.log);
    pane.showBacklinks.mockRejectedValue(new Error("liens refusés"));
    pane.showRelated.mockRejectedValue(new Error("proches refusées"));
    pane.showStar.mockRejectedValue(new Error("étoile refusée"));
    t.columns.panes.set(1, pane);
    t.announce(["b.md"]);
    await settle();
    expect(t.log.filter((line) => line.startsWith("erreur") || line.startsWith("relire"))).toEqual([
      "erreur liens refusés",
      "erreur proches refusées",
      "erreur étoile refusée",
      "relire b.md",
    ]);
  });

  it("rien sur l'accueil", async () => {
    const t = setup(welcome);
    t.announce(["a.md"]);
    await settle();
    expect(t.log).toEqual(["fini"]);
  });

  it("une écoute impossible est signalée", async () => {
    const t = setup(workspaceScreen(), { failListen: true });
    await settle();
    expect(t.log).toEqual(["erreur sourde"]);
  });
});
