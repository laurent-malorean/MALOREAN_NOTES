import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { annotationsShown } from "../../../test-support/annotations-read";
import { marked, mountGestures, type } from "../../../test-support/annotation-editor";

const NOTE =
  "Le ==client==[^a-1111] a refusé ==le devis==[^a-2222] hier.\n\n[^a-1111]: Prix ?\n[^a-2222]: Délai ?\n";
/** Où commence le texte de chaque passage dans `NOTE`. */
const CLIENT = NOTE.indexOf("client");
const DEVIS = NOTE.indexOf("le devis");

/** Un éditeur dont on écoute l'annotation du curseur : chaque identifiant dit (aucun : null). */
async function watched(content = NOTE) {
  const mounted = await mountGestures(content);
  const current: (string | null)[] = [];
  mounted.editor.annotations.watch({ current: (id) => current.push(id) });
  return { ...mounted, current };
}

describe("l'annotation du passage où est le curseur", () => {
  it("est dite quand le curseur entre dans un passage, puis quand il en sort", async () => {
    const { view, current } = await watched();
    view.dispatch({ selection: { anchor: CLIENT + 2 } });
    expect(current).toEqual(["a-1111"]);
    view.dispatch({ selection: { anchor: DEVIS + 1 } });
    view.dispatch({ selection: { anchor: 0 } });
    expect(current).toEqual(["a-1111", "a-2222", null]);
  });

  it("n'est pas redite tant que le curseur reste dans le même passage, même en tapant", async () => {
    const { view, current } = await watched();
    view.dispatch({ selection: { anchor: CLIENT + 1 } });
    view.dispatch({ selection: { anchor: CLIENT + 3 } });
    type(view, CLIENT + 3, "x");
    expect(current).toEqual(["a-1111"]);
  });

  it("compte les bords du passage comme dedans", async () => {
    const { view, current } = await watched();
    view.dispatch({ selection: { anchor: CLIENT + "client".length } });
    expect(current).toEqual(["a-1111"]);
  });

  it("est dite à la lecture quand le curseur était déjà dans le passage", async () => {
    const { editor, view, current } = await watched();
    editor.show(NOTE);
    view.dispatch({ selection: { anchor: CLIENT + 1 } });
    expect(current).toEqual([]);
    await annotationsShown();
    expect(current).toEqual(["a-1111"]);
  });
});

/** Un éditeur dont on écoute les clics dans un passage : chaque identifiant dit. */
async function clickWatched() {
  const mounted = await mountGestures(NOTE);
  const clicked: string[] = [];
  mounted.editor.annotations.watch({ clicked: (id) => clicked.push(id) });
  return { ...mounted, clicked };
}

const passage = (parent: HTMLElement, text: string) =>
  [...parent.querySelectorAll<HTMLElement>(".cm-annotation-passage")].find(
    (element) => element.textContent === text,
  ) as HTMLElement;

describe("le clic dans un passage", () => {
  it("est dit à chaque clic, même redit dans le même passage", async () => {
    const { parent, clicked } = await clickWatched();
    await userEvent.click(passage(parent, "client"));
    await userEvent.click(passage(parent, "client"));
    await userEvent.click(passage(parent, "le devis"));
    expect(clicked).toEqual(["a-1111", "a-1111", "a-2222"]);
  });

  it("n'est pas dit pour un clic hors de tout passage, ni quand le curseur entre au clavier", async () => {
    const { parent, view, clicked } = await clickWatched();
    const line = parent.querySelector<HTMLElement>(".cm-line") as HTMLElement;
    await userEvent.click(line, { position: { x: 2, y: 4 } });
    view.dispatch({ selection: { anchor: CLIENT + 2 }, userEvent: "select" });
    expect(view.state.selection.main.head).toBe(CLIENT + 2);
    expect(clicked).toEqual([]);
  });

  it("n'est pas dit pour un Ctrl+clic (menu du Mac) ni un Cmd+clic (lien)", async () => {
    const { parent, clicked } = await clickWatched();
    await userEvent.click(passage(parent, "client"), { modifiers: ["Meta"] });
    await userEvent.click(passage(parent, "client"), { modifiers: ["Control"] });
    expect(clicked).toEqual([]);
  });
});

describe("le passage de la carte qui a le focus", () => {
  it("est mis en évidence sans défiler ni bouger le curseur, puis ne l'est plus", async () => {
    const { parent, editor, view } = await watched();
    view.dispatch({ selection: { anchor: 1 } });
    const top = view.scrollDOM.scrollTop;
    editor.annotations.highlight("a-2222");
    expect(marked(parent, "cm-annotation-focused")).toEqual(["le devis"]);
    expect(view.state.selection.main.head).toBe(1);
    expect(view.scrollDOM.scrollTop).toBe(top);
    editor.annotations.highlight(null);
    expect(marked(parent, "cm-annotation-focused")).toEqual([]);
  });

  it("suit son passage quand le texte change avant lui", async () => {
    const { parent, editor, view } = await watched();
    editor.annotations.highlight("a-1111");
    type(view, 0, "Hier, ");
    await annotationsShown();
    expect(marked(parent, "cm-annotation-focused")).toEqual(["client"]);
  });

  it("ne met rien en évidence pour une annotation absente, ni après qu'une autre note est montrée", async () => {
    const { parent, editor } = await watched();
    editor.annotations.highlight("a-9999");
    expect(marked(parent, "cm-annotation-focused")).toEqual([]);
    editor.annotations.highlight("a-1111");
    editor.show(NOTE);
    await annotationsShown();
    expect(marked(parent, "cm-annotation-focused")).toEqual([]);
  });

  it("a le fond de la mise en évidence du passage", async () => {
    const { parent, editor } = await watched();
    editor.annotations.highlight("a-1111");
    const focused = parent.querySelector(".cm-annotation-focused") as HTMLElement;
    const probe = document.createElement("span");
    probe.style.background = "var(--annotation-passage-current-background)";
    parent.append(probe);
    expect(getComputedStyle(focused).backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
  });
});
