// La fenêtre d'un texte de l'Inbox (spécification `doc/specs/inbox.md` § 8.1) : la fenêtre d'action, titrée « Texte »
// avec le moment d'ajout, le texte mis en forme et modifiable, chaque frappe remise ; « Supprimer » en pied.
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { expectNamedButtons, origin, outOfTabOrder } from "../../test-support/contract";
import { openInboxTextWindow } from "./inbox-text-window";
import "../theme.css";
import "../style.css";

function open() {
  const log: string[] = [];
  const from = origin();
  const window = openInboxTextWindow({
    text: "# Idée\n\nPouvoir **trier**.",
    added: "aujourd'hui, 08:15",
    resolveImage: (src) => `asset://${src}`,
    change: (text) => log.push(`changer ${text}`),
    remove: () => log.push("supprimer"),
    cut: () => log.push("couper"),
    closed: () => log.push("fermée"),
  });
  return { log, from, window, panel: window.panel };
}

afterEach(() => document.body.replaceChildren());

describe("la fenêtre d'un texte de l'Inbox", () => {
  it("titrée « Texte » avec le moment d'ajout, le texte mis en forme, le curseur dedans", () => {
    const w = open();
    expect(w.panel.querySelector(".action-window-title")?.textContent).toBe("Texte");
    expect(w.panel.querySelector(".action-window-detail")?.textContent).toBe("aujourd'hui, 08:15");
    const content = w.panel.querySelector(".cm-content") as HTMLElement;
    expect(content.textContent).toContain("Pouvoir");
    expect(w.panel.querySelector(".cm-content")?.contains(document.activeElement)).toBe(true);
    expectNamedButtons([...w.panel.querySelectorAll("button")]);
    expect(outOfTabOrder(w.panel)).toEqual([]);
  });

  it("chaque frappe est remise ; la fenêtre ne s'enregistre pas elle-même à l'ouverture", () => {
    const w = open();
    expect(w.log).toEqual([]);
    const view = EditorView.findFromDOM(w.panel.querySelector(".cm-editor") as HTMLElement);
    view?.dispatch({ changes: { from: 0, insert: "Vite " } });
    expect(w.log).toEqual(["changer Vite # Idée\n\nPouvoir **trier**."]);
  });

  it("« Supprimer » ferme la fenêtre puis supprime ; Échap ferme et rend le focus", () => {
    const w = open();
    [...w.panel.querySelectorAll("button")].find((b) => b.textContent === "Supprimer")?.click();
    expect(w.log).toEqual(["fermée", "supprimer"]);
    expect(w.window.isOpen()).toBe(false);
    const v = open();
    v.panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(v.window.isOpen()).toBe(false);
    expect(document.activeElement).toBe(v.from);
    expect(v.log).toEqual(["fermée"]);
  });

  it("sans traducteur d'images, la fenêtre s'ouvre aussi", () => {
    origin();
    const window = openInboxTextWindow({
      ...{ text: "Texte", added: "hier, 10:00" },
      ...{ change: () => undefined, remove: () => undefined, closed: () => undefined },
      cut: () => undefined,
    });
    expect(window.panel.querySelector(".cm-content")?.textContent).toContain("Texte");
  });
});
