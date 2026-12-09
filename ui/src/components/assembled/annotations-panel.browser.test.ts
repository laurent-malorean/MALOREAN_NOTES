import { afterEach, describe, expect, it } from "vitest";
import "../../theme.css";
import "../../style.css";
import {
  A,
  B,
  C,
  NBSP,
  area,
  cards,
  deleteOf,
  harness,
  key,
  quoteOf,
  textOf,
  type,
} from "../../../test-support/annotations-panel";

afterEach(() => document.body.replaceChildren());

describe("états du panneau", () => {
  it("avant la première lecture : son titre seul, occupé, sans carte ni invite", () => {
    const { panel } = harness();
    expect(panel.element.tagName).toBe("ASIDE");
    expect(panel.element.querySelector(".annotations-title")?.textContent).toBe("Annotations");
    expect(panel.element.getAttribute("aria-busy")).toBe("true");
    expect(cards()).toHaveLength(0);
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
    expect(panel.element.querySelector<HTMLElement>(".annotations-list")?.hidden).toBe(true);
  });

  it("une note sans annotation, une fois lue : l'invite, plus occupé, aucune carte", () => {
    const { panel } = harness();
    panel.show([]);
    expect(panel.element.getAttribute("aria-busy")).toBe("false");
    const empty = panel.element.querySelector<HTMLElement>(".annotations-empty");
    expect(empty?.hidden).toBe(false);
    expect(empty?.textContent).toBe("Aucune annotation. Sélectionnez un passage, puis Annoter.");
    expect(cards()).toHaveLength(0);
  });

  it("une carte par annotation, dans l'ordre reçu : citation, texte, bouton de suppression", () => {
    const { panel } = harness();
    panel.show([A, B, C]);
    expect(cards().map(key)).toEqual(["a-1111", "a-2222", "a-3333"]);
    expect(cards().map(quoteOf)).toEqual([
      `«${NBSP}le devis de mars${NBSP}»`,
      `«${NBSP}Premier point${NBSP}»`,
      `«${NBSP}le budget${NBSP}»`,
    ]);
    expect(cards().map(textOf)).toEqual([A.text, B.text, ""]);
    expect(cards().map((card) => deleteOf(card).getAttribute("aria-label"))).toEqual([
      "Supprimer l'annotation",
      "Supprimer l'annotation",
      "Supprimer l'annotation",
    ]);
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
    expect(panel.element.querySelector<HTMLElement>(".annotations-list")?.hidden).toBe(false);
    expect(panel.element.getAttribute("aria-busy")).toBe("false");
  });

  it("coupe la citation à 100 caractères perçus, suivis de « … »", () => {
    const { panel } = harness();
    panel.show([{ ...A, passage: "a".repeat(101) }]);
    expect(quoteOf(cards()[0] as HTMLElement)).toBe(`«${NBSP}${"a".repeat(100)}…${NBSP}»`);
  });

  it("nomme chaque carte par son passage et la décrit par son texte et par « Entrée pour modifier »", () => {
    const { panel } = harness();
    panel.show([A]);
    const card = cards()[0] as HTMLElement;
    expect(card.getAttribute("role")).toBe("group");
    expect(card.tabIndex).toBe(0);
    expect(card.getAttribute("aria-label")).toBe(`Annotation sur «${NBSP}le devis de mars${NBSP}»`);
    const described = (card.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual([A.text, "Entrée pour modifier"]);
    expect(card.parentElement?.tagName).toBe("LI");
  });

  it("deux panneaux n'ont jamais les mêmes identifiants", () => {
    const first = harness();
    const second = harness();
    first.panel.show([A]);
    second.panel.show([A]);
    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("revient à « pas encore lu » : plus de carte, plus d'invite", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.show(null);
    expect(cards()).toHaveLength(0);
    expect(panel.element.getAttribute("aria-busy")).toBe("true");
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
    panel.show([]);
    panel.show(null);
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
  });

  it("dit le changement de la liste dans une région d'état cachée, et rien sans changement", () => {
    const { panel } = harness();
    const status = panel.element.querySelector<HTMLElement>("[role=status]") as HTMLElement;
    expect(status.classList.contains("screen-reader-only")).toBe(true);
    panel.show([A], [{ id: A.id, kind: "added" }]);
    expect(status.textContent).toBe("Annotation ajoutée");
    panel.show([A], []);
    expect(status.textContent).toBe("Annotation ajoutée");
    const before = status.firstElementChild;
    panel.show([], [{ id: A.id, kind: "removedWithPassage" }]);
    expect(status.textContent).toBe("Annotation retirée avec son passage");
    panel.show([A], [{ id: A.id, kind: "added" }]);
    panel.show([], [{ id: A.id, kind: "removedWithPassage" }]);
    expect(status.firstElementChild).not.toBe(before);
  });

  it("annonce une même phrase deux fois de suite par un nouvel élément", () => {
    const { panel } = harness();
    const status = panel.element.querySelector<HTMLElement>("[role=status]") as HTMLElement;
    panel.show([A], [{ id: A.id, kind: "saved" }]);
    const first = status.firstElementChild;
    panel.show([{ ...A, text: "Autre" }], [{ id: A.id, kind: "saved" }]);
    expect(status.textContent).toBe("Annotation enregistrée");
    expect(status.firstElementChild).not.toBe(first);
  });
});

describe("relecture", () => {
  it("garde les éléments des cartes inchangées, met à jour un texte, insère et retire", () => {
    const { panel } = harness();
    panel.show([A, B]);
    const [first, second] = cards();
    panel.show([{ ...A, text: "Autre texte", passage: "le devis" }, C]);
    expect(cards().map(key)).toEqual(["a-1111", "a-3333"]);
    expect(cards()[0]).toBe(first);
    expect(textOf(first as HTMLElement)).toBe("Autre texte");
    expect(quoteOf(first as HTMLElement)).toBe(`«${NBSP}le devis${NBSP}»`);
    expect(first?.getAttribute("aria-label")).toBe(`Annotation sur «${NBSP}le devis${NBSP}»`);
    expect(second?.isConnected).toBe(false);
  });

  it("insère une carte à sa place sans toucher aux autres, et suit un nouvel ordre", () => {
    const { panel } = harness();
    panel.show([A, C]);
    const [first, third] = cards();
    panel.show([A, B, C]);
    expect(cards().map(key)).toEqual(["a-1111", "a-2222", "a-3333"]);
    expect(cards()[0]).toBe(first);
    expect(cards()[2]).toBe(third);
    panel.show([C, A, B]);
    expect(cards().map(key)).toEqual(["a-3333", "a-1111", "a-2222"]);
    expect(cards()[0]).toBe(third);
  });

  it("garde le focus d'une carte quand une autre est insérée devant elle", () => {
    const { panel } = harness();
    panel.show([B]);
    (cards()[0] as HTMLElement).focus();
    panel.show([A, B]);
    expect(document.activeElement).toBe(cards()[1]);
    expect(key(document.activeElement as HTMLElement)).toBe("a-2222");
  });

  it("ne recrée pas une carte en modification : même zone de texte, texte tapé, curseur, focus et défilement", () => {
    const { panel } = harness();
    panel.element.style.height = "120px";
    panel.show([A, B, C, { ...A, id: "a-4444", from: 200 }, { ...B, id: "a-5555", from: 300 }]);
    panel.edit(B.id);
    const field = area() as HTMLTextAreaElement;
    type("Texte en cours");
    field.setSelectionRange(3, 3);
    panel.element.scrollTop = 40;
    panel.show([{ ...B, text: "Venu d'ailleurs" }, C, A, { ...A, id: "a-4444", from: 200 }]);
    expect(area()).toBe(field);
    expect(field.value).toBe("Texte en cours");
    expect(field.selectionStart).toBe(3);
    expect(document.activeElement).toBe(field);
    expect(panel.element.scrollTop).toBe(40);
  });

  it("une carte en modification dont l'annotation disparaît se ferme sans rien appliquer", () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    panel.edit(B.id);
    type("Perdu");
    panel.show([A]);
    expect(area()).toBeNull();
    expect(cards().map(key)).toEqual(["a-1111"]);
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([]);
  });

  it("revenir à « pas encore lu » ferme la carte en modification", () => {
    const { panel } = harness();
    panel.show([A]);
    panel.edit(A.id);
    panel.show(null);
    expect(area()).toBeNull();
  });
});
