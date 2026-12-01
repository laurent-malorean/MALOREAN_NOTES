import { describe, expect, it } from "vitest";
import type { Column, Columns, TabDrop } from "../state/columns";
import { type ColumnParts, createColumnsView } from "./columns-view";
import "../theme.css";
import "../style.css";

const AREA_WIDTH = 1000;

function mount() {
  const container = document.createElement("div");
  container.className = "columns";
  container.style.width = `${AREA_WIDTH}px`;
  container.style.height = "300px";
  document.body.replaceChildren(container);
  const created: { id: number; parts: ColumnParts; connected: boolean }[] = [];
  const removed: number[] = [];
  const activated: number[] = [];
  const resized: { divider: number; delta: number }[] = [];
  const tabs: string[] = [];
  const drops: { tab: number; drop: TabDrop }[] = [];
  let splits = 0;
  const view = createColumnsView(container, {
    created: (id, parts) => created.push({ id, parts, connected: parts.element.isConnected }),
    removed: (id) => removed.push(id),
    activate: (id) => activated.push(id),
    split: () => (splits += 1),
    resize: (divider, delta) => resized.push({ divider, delta }),
    activateTab: (tab) => tabs.push(`activer ${tab}`),
    closeTab: (tab) => tabs.push(`fermer ${tab}`),
    closeOtherTabs: (tab) => tabs.push(`fermer les autres ${tab}`),
    closeColumnTabs: (tab) => tabs.push(`fermer tout ${tab}`),
    placeTab: (tab, placement) => tabs.push(`placer ${tab} ${placement}`),
    printNote: (path) => tabs.push(`imprimer ${path}`),
    copyNote: (path) => tabs.push(`copier ${path}`),
    copyMarkdown: (path) => tabs.push(`copier en Markdown ${path}`),
    showHistory: (path) => tabs.push(`historique ${path}`),
    dropTab: (tab, drop) => drops.push({ tab, drop }),
    command: (command) => tabs.push(`commande ${command}`),
  });
  return {
    container,
    view,
    created,
    removed,
    activated,
    resized,
    tabs,
    drops,
    splits: () => splits,
  };
}

const state = (widths: readonly number[], active = 0, ids = widths.map((_, i) => i)): Columns => ({
  list: widths.map((width, index) => ({
    id: ids[index] as number,
    tabs: [],
    activeTab: null,
    width,
  })),
  active,
  nextId: widths.length,
});

const sections = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>(".column"),
];
const dividers = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>(".column-divider"),
];
const splitButton = (column: HTMLElement) =>
  column.querySelector<HTMLButtonElement>(".column-split") as HTMLButtonElement;

/** Ouvre le menu du premier onglet de `column` et clique le choix à la position `entry`. */
function menuChoice(column: HTMLElement, entry: number) {
  column
    .querySelector<HTMLElement>('[role="tab"]')
    ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  [...document.querySelectorAll<HTMLButtonElement>(".context-menu button")].at(entry)?.click();
}

