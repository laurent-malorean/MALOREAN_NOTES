import { describe, expect, it } from "vitest";
import { h } from "./element";

describe("élément", () => {
  it("a sa balise, sa classe et son texte", () => {
    const element = h("span", "crm-name", "Dupont");
    expect(element.tagName).toBe("SPAN");
    expect(element.className).toBe("crm-name");
    expect(element.textContent).toBe("Dupont");
  });

  it("sans texte, il reste vide", () => {
    expect(h("div", "crm-card").textContent).toBe("");
  });

  it("refuse la balise `button` à la compilation : un bouton passe par le composant bouton", () => {
    // @ts-expect-error -- `h("button", …)` ne se compile pas.
    expect(h("button", "x").tagName).toBe("BUTTON");
  });
});
