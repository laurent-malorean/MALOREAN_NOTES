import { moreBackend } from "../../test-support/crm-lists-fixture";
import { describe, expect, it, vi } from "vitest";
import { agendaItem } from "../../test-support/agenda-12-fixture";
import { crm } from "../../test-support/crm-fixture";
import { fakeBackend } from "../../test-support/pane-fixture";
import type { LinkResolutionItem } from "../bridge";
import { createSharedNotes } from "../screens/shared-notes";
import { fakeAnnotationsItem } from "../../e2e/fake-annotations";
import { paneMaker } from "./panes";

describe("éditeur d'une colonne", () => {
  it("se règle comme les autres, et cherche les images dans le dossier de sa note", async () => {
    const fake = fakeBackend({ "voyages/rome.md": "# Rome\n\nTexte\n\n![vue](vue.png)\n" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const configure = vi.fn();
    const notebook = {
      add: vi.fn(async () => true),
      entries: vi.fn(),
      entriesIn: vi.fn(async () => []),
      copyReference: vi.fn(),
    };
    const addresses: string[] = [];
    const make = paneMaker({
      backend: {
        ...fake.backend,
        fileAddress: (path) => (addresses.push(path), `asset://${path}`),
      },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook,
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure,
    });
    const element = document.createElement("section");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    element.append(backlinks, related);
    document.body.replaceChildren(element);
    const pane = make({ element, backlinks, related });
    expect(configure).toHaveBeenCalledWith(pane.editor);
    await pane.load("voyages/rome.md");
    await expect.poll(() => addresses).toContain("/lib/voyages/vue.png");
    pane.destroy();
  });

  it("donne à la colonne les annotations de Rust quand le pont les a, et aucune sinon", async () => {
    const fake = fakeBackend({
      "a.md": "# A\n\nLe ==client==[^a-1111] hier.\n\n[^a-1111]: Prix ?\n",
    });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const notebook = { add: vi.fn(), entries: vi.fn(), entriesIn: vi.fn(), copyReference: vi.fn() };
    const read = vi.fn(async (text: string) => fakeAnnotationsItem(text));
    const deps = (annotated: boolean) => ({
      backend: {
        ...fake.backend,
        fileAddress: (path: string) => path,
        ...(annotated
          ? {
              readAnnotations: read,
              annotateSelection: vi.fn(),
              changeAnnotation: vi.fn(),
              removeAnnotation: vi.fn(),
            }
          : {}),
      },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook,
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure: vi.fn(),
    });
    const parts = () => {
      const element = document.createElement("section");
      const annotations = document.createElement("div");
      element.append(annotations);
      document.body.append(element);
      return { element, annotations, backlinks: element, related: element };
    };
    const pane = paneMaker(deps(true))(parts());
    expect(pane.annotations).not.toBeNull();
    await pane.load("a.md");
    await expect.poll(() => read.mock.calls.length).toBeGreaterThan(0);
    expect(paneMaker(deps(false))(parts()).annotations).toBeNull();
  });

  it("reçoit ce qu'une colonne fait d'un cahier de recherche : sa zone de saisie vise le cahier montré", async () => {
    const notebookText = "---\ntype: cahier-de-recherche\n---\n# Levures\n";
    const fake = fakeBackend({ "levures.md": notebookText });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const notebook = {
      add: vi.fn(async () => true),
      entries: vi.fn(),
      entriesIn: vi.fn(async () => []),
      copyReference: vi.fn(),
    };
    const make = paneMaker({
      backend: { ...fake.backend, fileAddress: (path) => path },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook,
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    element.append(backlinks, related);
    document.body.replaceChildren(element);
    const pane = make({ element, backlinks, related });
    await pane.load("levures.md");
    (element.querySelector("textarea") as HTMLTextAreaElement).value = "un";
    element.querySelector<HTMLButtonElement>(".notebook-entry button.primary")?.click();
    expect(notebook.add).toHaveBeenCalledWith("levures.md", "un");
    pane.destroy();
  });
});

describe("canvas d'une colonne", () => {
  it("avec les fenêtres de l'écran et le pont du canvas, la colonne sait montrer un canvas", async () => {
    const fake = fakeBackend({ "plan.canvas": "{}" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const read = vi.fn(async () => ({ canvas: { cards: [], arrows: [], extra: [] }, text: "{}" }));
    const make = paneMaker({
      backend: {
        ...fake.backend,
        fileAddress: (path: string) => path,
        readCanvas: read,
        saveCanvas: vi.fn(),
        openWebAddress: vi.fn(),
        listAllNotes: async () => [],
        chooseExportFile: vi.fn(),
        exportImage: vi.fn(),
      } as never,
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      layout: {
        picker: document.createElement("dialog"),
        confirmation: document.createElement("dialog"),
      },
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    element.append(backlinks, related);
    document.body.replaceChildren(element);
    const pane = make({ element, backlinks, related });
    await pane.load("plan.canvas");
    await expect.poll(() => read.mock.calls.length).toBe(1);
    expect(pane.canvasPane()?.shown()).toBe(true);
    pane.destroy();
  });
});

describe("CRM d'une colonne", () => {
  it("avec les fenêtres de l'écran et le pont du CRM, la colonne sait montrer un CRM", async () => {
    const fake = fakeBackend({ "clients.md": "---\ntype: crm\n---\n# Clients\n" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const read = vi.fn(async () => crm());
    const make = paneMaker({
      backend: {
        ...fake.backend,
        fileAddress: (path: string) => path,
        readCrm: read,
        createCrmAction: vi.fn(),
        moveCrmAction: vi.fn(),
        changeCrmAction: vi.fn(),
        deleteCrmAction: vi.fn(),
        changeCrmStages: vi.fn(),
        ...moreBackend(async () => {}),
        copyPlainText: vi.fn(),
        openWebAddress: vi.fn(),
        listLinkable: vi.fn(async () => []),
      } as never,
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      layout: {
        picker: document.createElement("dialog"),
        confirmation: document.createElement("dialog"),
      },
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    element.append(backlinks, related);
    document.body.replaceChildren(element);
    const pane = make({ element, backlinks, related });
    await pane.load("clients.md");
    await expect.poll(() => read.mock.calls.length).toBe(1);
    expect(element.classList.contains("crm-shown")).toBe(true);
    pane.destroy();
  });

  it("avec le pont de l'agenda 12, les colonnes et la corbeille, la colonne sait montrer un agenda 12", async () => {
    const fake = fakeBackend({ "salons.md": "---\ntype: agenda-12\n---\n# Salons\n" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const read = vi.fn(async () => agendaItem());
    const bridge = {
      ...{ readAgenda12: read, changeAgenda12Columns: vi.fn(), changeAgenda12Layout: vi.fn() },
      ...{ createAgenda12Event: vi.fn() },
      ...{ readAgenda12Event: vi.fn(), changeAgenda12Event: vi.fn(), listCountries: vi.fn() },
      ...{ closeAgenda12Event: vi.fn(), reopenAgenda12Event: vi.fn(), errorMessage: String },
    };
    const options = {
      backend: { ...fake.backend, fileAddress: (path: string) => path, ...bridge } as never,
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      layout: {
        picker: document.createElement("dialog"),
        confirmation: document.createElement("dialog"),
      },
      columns: { openNote: vi.fn(), activePane: vi.fn() },
      trash: { trashEvent: vi.fn() },
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure: vi.fn(),
    };
    const shows = async (deps: typeof options) => {
      const element = document.createElement("section");
      const backlinks = document.createElement("nav");
      const related = document.createElement("nav");
      element.append(backlinks, related);
      document.body.replaceChildren(element);
      const pane = paneMaker(deps)({ element, backlinks, related });
      await pane.load("salons.md");
      const shown = element.classList.contains("agenda-shown");
      pane.destroy();
      return shown;
    };
    // Rien ne se montre tant qu'une pièce manque : fenêtres, colonnes, corbeille ou pont.
    expect(await shows(options)).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
    expect(await shows({ ...options, layout: undefined } as never)).toBe(false);
    expect(await shows({ ...options, columns: undefined } as never)).toBe(false);
    expect(await shows({ ...options, trash: undefined } as never)).toBe(false);
    const incomplete = {
      ...options,
      backend: { ...(options.backend as object), readAgenda12: undefined },
    };
    expect(await shows(incomplete as never)).toBe(false);
  });

  it("donne à l'étoile de la colonne ce que l'application sait des favoris", async () => {
    const fake = fakeBackend({ "a.md": "# A" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const state = vi.fn(async () => "filled" as const);
    const toggle = vi.fn(async () => {});
    const make = paneMaker({
      backend: { ...fake.backend, fileAddress: (path) => path },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      favorites: { state, toggle },
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const star = document.createElement("button");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    element.append(star, backlinks, related);
    document.body.replaceChildren(element);
    const pane = make({ element, star, backlinks, related });
    await pane.load("a.md");
    await vi.waitFor(() => expect(star.getAttribute("aria-pressed")).toBe("true"));
    star.click();
    expect(toggle).toHaveBeenCalledWith("a.md", "filled");
    pane.destroy();
  });

  it("donne au champ d'étiquettes ce que le pont sait : lire, changer, proposer, et relire les listes", async () => {
    const fake = fakeBackend({ "a.md": "---\ntags: [perso]\n---\n# A" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const workspace = { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() };
    const error = vi.fn();
    const changeNoteTags = vi.fn(async (_path: string, tags: readonly string[]) => [...tags]);
    const make = paneMaker({
      backend: {
        ...fake.backend,
        fileAddress: (path) => path,
        noteTags: vi.fn(async () => ["perso"]),
        changeNoteTags,
        listTags: vi.fn(async () => [
          { name: "perso", count: 2 },
          { name: "voyage", count: 1 },
        ]),
      },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      workspace,
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const tags = document.createElement("div");
    document.body.replaceChildren(element, tags);
    const pane = make({
      element,
      tags,
      backlinks: document.createElement("nav"),
      related: document.createElement("nav"),
    });
    await pane.load("a.md");
    await vi.waitFor(() => expect(tags.querySelectorAll(".tag-chip")).toHaveLength(1));
    tags.querySelector<HTMLButtonElement>(".tag-new")?.click();
    expect([...tags.querySelectorAll(".tag-suggestion")].map((o) => o.textContent)).toEqual([
      "voyage1 note",
    ]);
    tags.querySelector<HTMLButtonElement>(".tag-remove")?.click();
    await vi.waitFor(() => expect(workspace.refreshTags).toHaveBeenCalledOnce());
    expect(changeNoteTags).toHaveBeenCalledWith("a.md", []);
    expect(workspace.refreshList).toHaveBeenCalledOnce();
    pane.destroy();
  });

  it("dit l'erreur d'une relecture des listes qui échoue après un changement d'étiquettes", async () => {
    const fake = fakeBackend({ "a.md": "# A" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const failure = new Error("index illisible");
    const error = vi.fn();
    const make = paneMaker({
      backend: {
        ...fake.backend,
        fileAddress: (path) => path,
        noteTags: vi.fn(async () => ["perso"]),
        changeNoteTags: vi.fn(async () => []),
        listTags: vi.fn(async () => []),
      },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      workspace: {
        path: () => "/lib",
        refreshTags: () => Promise.reject(failure),
        refreshList: vi.fn(),
      },
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const tags = document.createElement("div");
    document.body.replaceChildren(element);
    const pane = make({
      element,
      tags,
      backlinks: document.createElement("nav"),
      related: document.createElement("nav"),
    });
    await pane.load("a.md");
    await vi.waitFor(() => expect(tags.querySelectorAll(".tag-chip")).toHaveLength(1));
    tags.querySelector<HTMLButtonElement>(".tag-remove")?.click();
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith(failure));
    pane.destroy();
  });
});

describe("menu des liens d'une colonne", () => {
  it("avec un pont qui sait lister ce qu'on peut lier, `[[` ouvre le menu des liens dans l'éditeur", async () => {
    const fake = fakeBackend({ "a.md": "# A\nvoir [[Courses]]" });
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: vi.fn(), titled: vi.fn(), deleted: vi.fn(), error: vi.fn() },
    });
    const listLinkable = vi.fn(async () => [
      { path: "c.md", title: "Courses", folder: "", contentType: "note" as const, link: "Courses" },
    ]);
    const resolveLinks = vi.fn<
      (targets: readonly string[], from?: string) => Promise<LinkResolutionItem[]>
    >(async () => []);
    const make = paneMaker({
      backend: {
        ...fake.backend,
        ...{ fileAddress: (path: string) => path, listLinkable, resolveLinks },
      },
      shared,
      events: { openNote: vi.fn(), openLink: vi.fn(), error: vi.fn() },
      notebook: {
        add: vi.fn(async () => true),
        entries: vi.fn(),
        entriesIn: vi.fn(async () => []),
        copyReference: vi.fn(),
      },
      workspace: { path: () => "/lib", refreshTags: vi.fn(), refreshList: vi.fn() },
      configure: vi.fn(),
    });
    const element = document.createElement("section");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    element.append(backlinks, related);
    document.body.replaceChildren(element);
    const pane = make({ element, backlinks, related });
    await pane.load("a.md");
    pane.editor.focus();
    pane.editor.replaceRange(pane.editor.content().length, pane.editor.content().length, "[[");
    await vi.waitFor(() => expect(document.querySelector(".link-menu-option")).not.toBeNull());
    expect(document.querySelector(".link-menu-label svg")).not.toBeNull();
    expect(listLinkable).toHaveBeenCalledTimes(1);
    // Les liens ambigus sont demandés à Rust.
    await vi.waitFor(() => expect(resolveLinks).toHaveBeenCalledWith(["Courses"], "a.md"));
    pane.destroy();
    document.querySelector(".link-menu")?.remove();
  });
});