describe("colonnes à l'écran", () => {
  it("une section par colonne, un séparateur entre deux voisines, chacune à sa largeur", () => {
    const { container, view } = mount();
    view.render(state([0.25, 0.75], 1));
    expect([...container.children].map((element) => element.className)).toEqual([
      "column",
      "column-divider",
      "column active",
    ]);
    expect(sections(container).map((column) => column.style.flexGrow)).toEqual(["0.25", "0.75"]);
    expect(sections(container)[1]?.getBoundingClientRect().width).toBeGreaterThan(
      2.9 * (sections(container)[0]?.getBoundingClientRect().width ?? 0),
    );
    expect(dividers(container)[0]?.getAttribute("role")).toBe("separator");
    expect(dividers(container)[0]?.getAttribute("aria-orientation")).toBe("vertical");
  });

  it("annonce chaque nouvelle colonne une seule fois, déjà à l'écran, avec la place de ses liens entrants", () => {
    const { container, view, created } = mount();
    view.render(state([1]));
    view.render(state([0.5, 0.5]));
    expect(created.map((entry) => entry.id)).toEqual([0, 1]);
    expect(created.every((entry) => entry.connected)).toBe(true);
    const parts = created[1]?.parts as ColumnParts;
    expect(parts.element).toBe(sections(container)[1]);
    expect(parts.backlinks.parentElement).toBe(parts.element);
    expect(parts.backlinks.hidden).toBe(true);
    expect(parts.backlinks.getAttribute("aria-label")).toBe("Liens entrants");
    expect(parts.related.previousElementSibling).toBe(parts.backlinks);
    expect(parts.related.hidden).toBe(true);
    expect(parts.related.getAttribute("aria-label")).toBe("Notes proches");
    expect(parts.related.className).toBe("backlinks related-notes");
  });

  it("garde l'élément d'une colonne, et ce qui y a le focus, tant qu'elle existe", () => {
    const { container, view, created } = mount();
    view.render(state([1]));
    const field = document.createElement("input");
    created[0]?.parts.element.append(field);
    field.focus();
    view.render(state([1]));
    expect(document.activeElement).toBe(field);
    view.render(state([0.5, 0.5]));
    expect(sections(container)[0]).toBe(created[0]?.parts.element);
  });

  it("chaque colonne offre, sous ses onglets et au-dessus de ses liens entrants, une barre d'étiquettes cachée au départ", () => {
    const { container, view, created } = mount();
    view.render(state([1]));
    const column = sections(container)[0] as HTMLElement;
    const tags = created[0]?.parts.tags as HTMLElement;
    expect(tags.className).toBe("tag-bar");
    expect(tags.hidden).toBe(true);
    expect(getComputedStyle(tags).display).toBe("none");
    expect(tags.previousElementSibling).toBe(column.querySelector(".format-bar"));
    expect(tags.nextElementSibling).toBe(column.querySelector(".backlinks"));
    tags.hidden = false;
    expect(getComputedStyle(tags).display).toBe("block");
  });

  it("une colonne disparue quitte l'écran, avec son séparateur, et le dit une fois", () => {
    const { container, view, removed } = mount();
    view.render(state([0.4, 0.3, 0.3]));
    view.render(state([0.4, 0.6], 0, [0, 2]));
    view.render(state([0.4, 0.6], 0, [0, 2]));
    expect(removed).toEqual([1]);
    expect(sections(container)).toHaveLength(2);
    expect(dividers(container)).toHaveLength(1);
    view.render(state([1]));
    expect(dividers(container)).toHaveLength(0);
  });

  it("une colonne remplacée par une autre laisse sa place à la nouvelle", () => {
    const { container, view, created } = mount();
    view.render(state([0.5, 0.5]));
    view.render(state([0.5, 0.5], 0, [0, 2]));
    const [first, second] = sections(container);
    expect(first).toBe(created[0]?.parts.element);
    expect(second).toBe(created[2]?.parts.element);
    expect(sections(container)).toHaveLength(2);
  });

  it("chaque colonne se nomme, son en-tête porte le bouton « Diviser », ses liens entrants se rangent dessous", () => {
    const { container, view } = mount();
    view.render(state([1]));
    const column = sections(container)[0] as HTMLElement;
    expect(column.getAttribute("aria-label")).toBe("Colonne");
    const header = column.querySelector(".column-header") as HTMLElement;
    expect(header.lastElementChild).toBe(splitButton(column));
    const tablist = header.querySelector(".tabs") as HTMLElement;
    expect(tablist.getAttribute("role")).toBe("tablist");
    expect(tablist.getAttribute("aria-label")).toBe("Onglets");
    expect(tablist.className).toBe("tabs");
    expect(splitButton(column).textContent).toBe("◫");
    expect(column.querySelector(".backlinks")?.getAttribute("aria-label")).toBe("Liens entrants");
  });

  it("chaque colonne a sa barre de mise en forme, sous ses onglets et avant ses étiquettes, cachée tant que la colonne ne la montre pas", () => {
    const { container, view, created, tabs } = mount();
    view.render(state([1, 2]));
    for (const column of sections(container)) {
      const format = column.querySelector(".format-bar") as HTMLElement;
      expect(format.previousElementSibling).toBe(column.querySelector(".column-header"));
      expect(format.nextElementSibling?.className).toBe("tag-bar");
      expect(format.hidden).toBe(true);
      expect(format.getAttribute("role")).toBe("toolbar");
    }
    expect(created.map(({ parts }) => parts.format)).toEqual(
      sections(container).map((column) => column.querySelector(".format-bar")),
    );
    const first = created[0]?.parts.format as HTMLElement;
    expect(getComputedStyle(first).display).toBe("none");
    first.hidden = false;
    expect(getComputedStyle(first).display).toBe("flex");
    (first.querySelector('[data-command="bold"]') as HTMLButtonElement).click();
    expect(tabs).toEqual(["commande bold"]);
  });

  it("l'en-tête de chaque colonne a un micro (fiche 0140) : visible tant que la barre de mise en forme est cachée, il lance la saisie vocale sans prendre le focus", () => {
    const { container, view, tabs } = mount();
    view.render(state([1]));
    const column = sections(container)[0] as HTMLElement;
    const microphone = column.querySelector(
      ".column-header .column-microphone",
    ) as HTMLButtonElement;
    // À gauche de l'en-tête : la fenêtre d'une action du CRM recouvre le bord droit.
    expect(microphone).toBe(column.querySelector(".column-header")?.firstElementChild);
    expect(microphone.dataset.command).toBe("voice-input");
    expect(microphone.className).toContain("format-button");
    expect(microphone.disabled).toBe(true);
    expect(getComputedStyle(microphone).display).not.toBe("none");
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    microphone.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    microphone.disabled = false;
    microphone.click();
    expect(tabs).toEqual(["commande voice-input"]);
    // La barre de mise en forme a son propre micro : celui de l'en-tête s'efface.
    (column.querySelector(".format-bar") as HTMLElement).hidden = false;
    expect(getComputedStyle(microphone).display).toBe("none");
  });

  it("n'a plus de flèches du parcours en tête de colonne : elles sont dans la bande du haut", () => {
    const { container, view } = mount();
    view.render(state([1]));
    expect(container.querySelector(".note-trail")).toBeNull();
    expect(container.querySelector(".trail-step")).toBeNull();
  });

  it("montre les onglets de chaque colonne, et transmet leurs clics", () => {
    const { container, view, tabs } = mount();
    const columns: Columns = {
      list: [
        { id: 0, tabs: [{ id: 1, note: "a.md", title: "A" }], activeTab: 1, width: 0.5 },
        {
          id: 2,
          tabs: [
            { id: 3, note: "b.md", title: "B" },
            { id: 4, note: "c.md", title: null },
          ],
          activeTab: 4,
          width: 0.5,
        },
      ],
      active: 2,
      nextId: 5,
    };
    view.render(columns);
    const second = sections(container)[1] as HTMLElement;
    const labels = [...second.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
    expect(labels).toEqual(["B×", "c×"]);
    second.querySelector<HTMLElement>('[role="tab"]')?.click();
    second.querySelector<HTMLElement>(".tab-close")?.click();
    for (const entry of [0, 4, 5, -4, -3, -2, -1]) menuChoice(second, entry);
    expect(tabs).toEqual([
      "activer 3",
      "fermer 3",
      "placer 3 newTab",
      "fermer les autres 3",
      "fermer tout 3",
      "imprimer b.md",
      "copier b.md",
      "copier en Markdown b.md",
      "historique b.md",
    ]);
    view.render({
      ...columns,
      list: [
        columns.list[0] as (typeof columns.list)[0],
        { ...(columns.list[1] as (typeof columns.list)[0]), tabs: [], activeTab: null },
      ],
    });
    expect(second.querySelectorAll('[role="tab"]')).toHaveLength(0);
  });

  it("un clic ou le focus dans une colonne la rend active, avant tout autre effet du clic", () => {
    const { container, view, activated, created } = mount();
    view.render(state([0.5, 0.5]));
    const inner = document.createElement("button");
    inner.addEventListener("mousedown", (event) => event.stopPropagation());
    created[1]?.parts.element.append(inner);
    inner.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    sections(container)[0]?.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(activated).toEqual([1, 0]);
  });

  it("le bouton « Diviser » demande une colonne de plus, et disparaît à trois colonnes", () => {
    const { container, view, splits } = mount();
    view.render(state([0.5, 0.5]));
    const button = splitButton(sections(container)[0] as HTMLElement);
    expect(button.title).toBe("Diviser la colonne");
    expect(button.hidden).toBe(false);
    button.click();
    expect(splits()).toBe(1);
    view.render(state([0.4, 0.3, 0.3]));
    expect(sections(container).map((column) => splitButton(column).hidden)).toEqual([
      true,
      true,
      true,
    ]);
    expect(splitButton(sections(container)[0] as HTMLElement).getBoundingClientRect().width).toBe(
      0,
    );
  });

  it("glisser un séparateur demande de déplacer la largeur jusqu'au pointeur", () => {
    const { container, view, resized } = mount();
    view.render(state([0.25, 0.25, 0.5]));
    const divider = dividers(container)[1] as HTMLElement;
    const box = divider.getBoundingClientRect();
    const centre = box.left + box.width / 2;
    const free = AREA_WIDTH - 2 * box.width;
    const down = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
    divider.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    document.dispatchEvent(new PointerEvent("pointermove", { clientX: centre + 100 }));
    expect(resized).toHaveLength(1);
    expect(resized[0]?.divider).toBe(1);
    expect(resized[0]?.delta).toBeCloseTo(100 / free, 6);
    document.dispatchEvent(new PointerEvent("pointerup"));
    document.dispatchEvent(new PointerEvent("pointermove", { clientX: centre + 50 }));
    expect(resized).toHaveLength(1);
  });

  describe("glisser un onglet", () => {
    /** Deux ou trois colonnes : la première a les onglets 1 et 2, les autres aucun. */
    const withTabs = (widths: readonly number[]): Columns => {
      const columns = state(widths);
      const [first, ...others] = columns.list;
      const tabs = [
        { id: 1, note: "a.md", title: "A" },
        { id: 2, note: "b.md", title: "B" },
      ];
      return { ...columns, list: [{ ...(first as Column), tabs, activeTab: 1 }, ...others] };
    };
    const tabElements = (column: HTMLElement) => [
      ...column.querySelectorAll<HTMLElement>('[role="tab"]'),
    ];
    const drag = (target: Element, type: string, at = 0) => {
      const event = new DragEvent(type, { bubbles: true, cancelable: true, clientX: at });
      target.dispatchEvent(event);
      return event;
    };
    /** Un point de la colonne, à cette part de sa largeur depuis la gauche. */
    const point = (column: HTMLElement, part: number) => {
      const box = column.getBoundingClientRect();
      return box.left + part * box.width;
    };

    it("au milieu d'une colonne, l'onglet y va ; au bord, une colonne s'ouvre de ce côté", () => {
      const { container, view, drops } = mount();
      // Deux colonnes de 500 pixels, à des abscisses entières : la limite d'un bord tombe sur un pixel.
      container.style.width = "1005px";
      view.render(withTabs([0.5, 0.5]));
      const [first, second] = sections(container) as [HTMLElement, HTMLElement];
      expect(second.getBoundingClientRect().width).toBe(500);
      expect(Number.isInteger(second.getBoundingClientRect().left)).toBe(true);
      const body = second.querySelector(".backlinks") as HTMLElement;
      const tab = tabElements(first)[1] as HTMLElement;
      drag(tab, "dragstart");
      const over = drag(body, "dragover", point(second, 0.5));
      expect(over.defaultPrevented).toBe(true);
      expect(second.dataset.drop).toBe("inside");
      drag(body, "dragover", point(second, 0.2));
      expect(second.dataset.drop).toBe("left");
      drag(body, "dragover", point(second, 0.8));
      expect(second.dataset.drop).toBe("right");
      drag(body, "dragover", point(second, 0.25));
      expect(second.dataset.drop).toBe("inside");
      drag(body, "dragover", point(second, 0.75));
      expect(second.dataset.drop).toBe("inside");
      drag(body, "dragleave");
      expect(second.dataset.drop).toBeUndefined();
      const dropped = drag(body, "drop", point(second, 0.5));
      expect(dropped.defaultPrevented).toBe(true);
      expect(drag(body, "dragover", point(second, 0.5)).defaultPrevented).toBe(false);
      drag(tab, "dragstart");
      drag(body, "drop", point(second, 0.2));
      drag(tab, "dragstart");
      drag(first, "drop", point(first, 0.8));
      expect(second.dataset.drop).toBeUndefined();
      expect(drops).toEqual([
        { tab: 2, drop: { column: 1, before: null } },
        { tab: 2, drop: { column: 1, side: "left" } },
        { tab: 2, drop: { column: 0, side: "right" } },
      ]);
    });

    it("sur la barre d'onglets, l'onglet se place avant celui qu'on survole, sinon à la fin", () => {
      const { container, view, drops } = mount();
      view.render(withTabs([0.5, 0.5]));
      const [first, second] = sections(container) as [HTMLElement, HTMLElement];
      const [one, two] = tabElements(first) as [HTMLElement, HTMLElement];
      drag(two, "dragstart");
      drag(one.querySelector(".tab-title") as HTMLElement, "dragover", point(first, 0.1));
      expect(one.classList.contains("drop-before")).toBe(true);
      expect(first.dataset.drop).toBe("inside");
      drag(one, "dragleave");
      expect(one.classList.contains("drop-before")).toBe(false);
      drag(one, "drop", point(first, 0.1));
      drag(two, "dragstart");
      drag(second.querySelector(".tabs") as HTMLElement, "drop", point(second, 0.9));
      expect(drops).toEqual([
        { tab: 2, drop: { column: 0, before: 1 } },
        { tab: 2, drop: { column: 1, before: null } },
      ]);
    });

    it("à trois colonnes, le bord d'une colonne la reçoit comme son milieu", () => {
      const { container, view, drops } = mount();
      view.render(withTabs([0.4, 0.3, 0.3]));
      const [first, , third] = sections(container) as [HTMLElement, HTMLElement, HTMLElement];
      drag(tabElements(first)[0] as HTMLElement, "dragstart");
      drag(third, "dragover", point(third, 0.95));
      expect(third.dataset.drop).toBe("inside");
      drag(third, "drop", point(third, 0.95));
      expect(drops).toEqual([{ tab: 1, drop: { column: 2, before: null } }]);
    });

    it("l'éditeur ne cache pas le survol ; la fin du glissement efface ce qu'il montrait", () => {
      const { container, view } = mount();
      view.render(withTabs([0.5, 0.5]));
      const [first, second] = sections(container) as [HTMLElement, HTMLElement];
      const editor = document.createElement("div");
      editor.addEventListener("dragover", (event) => event.stopPropagation());
      second.append(editor);
      const tab = tabElements(first)[0] as HTMLElement;
      drag(tab, "dragstart");
      drag(editor, "dragover", point(second, 0.5));
      drag(tab.querySelector(".tab-title") as HTMLElement, "dragover", point(first, 0.1));
      expect(second.dataset.drop).toBe("inside");
      expect(tab.classList.contains("drop-before")).toBe(true);
      drag(tab, "dragend");
      expect(second.dataset.drop).toBeUndefined();
      expect(first.dataset.drop).toBeUndefined();
      expect(tab.classList.contains("drop-before")).toBe(false);
    });

    it("ce qui n'est pas un onglet glissé n'est ni accepté ni pris à l'éditeur", () => {
      const { container, view, drops } = mount();
      view.render(withTabs([0.5, 0.5]));
      const [first, second] = sections(container) as [HTMLElement, HTMLElement];
      const editor = document.createElement("div");
      const reached: string[] = [];
      editor.addEventListener("drop", () => reached.push("drop"));
      second.append(editor);
      expect(drag(editor, "dragover", point(second, 0.5)).defaultPrevented).toBe(false);
      drag(editor, "drop", point(second, 0.5));
      const tab = tabElements(first)[0] as HTMLElement;
      drag(tab, "dragstart");
      drag(editor, "drop", point(second, 0.5));
      drag(editor, "dragover", point(second, 0.5));
      drag(tab, "dragend");
      expect(second.dataset.drop).toBeUndefined();
      expect(drag(editor, "dragover", point(second, 0.5)).defaultPrevented).toBe(false);
      drag(editor, "drop", point(second, 0.5));
      expect(reached).toEqual(["drop", "drop"]);
      expect(drops).toEqual([{ tab: 1, drop: { column: 1, before: null } }]);
    });
  });

  it("donne à chaque colonne la place de son étoile, dans l'en-tête, juste avant le bouton « Diviser »", () => {
    const m = mount();
    m.view.render(state([1, 1]));
    for (const [index, column] of sections(m.container).entries()) {
      const star = column.querySelector<HTMLButtonElement>(".column-header .favorite-star");
      expect(star).not.toBeNull();
      expect(star?.nextElementSibling).toBe(splitButton(column));
      expect(m.created[index]?.parts.star).toBe(star);
    }
  });
});
