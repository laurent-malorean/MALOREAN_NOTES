// La hauteur de la zone du message des colonnes Claude Code et Codex : elle grandit avec son texte, se règle par la
// poignée de hauteur posée au-dessus d'elle, et laisse toujours sa place à la conversation.
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { NEW_CONVERSATION } from "../state/claude-column";
import { CLAUDE_COLUMN, type ColumnAssistant, createClaudeColumnView } from "./claude-column-view";
import "../theme.css";
import "../style.css";
import { memoryStorage } from "../../test-support/storage";

const KEY = "malorean.claude-input-height";
const column = document.createElement("section");
const sent: string[] = [];

/** Monte la colonne dans une fenêtre haute de `height` pixels, avec une longue conversation. */
function mount(
  storage = memoryStorage(),
  height = 700,
  assistant: ColumnAssistant = CLAUDE_COLUMN,
) {
  const nothing = () => undefined;
  column.className = "claude-column";
  column.style.height = `${height}px`;
  const view = createClaudeColumnView(
    column,
    {
      ...{ stop: nothing, newConversation: nothing, close: nothing, openNote: nothing },
      ...{
        chooseSettings: nothing,
        attach: nothing,
        detach: nothing,
        allowChanges: nothing,
        openAddress: nothing,
      },
      ...{ showTab: nothing, closeTab: nothing, markdown: async (text: string) => text },
      send: (text) => sent.push(text),
    },
    assistant,
    storage,
  );
  const entries = Array.from({ length: 60 }, (_, n) => ({
    ...{ kind: "user" as const, text: `message ${n}`, notes: [] },
  }));
  view.render({ ...NEW_CONVERSATION, entries }, "/espace");
  return storage;
}

const find = <T extends HTMLElement>(selector: string) => column.querySelector(selector) as T;
const field = () => find<HTMLTextAreaElement>(".claude-input");
const log = () => find(".claude-conversation");
const handle = () => find(".height-handle");
const heightOf = (element: Element) => element.getBoundingClientRect().height;
const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
const lines = (count: number) => Array.from({ length: count }, (_, n) => `ligne ${n}`).join("\n");
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
/** Ce qui reste de la conversation sous sa partie visible. */
const below = () => log().scrollHeight - log().clientHeight - log().scrollTop;

function type(text: string) {
  field().value = text;
  field().dispatchEvent(new InputEvent("input", { bubbles: true }));
}
function drag(dy: number) {
  const box = handle().getBoundingClientRect();
  const y = box.top + box.height / 2;
  handle().dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientY: y }),
  );
  document.dispatchEvent(new PointerEvent("pointermove", { clientY: y + dy }));
  document.dispatchEvent(new PointerEvent("pointerup", { clientY: y + dy }));
}
const press = (key: string) =>
  handle().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(() => {
  sent.length = 0;
  document.body.replaceChildren(column);
});

describe("hauteur de la zone du message", () => {
  it("vide, elle a son minimum ; elle grandit avec son texte, puis défile à son maximum", () => {
    mount();
    expect(heightOf(field())).toBe(4 * rem());
    type(lines(8));
    const grown = heightOf(field());
    expect(grown).toBeGreaterThan(4 * rem());
    expect(field().scrollHeight).toBeLessThanOrEqual(field().clientHeight + 1);
    type(lines(60));
    expect(heightOf(field())).toBe(16 * rem());
    expect(field().scrollHeight).toBeGreaterThan(field().clientHeight);
    type("court");
    expect(heightOf(field())).toBe(4 * rem());
  });

  it("le message envoyé, elle reprend son minimum", async () => {
    mount();
    type(lines(8));
    field().focus();
    await userEvent.keyboard("{Enter}");
    expect(sent).toEqual([lines(8)]);
    expect(field().value).toBe("");
    expect(heightOf(field())).toBe(4 * rem());
  });

  it("la fin de la conversation reste visible quand elle grandit, à chaque frappe", () => {
    mount();
    expect(below()).toBeLessThanOrEqual(1);
    for (const count of [6, 8, 9]) {
      type(lines(count));
      expect(below()).toBeLessThanOrEqual(1);
    }
    drag(-100);
    expect(below()).toBeLessThanOrEqual(1);
  });

  it("la colonne rétrécie, elle reprend la hauteur de son texte", async () => {
    mount();
    type("un message assez long pour passer sur plusieurs lignes ".repeat(5));
    await frames();
    const wide = heightOf(field());
    column.style.setProperty("--claude-column-width", "256px");
    await frames();
    const narrow = heightOf(field());
    column.style.removeProperty("--claude-column-width");
    expect(narrow).toBeGreaterThan(wide);
  });

  it("la poignée est entre la conversation et la saisie, nommée", () => {
    mount();
    expect(handle().getAttribute("aria-label")).toBe("Hauteur de la zone du message");
    expect(handle().previousElementSibling).toBe(log());
    expect(handle().nextElementSibling).toBe(find(".claude-form"));
  });

  it("tirée vers le haut, la saisie s'agrandit d'autant, sans suivre son texte ensuite", () => {
    const storage = mount();
    const from = heightOf(field());
    drag(-200);
    expect(heightOf(field())).toBe(from + 200);
    expect(storage.items.get(KEY)).toBe(String(from + 200));
    type(lines(60));
    expect(heightOf(field())).toBe(from + 200);
    drag(50);
    expect(heightOf(field())).toBe(from + 150);
  });

  it("au clavier : haut agrandit, bas réduit, Début et Fin vont aux bornes", () => {
    mount();
    press("ArrowUp");
    expect(heightOf(field())).toBe(4 * rem() + 16);
    press("ArrowDown");
    expect(heightOf(field())).toBe(4 * rem());
    press("End");
    expect(heightOf(log())).toBeCloseTo(8 * rem(), 0);
    press("Home");
    expect(heightOf(field())).toBe(4 * rem());
  });

  it("la conversation garde sa place, même avec une hauteur gardée dans une plus grande fenêtre", () => {
    mount(memoryStorage({ [KEY]: "900" }), 500);
    expect(heightOf(log())).toBeCloseTo(8 * rem(), 0);
    const bottom = find(".claude-form").getBoundingClientRect().bottom;
    expect(bottom).toBeLessThanOrEqual(column.getBoundingClientRect().bottom + 0.5);
    expect(find("[data-send]").getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom);
  });

  it("la hauteur gardée est retrouvée ; un double-clic la rend à son texte", () => {
    const storage = mount(memoryStorage({ [KEY]: "300" }));
    expect(heightOf(field())).toBe(300);
    type(lines(8));
    handle().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(storage.items.size).toBe(0);
    expect(heightOf(field())).toBeLessThan(300);
    expect(field().scrollHeight).toBeLessThanOrEqual(field().clientHeight + 1);
  });

  it("Codex garde sa propre hauteur", () => {
    const storage = mount(memoryStorage(), 700, { ...CLAUDE_COLUMN, id: "codex" });
    drag(-40);
    expect([...storage.items.keys()]).toEqual(["malorean.codex-input-height"]);
  });
});
