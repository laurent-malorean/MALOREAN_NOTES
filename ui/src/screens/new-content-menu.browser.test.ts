import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeContextMenu } from "../components/assembled/context-menu";
import { createLayout } from "./layout";
import { connectNewContentMenu } from "./new-content-menu";

const menu = () => document.querySelector<HTMLElement>(".context-menu");
const names = () =>
  [...document.querySelectorAll(".context-menu button")].map((b) => b.textContent);

// Sans la feuille de style de l'application, un menu occuperait toute la largeur de la page.
const style = document.createElement("style");
style.textContent = ".context-menu { position: fixed; display: flex; flex-direction: column; }";
document.head.append(style);

function setup() {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const layout = createLayout(root);
  // Caché, un bouton ne prend pas le focus.
  layout.mainArea.hidden = false;
  const log: string[] = [];
  connectNewContentMenu(layout.newContentButton, {
    entries: () => [
      { label: "Note", run: () => log.push("choix Note") },
      { label: "Canvas", run: () => log.push("choix Canvas") },
    ],
  });
  return { layout, log, button: layout.newContentButton };
}

const pointer = (target: Element, type: string, button = 0) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, button }));
const mouseClick = (target: HTMLElement) => {
  pointer(target, "pointerdown");
  target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  pointer(target, "pointerup");
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
};
const press = (key: string, target: EventTarget = document) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  closeContextMenu();
  document.body.replaceChildren();
});

describe("menu de création : le bouton « + Nouveau »", () => {
  it("est un seul bouton nommé « Nouveau contenu », qui écrit « Nouveau », avec une bulle d'aide et un chevron dessiné", () => {
    const { layout, button } = setup();
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("aria-label")).toBe("Nouveau contenu");
    expect(button.textContent?.trim()).toBe("＋ Nouveau");
    expect(button.title).toContain("Nouveau contenu");
    expect(button.getAttribute("aria-haspopup")).toBe("menu");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.querySelector("svg")).not.toBeNull();
    expect(
      layout.notesList.closest(".notes-panel")?.querySelectorAll("header button"),
    ).toHaveLength(1);
  });

  it("un clic ouvre le menu sous le bouton, sans créer de note ni prendre le focus", () => {
    const { button, log } = setup();
    mouseClick(button);
    expect(names()).toEqual(["Note", "Canvas"]);
    const box = button.getBoundingClientRect();
    expect(menu()?.style.left).toBe(`${box.left}px`);
    expect(menu()?.style.top).toBe(`${box.bottom}px`);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).not.toBeInstanceOf(HTMLButtonElement);
    expect(log).toEqual([]);
  });

  it("un second clic ferme le menu au lieu de le rouvrir", () => {
    const { button } = setup();
    mouseClick(button);
    mouseClick(button);
    expect(menu()).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    mouseClick(button);
    expect(menu()).not.toBeNull();
  });

  it("un clic qui n'a pas commencé sur le bouton ne le ferme pas (appui parti ailleurs)", () => {
    const { button } = setup();
    mouseClick(button);
    pointer(button, "pointerdown");
    pointer(button, "pointerleave");
    closeContextMenu();
    button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(menu()).not.toBeNull();
  });

  it("au clavier (Entrée, Espace), l'ouvre avec le focus sur le premier choix ; Échap le ferme et rend le focus au bouton", () => {
    const { button } = setup();
    button.focus();
    button.click();
    expect(document.activeElement?.textContent).toBe("Note");
    press("ArrowDown");
    expect(document.activeElement?.textContent).toBe("Canvas");
    press("Escape");
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("ouvert à la souris, Échap ne lui donne pas le focus", () => {
    const { button } = setup();
    mouseClick(button);
    press("Escape");
    expect(document.activeElement).not.toBe(button);
  });

  it("↓ sur le bouton ouvre le menu sur le premier choix, une fois seulement", () => {
    const { button } = setup();
    const down = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    button.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent).toBe("Note");
    // Le menu ouvert gère seul la flèche suivante : il n'est pas rouvert sous le focus.
    button.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(document.activeElement?.textContent).toBe("Canvas");
  });

  it("une autre touche sur le bouton n'ouvre rien", () => {
    const { button } = setup();
    press("a", button);
    press("ArrowUp", button);
    expect(menu()).toBeNull();
  });

  it("le choix fait ce qu'il dit, ferme le menu, et rien n'est créé de plus", () => {
    const { button, log } = setup();
    mouseClick(button);
    document.querySelectorAll<HTMLButtonElement>(".context-menu button")[1]?.click();
    expect(log).toEqual(["choix Canvas"]);
    expect(menu()).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });
});
