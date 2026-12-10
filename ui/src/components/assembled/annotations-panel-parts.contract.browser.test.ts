// Contrat des morceaux du panneau des annotations : le cadre d'une carte (nommée, atteinte par Tab, citation et bouton
// « Supprimer l'annotation ») et la remise en ordre d'une liste qui ne déplace que ce qui n'est pas à sa place.
import { describe, expect, it } from "vitest";
import { NBSP } from "../../../test-support/annotations-panel";
import { frame, syncChildren } from "./annotations-panel-parts";

const item = (name: string) => {
  const element = document.createElement("li");
  element.textContent = name;
  return element;
};

describe("contrat des morceaux du panneau des annotations", () => {
  it("le cadre d'une carte : un groupe nommé par son passage, atteint par Tab, sa citation et son bouton", () => {
    const { li, card, cite, remove } = frame("le devis");
    expect(li.className).toBe("annotation-item");
    expect(li.firstElementChild).toBe(card);
    expect(card.getAttribute("role")).toBe("group");
    expect(card.tabIndex).toBe(0);
    expect(card.getAttribute("aria-label")).toBe(`Annotation sur «${NBSP}le devis${NBSP}»`);
    expect(cite.textContent).toBe(`«${NBSP}le devis${NBSP}»`);
    expect(cite.dir).toBe("auto");
    expect(remove.getAttribute("aria-label")).toBe("Supprimer l'annotation");
    expect(remove.className).toContain("annotation-delete");
    expect([...(card.querySelector(".annotation-head") as HTMLElement).children]).toEqual([
      cite,
      remove,
    ]);
  });

  it("remet la liste dans l'ordre voulu sans déplacer ce qui est déjà à sa place, et retire le reste", () => {
    const parent = document.createElement("ol");
    const [a, b, c, d] = [item("a"), item("b"), item("c"), item("d")];
    parent.append(a, b, c);
    document.body.replaceChildren(parent);
    a.tabIndex = 0;
    a.focus();
    syncChildren(parent, [a, d, b]);
    expect([...parent.children].map((child) => child.textContent)).toEqual(["a", "d", "b"]);
    expect(c.isConnected).toBe(false);
    expect(document.activeElement).toBe(a);
  });
});
