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

  it("reçoit ses enfants dans l'ordre : textes et nœuds", () => {
    const strong = h("strong", "name", "Dupont");
    const element = h("p", "line", "Avant ", strong, " après");
    expect(element.childNodes).toHaveLength(3);
    expect(element.children[0]).toBe(strong);
    expect(element.textContent).toBe("Avant Dupont après");
  });

  it("un texte vide n'ajoute aucun nœud", () => {
    expect(h("span", "x", "").childNodes).toHaveLength(0);
    expect(h("span", "x", "", "a").childNodes).toHaveLength(1);
  });

  it("sans classe, il n'a pas d'attribut `class`", () => {
    expect(h("td", "").hasAttribute("class")).toBe(false);
  });

  it("refuse la balise `button` à la compilation : un bouton passe par le composant bouton", () => {
    // @ts-expect-error -- `h("button", …)` ne se compile pas.
    expect(h("button", "x").tagName).toBe("BUTTON");
  });
});
