// La colonne à deux zones (`doc/developpement/design-system.md` § 5.6) : le texte et le panneau des annotations côte
// à côte à partir de 36 rem de colonne, le panneau en bande sous le texte en dessous ; mesuré aux trois tailles de
// fenêtre du référentiel (largeurs de colonne du plan d'interface, § 1.3).
import { afterAll, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createAnnotationsPanel } from "../components/assembled/annotations-panel";
import type { PanelAnnotation } from "../state/annotations";
import type { Columns } from "../state/columns";
import { type ColumnParts, createColumnsView } from "./columns-view";
import "../theme.css";
import "../style.css";
import "./agenda-12.css";
import "./canvas.css";
import "./crm.css";
import "./crm-lists.css";
import "./mind-map.css";

const noop = () => {};

/** Une colonne de `width` sur `height` points, un faux éditeur dans sa zone du texte, le panneau montré. */
function mount(width: number, height: number) {
  const main = document.createElement("main");
  main.className = "editor";
  main.style.width = `${width}px`;
  main.style.height = `${height}px`;
  const container = document.createElement("div");
  container.className = "columns";
  main.append(container);
  document.body.replaceChildren(main);
  let parts: ColumnParts | null = null;
  const view = createColumnsView(container, {
    created: (_, created) => (parts = created),
    ...{ removed: noop, activate: noop, split: noop, resize: noop, activateTab: noop },
    ...{ closeTab: noop, closeOtherTabs: noop, closeColumnTabs: noop, placeTab: noop },
    ...{ printNote: noop, copyNote: noop, copyMarkdown: noop, showHistory: noop },
    ...{ dropTab: noop, command: noop },
  });
  const columns: Columns = {
    list: [{ id: 0, tabs: [], activeTab: null, width: 1 }],
    active: 0,
    nextId: 1,
  };
  view.render(columns);
  const shown = parts as unknown as Required<ColumnParts>;
  const editor = document.createElement("div");
  editor.className = "cm-editor";
  shown.text.append(editor);
  const panel = createAnnotationsPanel({
    ...{ reveal: noop, remove: noop, abandon: noop, focusText: noop, hide: noop },
    confirmDiscard: () => Promise.resolve(true),
    change: () => Promise.resolve(null),
    validate: () => Promise.resolve(null),
  });
  shown.annotations.append(panel.element);
  const hiddenAtCreation = getComputedStyle(shown.annotations).display === "none";
  shown.annotations.hidden = false;
  return { main, parts: shown, editor, panel, hiddenAtCreation };
}

const many = (count: number): PanelAnnotation[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `a-${String(index).padStart(4, "0")}`,
    passage: `passage ${index}`,
    text: `Le texte de l'annotation numéro ${index}.`,
    from: index * 10,
  }));

/** Laisse passer deux images : la bascule suit la largeur de l'enveloppe par un `ResizeObserver`, appelé après la
    mise en page, donc après les rappels de l'image en cours. */
const frame = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const box = (element: Element) => element.getBoundingClientRect();
/** La zone du texte et celle du panneau ensemble : toute la place sous les étiquettes. */
const row = (parts: ColumnParts) => parts.text?.parentElement as HTMLElement;
const body = (parts: ColumnParts) => parts.element.querySelector(".note-body") as HTMLElement;
const title = () => document.querySelector(".annotations-title") as HTMLElement;

afterAll(() => page.viewport(1100, 700));

describe("la colonne à deux zones", () => {
  it("met la zone du texte entre les étiquettes et les liens entrants, la zone du panneau cachée après elle", () => {
    const { parts, hiddenAtCreation } = mount(900, 500);
    const children = [...parts.element.children];
    const zones = body(parts);
    expect(children.indexOf(zones)).toBe(children.indexOf(parts.tags as HTMLElement) + 1);
    expect(children.indexOf(parts.backlinks)).toBe(children.indexOf(zones) + 1);
    expect(zones.contains(parts.text)).toBe(true);
    expect(parts.annotations.previousElementSibling).toBe(parts.text);
    expect(hiddenAtCreation).toBe(true);
  });

  it("donne toute la place au texte quand le panneau est caché", () => {
    const { parts, editor } = mount(900, 500);
    parts.annotations.hidden = true;
    expect(box(editor).width).toBe(box(row(parts)).width);
    expect(box(editor).height).toBe(box(row(parts)).height);
  });

  it("cache la zone du texte avec l'éditeur pour une carte mentale, un canvas, un CRM, une fiche ou un agenda 12", () => {
    for (const shown of [
      "mind-map-shown",
      "canvas-shown",
      "crm-shown",
      "fiche-shown",
      "agenda-shown",
    ]) {
      const { parts } = mount(900, 500);
      parts.element.classList.add(shown);
      expect(getComputedStyle(body(parts)).display, shown).toBe("none");
    }
  });
});

