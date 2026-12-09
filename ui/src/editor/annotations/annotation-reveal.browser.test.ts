import type { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { marked, mountGestures } from "../../../test-support/annotation-editor";

const FILLER = Array.from({ length: 60 }, (_, n) => `Paragraphe ${n + 1}.`).join("\n\n");
/** Un passage court, loin dans la note. */
const SHORT = `${FILLER}\n\nLe ==client==[^a-1111] a refusé.\n\n${FILLER}\n\n[^a-1111]: Prix ?\n`;
/** Un passage plus haut que la vue (300 px). */
const TALL = `${FILLER}\n\nDébut ==${"mot ".repeat(600)}fin==[^a-2222].\n\n${FILLER}\n\n[^a-2222]: Long.\n`;

const flashed = (parent: HTMLElement) => marked(parent, "cm-annotation-flash");

/** La place du passage en évidence dans la vue : distance de son haut au haut de la vue, et de son milieu au milieu. */
function placeOf(parent: HTMLElement, view: EditorView) {
  const passages = [...parent.querySelectorAll(".cm-annotation-flash")];
  const top = Math.min(...passages.map((element) => element.getBoundingClientRect().top));
  const bottom = Math.max(...passages.map((element) => element.getBoundingClientRect().bottom));
  const frame = view.scrollDOM.getBoundingClientRect();
  return {
    fromTop: top - frame.top,
    fromCenter: (top + bottom) / 2 - (frame.top + frame.bottom) / 2,
  };
}

describe("aller au passage d'une annotation", () => {
  it("fait défiler un passage court jusqu'au milieu de la vue et le met en évidence, sans déplacer le curseur", async () => {
    const { parent, editor, view } = await mountGestures(SHORT);
    const cursor = view.state.selection.main.head;
    expect(editor.annotations.reveal("a-1111")).toBe(true);
    await expect.poll(() => flashed(parent)).toEqual(["client"]);
    await expect.poll(() => Math.abs(placeOf(parent, view).fromCenter)).toBeLessThan(20);
    expect(view.state.selection.main.head).toBe(cursor);
  });

  it("aligne en haut de la vue le début d'un passage plus haut qu'elle", async () => {
    const { parent, editor, view } = await mountGestures(TALL);
    expect(editor.annotations.reveal("a-2222")).toBe(true);
    await expect.poll(() => view.scrollDOM.scrollTop).toBeGreaterThan(0);
    await expect.poll(() => Math.abs(placeOf(parent, view).fromTop)).toBeLessThan(20);
  });

  it("ne fait rien pour une annotation inconnue", async () => {
    const { parent, editor, view } = await mountGestures(SHORT);
    expect(editor.annotations.reveal("a-9999")).toBe(false);
    expect(flashed(parent)).toEqual([]);
    expect(view.scrollDOM.scrollTop).toBe(0);
  });

  it("éteint la mise en évidence à la fin de son animation", async () => {
    const { parent, editor } = await mountGestures(SHORT);
    editor.annotations.reveal("a-1111");
    await expect.poll(() => flashed(parent)).toEqual(["client"]);
    parent
      .querySelector(".cm-annotation-flash")
      ?.dispatchEvent(new Event("animationend", { bubbles: true }));
    expect(flashed(parent)).toEqual([]);
  });

  it("ne s'éteint pas à la fin d'une autre animation", async () => {
    const { parent, editor } = await mountGestures(SHORT);
    editor.annotations.reveal("a-1111");
    await expect.poll(() => flashed(parent)).toEqual(["client"]);
    parent.querySelector(".cm-line")?.dispatchEvent(new Event("animationend", { bubbles: true }));
    expect(flashed(parent)).toEqual(["client"]);
  });

  it("suit la frappe tant qu'elle dure", async () => {
    const { parent, editor, view } = await mountGestures(SHORT);
    editor.annotations.reveal("a-1111");
    view.dispatch({ changes: { from: 0, insert: "Avant. " }, userEvent: "input.type" });
    await expect.poll(() => flashed(parent)).toEqual(["client"]);
  });

  it("dure 2,4 s, du fond de la mise en évidence au fond du passage, sans fondu quand on réduit les animations", async () => {
    const { parent, editor } = await mountGestures(SHORT);
    editor.annotations.reveal("a-1111");
    await expect.poll(() => flashed(parent)).toEqual(["client"]);
    const style = getComputedStyle(parent.querySelector(".cm-annotation-flash") as HTMLElement);
    expect(style.animationName).toBe("annotation-flash");
    expect(style.animationDuration).toBe("2.4s");
    const root = getComputedStyle(document.documentElement);
    expect(root.getPropertyValue("--annotation-flash-duration").trim()).toBe("2.4s");
    const reduced = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule)
      .filter((rule) => rule.conditionText.includes("prefers-reduced-motion: reduce"))
      .flatMap((rule) => [...rule.cssRules])
      .find((rule) => rule.cssText.includes("cm-annotation-flash"));
    expect(reduced?.cssText).toContain("steps(1)");
  });
});

describe("ouvrir l'annotation du passage où est le curseur", () => {
  it("dit à l'extérieur quelle annotation ouvrir quand le curseur ou la sélection est dans son passage", async () => {
    const { editor, view } = await mountGestures(SHORT);
    const opened: string[] = [];
    editor.annotations.watch({ open: (id) => opened.push(id) });
    const start = SHORT.indexOf("client");
    for (const [anchor, head] of [
      [start, start],
      [start + 6, start + 6],
      [start + 1, start + 4],
    ] as const) {
      view.dispatch({ selection: { anchor, head } });
      expect(editor.annotations.openAtCursor()).toBe(true);
    }
    expect(opened).toEqual(["a-1111", "a-1111", "a-1111"]);
  });

  it("ne dit rien quand le curseur est hors de tout passage, ou que la sélection en déborde", async () => {
    const { editor, view } = await mountGestures(SHORT);
    const opened: string[] = [];
    editor.annotations.watch({ open: (id) => opened.push(id) });
    const start = SHORT.indexOf("client");
    for (const [anchor, head] of [
      [0, 0],
      [start - 3, start + 2],
      [start + 2, start + 7 + "==[^a-1111]".length],
    ] as const) {
      view.dispatch({ selection: { anchor, head } });
      expect(editor.annotations.openAtCursor()).toBe(false);
    }
    expect(opened).toEqual([]);
  });
});

describe("ouvrir une annotation par son identifiant", () => {
  it("dit à l'extérieur d'ouvrir l'annotation, quelle que soit la sélection, si elle est lue", async () => {
    const { editor, view } = await mountGestures(SHORT);
    const opened: string[] = [];
    editor.annotations.watch({ open: (id) => opened.push(id) });
    view.dispatch({ selection: { anchor: 0 } });
    expect(editor.annotations.open("a-1111")).toBe(true);
    expect(opened).toEqual(["a-1111"]);
  });

  it("ne dit rien pour une annotation qui n'est pas lue", async () => {
    const { editor } = await mountGestures(SHORT);
    const opened: string[] = [];
    editor.annotations.watch({ open: (id) => opened.push(id) });
    expect(editor.annotations.open("a-9999")).toBe(false);
    expect(opened).toEqual([]);
  });
});
