import { describe, expect, it } from "vitest";
import { createLayout } from "../screens/layout";
import { type Column, type Columns } from "../state/columns";
import type { Trail } from "../state/trail";
import { connectColumnBars } from "./column-bars";

const visit = (note: string) => ({ note, position: null });

/** Une colonne dont l'onglet actif (le second) a ce parcours ; le premier n'en a pas. */
const column = (id: number, trail?: Trail): Column => ({
  id,
  tabs: [
    { id: id + 1, note: "x.md", title: "X" },
    { id: id + 2, note: "a.md", title: "A", ...(trail ? { trail } : {}) },
  ],
  activeTab: id + 2,
  width: 0.5,
});
const columns = (active: number, ...list: Column[]): Columns => ({ list, active, nextId: 100 });

function setup() {
  const layout = createLayout(document.createElement("div"));
  document.body.replaceChildren(layout.mainArea);
  const walked: string[] = [];
  let current: Columns = columns(0, column(0));
  const bars = connectColumnBars(layout, {
    columns: {
      current: () => current,
      walk: (id, step) => (walked.push(`colonne ${id} : ${step}`), Promise.resolve()),
    },
    run: (action) => void action,
  });
  const show = (next: Columns) => {
    current = next;
    bars.follow(next);
  };
  return { layout, walked, bars, show };
}

describe("flèches du parcours dans la bande du haut", () => {
  it("sont toujours là, nommées, et grisées sans parcours", () => {
    const { layout } = setup();
    expect(layout.trailBack.getAttribute("aria-label")).toBe("Revenir à la note précédente");
    expect(layout.trailForward.getAttribute("aria-label")).toBe("Aller à la note suivante");
    expect(layout.trailBack.title).toBe("Revenir à la note précédente");
    expect([layout.trailBack.textContent, layout.trailForward.textContent]).toEqual(["←", "→"]);
    expect([layout.trailBack.disabled, layout.trailForward.disabled]).toEqual([true, true]);
  });

  it("suivent le parcours de l'onglet actif de la colonne active : celle qui ne mène nulle part est grisée", () => {
    const { layout, show } = setup();
    show(columns(0, column(0, { back: [visit("b.md")], forward: [] }), column(10)));
    expect([layout.trailBack.disabled, layout.trailForward.disabled]).toEqual([false, true]);
    show(columns(0, column(0, { back: [], forward: [visit("c.md")] }), column(10)));
    expect([layout.trailBack.disabled, layout.trailForward.disabled]).toEqual([true, false]);
    show(columns(10, column(0, { back: [visit("b.md")], forward: [visit("c.md")] }), column(10)));
    expect([layout.trailBack.disabled, layout.trailForward.disabled]).toEqual([true, true]);
    show(columns(0, { id: 0, tabs: [], activeTab: null, width: 1 }));
    expect([layout.trailBack.disabled, layout.trailForward.disabled]).toEqual([true, true]);
  });

  it("un clic demande le pas pour la colonne active", () => {
    const { layout, walked, show } = setup();
    show(columns(10, column(0), column(10, { back: [visit("b.md")], forward: [visit("c.md")] })));
    layout.trailBack.click();
    layout.trailForward.click();
    expect(walked).toEqual(["colonne 10 : -1", "colonne 10 : 1"]);
  });

  it("sont à droite du bouton des panneaux, dans la réserve gauche, et se cliquent", () => {
    const { layout } = setup();
    const left = layout.sidePanelsButton.parentElement as HTMLElement;
    expect([...left.children]).toEqual([
      layout.sidePanelsButton,
      layout.trailBack,
      layout.trailForward,
    ]);
  });
});

describe("mention d'enregistrement", () => {
  it("dit occupé ou au repos sur la zone principale, d'où chaque barre lit son texte", () => {
    const { layout, bars } = setup();
    expect(layout.mainArea.hasAttribute("data-saving")).toBe(false);
    bars.saving(true);
    expect(layout.mainArea.hasAttribute("data-saving")).toBe(true);
    bars.saving(false);
    expect(layout.mainArea.hasAttribute("data-saving")).toBe(false);
  });
});
