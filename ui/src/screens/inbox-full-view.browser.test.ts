// La vue en grand (spécification `doc/specs/inbox.md` § 8.1, maquette validée le 10/12/2026) : nom et moment d'ajout,
// « Supprimer », la croix ; Échap, la croix ou le fond noir ferment et rendent le focus à l'origine.
import { afterEach, describe, expect, it } from "vitest";
import { expectNamedButtons, origin, outOfTabOrder } from "../../test-support/contract";
import { openFullView } from "./inbox-full-view";
import "../theme.css";
import "../style.css";

function open() {
  const log: string[] = [];
  const from = origin();
  const image = document.createElement("img");
  const view = openFullView({
    ...{ name: "capture.png", added: "mardi 8 déc., 18:30", content: image },
    remove: () => log.push(`supprimer ${String(view.isOpen())}`),
    cut: () => log.push(`couper ${String(view.isOpen())}`),
    closed: () => log.push("fermée"),
  });
  const root = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
  const button = (name: string) =>
    [...root.querySelectorAll("button")].find(
      (b) => (b.getAttribute("aria-label") ?? b.textContent) === name,
    ) as HTMLButtonElement;
  return { log, from, view, root, image, button };
}

afterEach(() => document.body.replaceChildren());

describe("la vue en grand", () => {
  it("se nomme d'après le fichier, montre son moment d'ajout, met le focus sur la croix", () => {
    const v = open();
    expect(v.root.getAttribute("role")).toBe("dialog");
    expect(v.root.getAttribute("aria-modal")).toBe("true");
    expect(v.root.getAttribute("aria-label")).toBe("capture.png, en grand");
    expect(v.root.querySelector(".inbox-full-view-name")?.textContent).toBe("capture.png");
    expect(v.root.querySelector(".inbox-full-view-added")?.textContent).toBe("mardi 8 déc., 18:30");
    expect(v.root.contains(v.image)).toBe(true);
    expect(document.activeElement).toBe(v.button("Fermer"));
    expect(v.button("Fermer").title).toBe("Fermer");
    expectNamedButtons([...v.root.querySelectorAll("button")]);
    expect(outOfTabOrder(v.root)).toEqual([]);
    expect(getComputedStyle(v.root).zIndex).toBe("500");
  });

  it("Échap ferme et rend le focus à l'origine ; une seconde fermeture ne fait rien", () => {
    const v = open();
    v.root.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(v.view.isOpen()).toBe(true);
    v.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(v.view.isOpen()).toBe(false);
    expect(v.root.isConnected).toBe(false);
    expect(document.activeElement).toBe(v.from);
    v.view.close();
    expect(v.log).toEqual(["fermée"]);
  });

  it("la croix ou le fond noir ferment ; un clic sur l'image non", () => {
    const v = open();
    v.image.click();
    expect(v.view.isOpen()).toBe(true);
    v.root.querySelector<HTMLElement>(".inbox-full-view-body")?.click();
    expect(v.view.isOpen()).toBe(false);
    const w = open();
    w.button("Fermer").click();
    expect(w.view.isOpen()).toBe(false);
  });

  it("« Supprimer » ferme la vue, puis supprime", () => {
    const v = open();
    v.button("Supprimer").click();
    expect(v.log).toEqual(["fermée", "supprimer false"]);
  });

  it("sans élément d'origine qui garde le focus, la fermeture ne le cherche pas", () => {
    const v = open();
    v.from.remove();
    v.view.close();
    expect(document.activeElement).toBe(document.body);
  });
});