describe("côte à côte à partir de 36 rem de colonne", () => {
  // 1100 × 700, listes montrées : colonne de 620 ; 1500 × 900 : 1 020 ; 1500 × 900 listes cachées : 1 500.
  for (const [window, column, height, panel] of [
    [[1100, 700], 620, 640, 220],
    [[1500, 900], 1020, 840, 306],
    [[1500, 900], 1500, 840, 340],
  ] as const) {
    it(`fenêtre ${window.join(" × ")}, colonne de ${column} : panneau de ${panel} à droite du texte, pleine hauteur`, async () => {
      await page.viewport(window[0], window[1]);
      const { parts, editor, panel: shown } = mount(column, height);
      shown.show(many(2));
      await frame();
      const zone = box(parts.annotations);
      expect(Math.round(zone.width)).toBe(panel);
      expect(zone.left).toBeGreaterThanOrEqual(box(editor).right - 0.5);
      expect(zone.top).toBe(box(editor).top);
      expect(zone.height).toBe(box(row(parts)).height);
      expect(Math.round(box(editor).width + zone.width)).toBe(column);
      expect(getComputedStyle(parts.annotations).borderLeftWidth).toBe("1px");
      expect(getComputedStyle(title()).display).not.toBe("none");
    });
  }

  it("bascule à 576 points exactement (36 rem)", async () => {
    const side = mount(576, 500);
    await frame();
    expect(box(side.parts.annotations).left).toBeGreaterThan(box(side.editor).left);
    const band = mount(575, 500);
    await frame();
    expect(box(band.parts.annotations).top).toBeGreaterThanOrEqual(box(band.editor).bottom - 0.5);
  });
});

describe("en bande sous 36 rem de colonne", () => {
  it("fenêtre 900 × 600, listes montrées (colonne de 430) : sous le texte, toute la largeur, 40 % au plus, défile", async () => {
    await page.viewport(900, 600);
    const { parts, editor, panel } = mount(430, 540);
    panel.show(many(12));
    const zone = box(parts.annotations);
    expect(zone.top).toBeGreaterThanOrEqual(box(editor).bottom - 0.5);
    expect(zone.width).toBe(box(row(parts)).width);
    expect(zone.height).toBeCloseTo(0.4 * box(row(parts)).height, 0);
    expect(panel.element.scrollHeight).toBeGreaterThan(panel.element.clientHeight);
    expect(getComputedStyle(parts.annotations).borderTopWidth).toBe("1px");
  });

  it("prend la hauteur de son contenu quand il est court", () => {
    const { parts, panel } = mount(430, 540);
    panel.show([]);
    const empty = box(parts.annotations).height;
    expect(empty).toBeLessThan(0.4 * box(row(parts)).height);
    expect(empty).toBeGreaterThan(0);
  });

  it("dessine son titre, nom du panneau, avec le bouton qui le masque", async () => {
    const { panel } = mount(430, 540);
    panel.show([]);
    expect(getComputedStyle(title()).display).not.toBe("none");
    expect(title().getBoundingClientRect().height).toBeGreaterThan(0);
    const hide = panel.element.querySelector(".annotations-hide") as HTMLElement;
    expect(hide.getBoundingClientRect().width).toBeGreaterThan(0);
    await expect
      .element(page.getByRole("complementary", { name: "Annotations" }))
      .toBeInTheDocument();
  });

  it("passe au côte à côte sans perdre la carte en modification ni le défilement du panneau", async () => {
    await page.viewport(900, 600);
    const { main, panel } = mount(430, 540);
    panel.show(many(30));
    panel.edit("a-0020");
    const field = document.querySelector(".annotation-input") as HTMLTextAreaElement;
    field.value = "Texte en cours";
    field.scrollIntoView({ block: "nearest" });
    expect(panel.element.scrollTop).toBeGreaterThan(0);
    main.style.width = "900px";
    await frame();
    expect(box(panel.element).height).toBeGreaterThan(400);
    expect(document.querySelector(".annotation-input")).toBe(field);
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe("Texte en cours");
    expect(panel.element.scrollTop).toBeGreaterThan(0);
    expect(box(field).top).toBeGreaterThanOrEqual(box(panel.element).top);
    expect(box(field).bottom).toBeLessThanOrEqual(box(panel.element).bottom);
  });
});
