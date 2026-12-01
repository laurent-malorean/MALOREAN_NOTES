import { describe, expect, it, vi } from "vitest";
import { fakeBackend } from "../../test-support/pane-fixture";
import type { MindMapGestureItem, MindMapItem } from "../bridge";
import { createPane } from "./note-pane";
import { createSharedNotes } from "./shared-notes";

const MAP_NOTE = "---\ntype: carte-mentale\n---\n# Projet\n\n- Clients\n- Calendrier\n";
const MAP: MindMapItem = {
  roots: [
    { title: "Clients", color: null, detail: [], children: [] },
    { title: "Calendrier", color: null, detail: [], children: [] },
  ],
  places: [
    { x: 0, y: 0 },
    { x: 0, y: 160 },
  ],
};

function mount(withMaps = true, failing = false) {
  const element = document.createElement("section");
  element.style.cssText = "width:800px;height:500px;display:flex;flex-direction:column";
  const backlinks = document.createElement("nav");
  const related = document.createElement("nav");
  const format = document.createElement("div");
  format.hidden = true;
  element.append(backlinks, related);
  document.body.replaceChildren(element);
  const fake = fakeBackend({ "projet.md": MAP_NOTE, "autre.md": "# Autre\n\ntexte" });
  const edits: [string, MindMapGestureItem][] = [];
  const saved: [string, MindMapItem][] = [];
  const read: string[] = [];
  /** Où en est la barre de mise en forme (cachée ?) quand la carte est lue : la carte se dessine sur sa place définitive. */
  const formatWhenRead: boolean[] = [];
  const ignore = () => {};
  const errors: unknown[] = [];
  const opened: [string, boolean][] = [];
  const asked: [string, string, string | null, string | null][] = [];
  const written: [string, number][] = [];
  const shown: string[] = [];
  let chosen: { path: string; folder: string } | null = {
    path: "/Users/moi/Documents/Projet.png",
    folder: "/Users/moi/Documents",
  };
  const backend = withMaps
    ? {
        ...fake.backend,
        readMindMap: async (path: string) => {
          read.push(path);
          formatWhenRead.push(format.hidden === true);
          if (failing) throw new Error("carte illisible");
          return structuredClone(MAP);
        },
        saveMindMap: async (path: string, map: MindMapItem) => void saved.push([path, map]),
        editMindMap: async (path: string, gesture: MindMapGestureItem) => {
          edits.push([path, gesture]);
          return { map: structuredClone(MAP), node: "0" };
        },
        chooseExportFile: async (
          title: string,
          format: string,
          folder: string | null,
          near: string | null,
        ) => {
          asked.push([title, format, folder, near]);
          return chosen;
        },
        exportImage: async (destination: string, png: Uint8Array) =>
          void written.push([destination, png.length]),
      }
    : fake.backend;
  const shared = createSharedNotes({
    backend: fake.backend,
    events: { saved: ignore, titled: ignore, deleted: ignore, error: ignore },
  });
  const pane = createPane(
    { element, format, backlinks, related },
    {
      backend,
      shared,
      events: {
        openNote: ignore,
        openLink: (title, inNewTab) => opened.push([title, inNewTab]),
        error: (e) => errors.push(e),
        show: (message) => shown.push(message),
      },
      resolveImage: (src) => src,
    },
  );
  return {
    pane,
    element,
    format,
    formatWhenRead,
    edits,
    saved,
    read,
    errors,
    opened,
    fake,
    asked,
    written,
    shown,
    cancel: () => void (chosen = null),
  };
}

const mapShown = (element: HTMLElement) => element.classList.contains("mind-map-shown");

