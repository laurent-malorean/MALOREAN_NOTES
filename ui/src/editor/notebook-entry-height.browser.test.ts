// La hauteur de la zone de saisie d'un cahier de recherche : 5 lignes vide, réglée par la poignée de hauteur posée
// au-dessus d'elle, gardée, et toujours bornée par la place que le cahier garde pour se lire.
import { beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { memoryStorage } from "../../test-support/storage";
import { keptHeight } from "../state/kept-height";
import { createEditor } from "./editor";
import "../theme.css";
import "../style.css";

const KEY = "malorean.notebook-entry-height";
const NOTEBOOK = `---\ntype: cahier-de-recherche\n---\n# Levures\n\n${"- 18:30 - un\n".repeat(60)}`;

/** Monte un cahier dans une colonne haute de `height` pixels. */
function mount(storage = memoryStorage(), height = 700) {
  const parent = document.createElement("div");
  parent.className = "editor";
  parent.style.height = `${height}px`;
  document.body.replaceChildren(parent);
  const editor = createEditor(parent, () => undefined, {
    addEntry: async () => true,
    entryHeight: keptHeight(storage, "notebook-entry-height"),
  });
  editor.show(NOTEBOOK);
  const find = <T extends HTMLElement>(selector: string) => parent.querySelector(selector) as T;
  const field = find<HTMLTextAreaElement>(".notebook-entry-text");
  const handle = find(".notebook-entry > .height-handle");
  const line = Number.parseFloat(getComputedStyle(field).lineHeight);
  const press = (key: string) =>
    handle.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const drag = (dy: number) => {
    const y = handle.getBoundingClientRect().top + 3;
    const at = (clientY: number) => ({ bubbles: true, cancelable: true, clientY });
    handle.dispatchEvent(new PointerEvent("pointerdown", at(y)));
    document.dispatchEvent(new PointerEvent("pointermove", at(y + dy)));
    document.dispatchEvent(new PointerEvent("pointerup", at(y + dy)));
  };
  const type = (text: string) => {
    field.value = text;
    field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };
  return { parent, editor, storage, find, field, handle, line, press, drag, type };
}

const heightOf = (element: Element) => element.getBoundingClientRect().height;
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

beforeAll(async () => {
  await page.viewport(1200, 900);
});

describe("hauteur de la zone de saisie du cahier", () => {
  it("la poignée, nommée, est en haut de la zone de saisie", () => {
    const { handle, find } = mount();
    expect(handle.getAttribute("aria-label")).toBe("Hauteur de la zone de saisie");
    expect(find(".notebook-entry").firstElementChild).toBe(handle);
  });

  it("tirée vers le haut, la zone s'agrandit d'autant, sans suivre son texte ensuite, même vidée", async () => {
    const { field, drag, type, storage, find, line } = mount();
    const from = heightOf(field);
    expect(from).toBeCloseTo(5 * line + 16, 0);
    drag(-150);
    expect(heightOf(field)).toBeCloseTo(from + 150, 0);
    expect(storage.items.get(KEY)).toBe(String(Math.round(from + 150)));
    type("ligne\n".repeat(40));
    expect(heightOf(field)).toBeCloseTo(from + 150, 0);
    await userEvent.click(find(".notebook-entry button.primary"));
    await expect.poll(() => field.value).toBe("");
    expect(heightOf(field)).toBeCloseTo(from + 150, 0);
  });

  it("au clavier : Début rend 5 lignes, Fin laisse 5 lignes du cahier à lire", async () => {
    const { field, press, find, line } = mount();
    press("ArrowUp");
    expect(heightOf(field)).toBeCloseTo(5 * line + 16 + 16, 0);
    press("End");
    await frames();
    const text = Number.parseFloat(getComputedStyle(find(".cm-line")).lineHeight);
    expect(Math.abs(heightOf(find(".cm-scroller")) - 5 * text)).toBeLessThan(3);
    press("Home");
    expect(heightOf(field)).toBeCloseTo(5 * line + 16, 0);
  });

  it("la hauteur gardée est retrouvée ; un double-clic la rend à son texte", () => {
    const { field, handle, storage, line } = mount(memoryStorage({ [KEY]: "300" }));
    expect(heightOf(field)).toBe(300);
    handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(storage.items.size).toBe(0);
    expect(heightOf(field)).toBeCloseTo(5 * line + 16, 0);
  });

  it("une hauteur gardée dans une plus grande fenêtre laisse le cahier lisible, puis revient avec la place", async () => {
    const { parent, field, find } = mount(memoryStorage({ [KEY]: "500" }), 480);
    await frames();
    expect(heightOf(field)).toBeLessThan(400);
    expect(heightOf(find(".cm-scroller"))).toBeGreaterThan(140);
    const bottom = () => parent.getBoundingClientRect().bottom + 0.5;
    expect(find(".cm-panels-bottom").getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom());
    parent.style.height = "850px";
    await frames();
    expect(heightOf(field)).toBe(500);
  });

  it("dans une colonne très basse, la zone passe sous 5 lignes et son bouton reste visible", async () => {
    const { parent, field, find, line } = mount(memoryStorage(), 260);
    await frames();
    expect(heightOf(field)).toBeLessThan(5 * line);
    expect(heightOf(field)).toBeGreaterThanOrEqual(line);
    const button = find(".notebook-entry button.primary").getBoundingClientRect();
    expect(button.bottom).toBeLessThanOrEqual(parent.getBoundingClientRect().bottom);
  });
});
