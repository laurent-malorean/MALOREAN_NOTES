// Couche modale (fiche 0164) : posée dans la page, focus demandé, Échap ferme, ⌘ Entrée lance l'action (jamais pendant
// la composition d'un caractère), le focus revient à l'élément d'origine ; `closing` voit encore la fenêtre.
import { afterEach, describe, expect, it } from "vitest";
import { h } from "./element";
import { openModalLayer } from "./modal-layer";

afterEach(() => document.body.replaceChildren());

function key(target: HTMLElement, init: KeyboardEventInit) {
  target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
}

function mount(options: { submit?: () => void } = {}) {
  const origin = h("input", "origin");
  document.body.append(origin);
  origin.focus();
  const log: string[] = [];
  const field = h("input", "field");
  const root = h("div", "layer", field);
  const layer = openModalLayer(root, {
    focus: field,
    ...options,
    closing: () => log.push(`closing ${String(root.isConnected)}`),
    closed: () => log.push(`closed ${String(root.isConnected)}`),
  });
  return { origin, field, root, layer, log };
}

describe("couche modale", () => {
  it("se pose dans la page, le focus sur l'élément demandé", () => {
    const m = mount();
    expect(m.root.isConnected).toBe(true);
    expect(document.activeElement).toBe(m.field);
    expect(m.layer.isOpen()).toBe(true);
  });

  it("Échap ferme : `closing` voit encore la fenêtre, puis le focus revient à l'origine ; une seconde fermeture ne fait rien", () => {
    const m = mount();
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    let reachedPage = false;
    document.body.addEventListener("keydown", () => (reachedPage = true), { once: true });
    m.field.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(reachedPage).toBe(false);
    expect(m.root.isConnected).toBe(false);
    expect(document.activeElement).toBe(m.origin);
    expect(m.log).toEqual(["closing true", "closed false"]);
    m.layer.close();
    expect(m.log).toHaveLength(2);
    expect(m.layer.isOpen()).toBe(false);
  });

  it("⌘ Entrée lance l'action, Entrée seule non ; sans action, ⌘ Entrée passe", () => {
    const runs: string[] = [];
    const m = mount({ submit: () => runs.push("action") });
    key(m.field, { key: "Enter" });
    key(m.field, { key: "Enter", metaKey: true });
    expect(runs).toEqual(["action"]);
    expect(m.layer.isOpen()).toBe(true);
    document.body.replaceChildren();
    const plain = mount();
    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    plain.field.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("pendant la composition d'un caractère, ni Échap ni ⌘ Entrée n'agissent", () => {
    const runs: string[] = [];
    const m = mount({ submit: () => runs.push("action") });
    key(m.field, { key: "Escape", isComposing: true });
    key(m.field, { key: "Enter", metaKey: true, isComposing: true });
    expect(runs).toEqual([]);
    expect(m.layer.isOpen()).toBe(true);
  });

  it("sans élément d'origine encore dans la page, la fermeture ne le cherche pas", () => {
    const m = mount();
    m.origin.remove();
    m.layer.close();
    expect(document.activeElement).toBe(document.body);
  });
});
