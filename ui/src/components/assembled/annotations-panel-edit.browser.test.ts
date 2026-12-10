import { afterEach, describe, expect, it } from "vitest";
import "../../theme.css";
import "../../style.css";
import {
  A,
  B,
  NBSP,
  area,
  cards,
  deleteOf,
  flush,
  harness,
  press,
  textOf,
  type,
  type Refusal,
} from "../../../test-support/annotations-panel";

afterEach(() => document.body.replaceChildren());

describe("modifier le texte d'une annotation", () => {
  it("Entrée sur une carte la met en modification : va au passage, zone de texte au bout du texte, aide dite", () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    const card = cards()[0] as HTMLElement;
    card.focus();
    press(card, "Enter");
    const field = area() as HTMLTextAreaElement;
    expect(log).toEqual([`focused ${A.id}`, `reveal ${A.id}`]);
    expect(field.value).toBe(A.text);
    expect(document.activeElement).toBe(field);
    expect(field.selectionStart).toBe(A.text.length);
    expect(field.getAttribute("aria-label")).toBe(
      `Texte de l'annotation sur «${NBSP}le devis de mars${NBSP}»`,
    );
    expect(field.placeholder).toBe("Écrire l'annotation…");
    const help = document.getElementById(field.getAttribute("aria-describedby") ?? "");
    expect(help?.textContent).toBe("⌘↩ enregistre");
    expect(card.classList.contains("annotation-card-editing")).toBe(true);
    expect(card.querySelector<HTMLElement>(".annotation-text")?.hidden).toBe(true);
    expect(cards()[1]?.querySelector(".annotation-input")).toBeNull();
  });

  it("un clic sur le texte va au passage et met en modification ; sur la citation ou le bord, va seulement au passage", () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    (cards()[0] as HTMLElement).querySelector<HTMLElement>(".annotation-quote")?.click();
    (cards()[0] as HTMLElement).click();
    expect(log).toEqual([`reveal ${A.id}`, `reveal ${A.id}`]);
    expect(area()).toBeNull();
    (cards()[1] as HTMLElement).querySelector<HTMLElement>(".annotation-text")?.click();
    expect(log.slice(2).filter((entry) => entry.startsWith("reveal"))).toEqual([`reveal ${B.id}`]);
    expect(area()).not.toBeNull();
    expect(document.activeElement).toBe(area());
  });

  it("un clic dans la zone de texte ne va pas au passage", () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    area()?.click();
    expect(log).toEqual([`focused ${A.id}`]);
  });

  it("Entrée enregistre le texte changé, puis la carte revient au repos et le focus à la carte", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    const card = cards()[0] as HTMLElement;
    card.querySelector<HTMLElement>(".annotation-text")?.click();
    type("Vérifier le prix");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    expect(log).toContain(`change ${A.id} Vérifier le prix`);
    await flush();
    expect(area()).toBeNull();
    expect(card.classList.contains("annotation-card-editing")).toBe(false);
    expect(card.querySelector<HTMLElement>(".annotation-text")?.hidden).toBe(false);
    expect(document.activeElement).toBe(card);
  });

  it("Cmd+Entrée enregistre ; Entrée et Maj+Entrée vont à la ligne sans rien enregistrer", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("Un");
    expect(press(area() as HTMLElement, "Enter")).toBe(true);
    expect(press(area() as HTMLElement, "Enter", { shiftKey: true })).toBe(true);
    expect(press(area() as HTMLElement, "Enter", { metaKey: true })).toBe(false);
    await flush();
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([`change ${A.id} Un`]);
  });

  it("n'enregistre pas pendant une composition de texte (méthode de saisie)", () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("にほん");
    press(area() as HTMLElement, "Enter", { metaKey: true, isComposing: true });
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([]);
    expect(area()).not.toBeNull();
  });

  it("le même texte ne demande rien et ferme la zone ; un texte vide rend l'ancien texte", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type(`  ${A.text} `);
    press(area() as HTMLElement, "Enter", { metaKey: true });
    await flush();
    expect(area()).toBeNull();
    panel.edit(A.id);
    type("   ");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    await flush();
    expect(area()).toBeNull();
    expect(textOf(cards()[0] as HTMLElement)).toBe(A.text);
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([]);
  });

  it("Échap sur un texte changé demande la confirmation, puis rend le focus à la carte quand la modification en vient", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    const card = cards()[0] as HTMLElement;
    press(card, "Enter");
    type("Abandonné");
    press(area() as HTMLElement, "Escape");
    expect(log).toContain("confirm");
    await flush();
    expect(area()).toBeNull();
    expect(textOf(card)).toBe(A.text);
    expect(document.activeElement).toBe(card);
    expect(log.filter((entry) => entry.startsWith("change") || entry === "focusText")).toEqual([]);
  });

  it("Échap rend le focus au texte quand la modification a été ouverte de l'extérieur (Cmd+Maj+M)", () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    press(area() as HTMLElement, "Escape");
    expect(log).toContain("focusText");
    expect(log).not.toContain(`reveal ${A.id}`);
  });

  it("Entrée rend le focus au texte quand la modification a été ouverte de l'extérieur", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("Nouveau");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    await flush();
    expect(log.at(-1)).toBe("focusText");
  });

  it("un clic ailleurs enregistre un texte changé, sans reprendre le focus", async () => {
    const { panel, log } = harness();
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    elsewhere.focus();
    expect(log).toContain(`change ${A.id} Autre`);
    await flush();
    expect(area()).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    expect(log).not.toContain("focusText");
  });

  it("un clic ailleurs avec un texte vide ou inchangé ferme la zone sans rien demander", async () => {
    const { panel, log } = harness();
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.show([A]);
    panel.edit(A.id);
    type("");
    elsewhere.focus();
    await flush();
    expect(area()).toBeNull();
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([]);
  });

  it("passer de la zone de texte au bouton de la même carte n'enregistre rien", () => {
    const { panel, log } = harness();
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    deleteOf(cards()[0] as HTMLElement).focus();
    expect(area()).not.toBeNull();
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([]);
  });

  it("une seule carte est en modification : en ouvrir une autre enregistre la première", async () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    panel.edit(A.id);
    type("Un autre texte");
    panel.edit(B.id);
    expect(log).toContain(`change ${A.id} Un autre texte`);
    await flush();
    expect(cards().filter((card) => card.querySelector(".annotation-input"))).toHaveLength(1);
    expect(area()?.closest(".annotation-card")).toBe(cards()[1]);
  });

  it("ouvrir une carte déjà en modification redonne seulement le focus à sa zone, avec son texte", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.edit(A.id);
    const field = area();
    type("Garde");
    deleteOf(cards()[0] as HTMLElement).focus();
    panel.edit(A.id);
    expect(area()).toBe(field);
    expect(field?.value).toBe("Garde");
    expect(document.activeElement).toBe(field);
  });

  it("une annotation inconnue ou une lecture pas encore faite n'ouvre rien", () => {
    const { panel } = harness();
    panel.edit(A.id);
    panel.show([A]);
    panel.edit("a-9999");
    expect(area()).toBeNull();
  });

  it("un refus de Rust garde la carte en modification, avec le texte tapé et la raison dite", async () => {
    const { panel } = harness(() => Promise.resolve("commentOpening"));
    panel.show([A]);
    panel.edit(A.id);
    type("Voir <!-- ceci");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    await flush();
    const field = area() as HTMLTextAreaElement;
    expect(field.value).toBe("Voir <!-- ceci");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(cards()[0]?.classList.contains("annotation-card-refused")).toBe(true);
    expect(document.getElementById(field.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Le texte de l'annotation ne peut pas contenir « <!-- »",
    );
    expect(document.activeElement).toBe(field);
    type("Voir ceci");
    expect(field.hasAttribute("aria-invalid")).toBe(false);
    expect(cards()[0]?.classList.contains("annotation-card-refused")).toBe(false);
    expect(document.getElementById(field.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "⌘↩ enregistre",
    );
  });

  it("la réponse d'un enregistrement qui arrive après un changement de note est ignorée", async () => {
    let answer: (refusal: Refusal) => void = () => undefined;
    const { panel, log } = harness(() => new Promise((resolve) => (answer = resolve)));
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    panel.show(null);
    panel.show([A]);
    answer("commentOpening");
    await flush();
    expect(area()).toBeNull();
    expect(cards()[0]?.classList.contains("annotation-card-refused")).toBe(false);
    expect(log).not.toContain("focusText");
  });

  it("un refus qui arrive après un clic ailleurs garde la carte en modification, avec la raison", async () => {
    let answer: (refusal: Refusal) => void = () => undefined;
    const { panel } = harness(() => new Promise((resolve) => (answer = resolve)));
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.show([A]);
    panel.edit(A.id);
    type("Voir <!-- ceci");
    elsewhere.focus();
    answer("commentOpening");
    await flush();
    expect(area()?.value).toBe("Voir <!-- ceci");
    expect(area()?.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(elsewhere);
  });

  it("une réponse qui arrive après un clic ailleurs ne reprend pas le focus", async () => {
    let answer: (refusal: Refusal) => void = () => undefined;
    const { panel, log } = harness(() => new Promise((resolve) => (answer = resolve)));
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.show([A]);
    panel.edit(A.id);
    type("Un");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    elsewhere.focus();
    answer(null);
    await flush();
    expect(area()).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    expect(log).not.toContain("focusText");
  });

  it("une zone en attente de réponse est en lecture seule, et un second Entrée ne redemande rien", () => {
    const { panel, log } = harness(() => new Promise(() => undefined));
    panel.show([A]);
    panel.edit(A.id);
    type("Un");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    press(area() as HTMLElement, "Enter", { metaKey: true });
    expect(area()?.readOnly).toBe(true);
    expect(log.filter((entry) => entry.startsWith("change"))).toHaveLength(1);
  });

  it("la zone de texte suit son contenu en hauteur", () => {
    const { panel } = harness();
    panel.show([A]);
    panel.edit(A.id);
    const field = area() as HTMLTextAreaElement;
    const one = field.getBoundingClientRect().height;
    type("un mot ".repeat(200));
    expect(field.getBoundingClientRect().height).toBeGreaterThan(one * 3);
    type("court");
    expect(field.getBoundingClientRect().height).toBe(one);
  });
});