describe("colonne : une carte mentale", () => {
  it("montre la carte à la place de l'éditeur, puis l'éditeur pour une note ordinaire", async () => {
    const m = mount();
    await m.pane.load("projet.md");
    expect(mapShown(m.element)).toBe(true);
    expect(m.format.hidden).toBe(true);
    await vi.waitFor(() =>
      expect(m.element.querySelectorAll(".mind-map-node[data-path]")).toHaveLength(2),
    );
    expect(m.read).toEqual(["projet.md"]);
    await m.pane.load("autre.md");
    expect(mapShown(m.element)).toBe(false);
    expect(m.format.hidden).toBe(false);
    expect(m.element.querySelector(".mind-map")).toBeNull();
    await m.pane.load(null);
    expect(mapShown(m.element)).toBe(false);
    expect(m.format.hidden).toBe(true);
  });

  it("cache la barre de mise en forme avant de lire la carte, même si la note d'avant la montrait", async () => {
    const m = mount();
    await m.pane.load("autre.md");
    expect(m.format.hidden).toBe(false);
    await m.pane.load("projet.md");
    expect(m.formatWhenRead).toEqual([true]);
    expect(m.format.hidden).toBe(true);
  });

  it("joue chaque geste par Rust sur la carte de la colonne, sans toucher au texte de la note", async () => {
    const m = mount();
    await m.pane.load("projet.md");
    await vi.waitFor(() =>
      expect(m.element.querySelectorAll(".mind-map-node[data-path]")).toHaveLength(2),
    );
    const node = m.element.querySelector(".mind-map-node[data-path='1']") as HTMLElement;
    node.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    (document.querySelectorAll(".context-menu button")[0] as HTMLElement).click();
    await vi.waitFor(() =>
      expect(m.edits).toEqual([["projet.md", { kind: "color", node: "1", color: "rouge" }]]),
    );
    expect(m.fake.calls.some((c) => c.startsWith("enregistrer"))).toBe(false);
  });

  it("annuler remplace la carte entière de la colonne par Rust", async () => {
    const m = mount();
    await m.pane.load("projet.md");
    await vi.waitFor(() =>
      expect(m.element.querySelectorAll(".mind-map-node[data-path]")).toHaveLength(2),
    );
    const node = m.element.querySelector(".mind-map-node[data-path='1']") as HTMLElement;
    node.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    (document.querySelectorAll(".context-menu button")[0] as HTMLElement).click();
    await vi.waitFor(() => expect(m.edits).toHaveLength(1));
    const view = m.element.querySelector(".mind-map") as HTMLElement;
    await vi.waitFor(() => expect(m.read.length).toBeGreaterThan(1));
    view.dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, bubbles: true }));
    await vi.waitFor(() => expect(m.saved).toHaveLength(1));
    expect(m.saved[0]?.[0]).toBe("projet.md");
  });

  it("l'image de la carte est écrite là où la fenêtre d'enregistrement l'a désignée, qui s'ouvre toujours dans le dossier de la carte", async () => {
    localStorage.removeItem("malorean.export-folder");
    const m = mount();
    await m.pane.load("projet.md");
    await vi.waitFor(() =>
      expect(m.element.querySelectorAll(".mind-map-node[data-path]")).toHaveLength(2),
    );
    const export_ = () =>
      (
        m.element.querySelector(
          ".view-controls button[aria-label='Exporter en image']",
        ) as HTMLElement
      ).click();
    export_();
    await vi.waitFor(() => expect(m.written).toHaveLength(1));
    expect(m.asked).toEqual([["Projet", "png", null, "projet.md"]]);
    expect(m.written[0]?.[0]).toBe("/Users/moi/Documents/Projet.png");
    expect(m.written[0]?.[1]).toBeGreaterThan(100);
    expect(m.shown).toEqual(["« Projet » exportée dans /Users/moi/Documents/Projet.png"]);
    export_();
    await vi.waitFor(() => expect(m.asked).toHaveLength(2));
    expect(m.asked[1]).toEqual(["Projet", "png", null, "projet.md"]);
    m.cancel();
    export_();
    await vi.waitFor(() => expect(m.asked).toHaveLength(3));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(m.written).toHaveLength(2);
    expect(m.errors).toEqual([]);
    localStorage.removeItem("malorean.export-folder");
  });

  it("suit un changement venu du disque", async () => {
    const m = mount();
    await m.pane.load("projet.md");
    await vi.waitFor(() => expect(m.read).toHaveLength(1));
    await m.pane.followDisk();
    expect(m.read).toEqual(["projet.md", "projet.md"]);
  });

  it("révéler un nœud choisit ce nœud de la carte", async () => {
    const m = mount();
    await m.pane.load("projet.md");
    await vi.waitFor(() =>
      expect(m.element.querySelectorAll(".mind-map-node[data-path]")).toHaveLength(2),
    );
    m.pane.revealNode("1");
    await vi.waitFor(() =>
      expect(m.element.querySelector(".mind-map-node.selected")?.getAttribute("data-path")).toBe(
        "1",
      ),
    );
  });

  it("détruire la colonne retire la carte", async () => {
    const m = mount();
    await m.pane.load("projet.md");
    await vi.waitFor(() =>
      expect(m.element.querySelectorAll(".mind-map-node[data-path]")).toHaveLength(2),
    );
    m.pane.destroy();
    expect(m.element.querySelector(".mind-map")).toBeNull();
  });

  it("sans carte mentale branchée, la note reste du texte", async () => {
    const m = mount(false);
    await m.pane.load("projet.md");
    expect(mapShown(m.element)).toBe(false);
  });

  it("une erreur de lecture de la carte est annoncée", async () => {
    const m = mount(true, true);
    await m.pane.load("projet.md");
    expect(m.errors).toHaveLength(1);
  });
});
