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
  flush,
  harness,
  key,
  press,
  quoteOf,
  type,
  type Refusal,
} from "../../../test-support/annotations-panel";

afterEach(() => document.body.replaceChildren());

describe("supprimer une annotation", () => {
  it("un clic sur le bouton supprime sans aller au passage ni mettre en modification", () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    deleteOf(cards()[0] as HTMLElement).click();
    expect(log).toEqual([`remove ${A.id}`]);
    expect(area()).toBeNull();
  });

  it("au clavier, le focus passe à la carte suivante une fois la carte partie, sinon à la précédente, sinon au texte", () => {
    const { panel, log } = harness();
    panel.show([A, B, C]);
    const button = deleteOf(cards()[1] as HTMLElement);
    button.focus();
    press(button, "Enter");
    button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    panel.show([A, C]);
    expect(key(document.activeElement as HTMLElement)).toBe("a-3333");
    const last = deleteOf(cards()[1] as HTMLElement);
    last.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    panel.show([A]);
    expect(key(document.activeElement as HTMLElement)).toBe("a-1111");
    deleteOf(cards()[0] as HTMLElement).dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 0 }),
    );
    panel.show([]);
    expect(log.at(-1)).toBe("focusText");
  });

  it("à la souris, le focus ne bouge pas quand la carte part", () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    deleteOf(cards()[0] as HTMLElement).dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 1 }),
    );
    panel.show([B]);
    expect(log.filter((entry) => entry === "focusText")).toEqual([]);
    expect(document.activeElement).not.toBe(cards()[0]);
  });

  it("une lecture qui garde encore la carte ne déplace pas le focus", () => {
    const { panel } = harness();
    panel.show([A, B]);
    const button = deleteOf(cards()[0] as HTMLElement);
    button.focus();
    button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    panel.show([A, B]);
    expect(document.activeElement).toBe(button);
    panel.show([B]);
    expect(key(document.activeElement as HTMLElement)).toBe("a-2222");
  });
});

describe("annotation en attente", () => {
  const PENDING = { passage: "un passage neuf", from: 100 };

  it("ouvre une carte neuve à sa place dans l'ordre des passages, zone de texte vide et focus dedans", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.pend(PENDING);
    expect(cards().map(key)).toEqual(["a-1111", "a-2222", undefined]);
    const pending = document.querySelector<HTMLElement>(".annotation-card-pending") as HTMLElement;
    expect(cards()).toHaveLength(3);
    expect(cards()[2]).toBe(pending);
    expect(quoteOf(pending)).toBe(`«${NBSP}un passage neuf${NBSP}»`);
    expect(area()?.value).toBe("");
    expect(document.activeElement).toBe(area());
    expect(pending.classList.contains("annotation-card-editing")).toBe(true);
    expect(pending.querySelector(".annotation-text")).toBeNull();
  });

  it("se met entre deux cartes, devant la première, ou seule dans une note sans annotation", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.pend({ passage: "milieu", from: 50 });
    expect(cards().map((card) => card.classList.contains("annotation-card-pending"))).toEqual([
      false,
      true,
      false,
    ]);
    panel.pend({ passage: "début", from: 0 });
    expect(cards().map((card) => card.classList.contains("annotation-card-pending"))).toEqual([
      true,
      false,
      false,
    ]);
    panel.show([]);
    panel.pend(PENDING);
    expect(cards()).toHaveLength(1);
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
    expect(panel.element.querySelector<HTMLElement>(".annotations-list")?.hidden).toBe(false);
  });

  it("garde sa place quand une nouvelle lecture arrive, y compris avant la première lecture", () => {
    const { panel } = harness();
    panel.pend(PENDING);
    expect(cards()).toHaveLength(1);
    panel.show([A, B]);
    expect(cards().map((card) => card.classList.contains("annotation-card-pending"))).toEqual([
      false,
      false,
      true,
    ]);
    panel.show([A, { ...B, from: 120 }]);
    expect(cards().map((card) => card.classList.contains("annotation-card-pending"))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("déjà en attente, cite le nouveau passage à sa nouvelle place : le texte tapé et le focus restent", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.pend({ passage: "milieu", from: 50 });
    type("Pourquoi ?");
    const field = area() as HTMLTextAreaElement;
    panel.pend({ passage: "tout au début", from: 0 });
    const pending = cards()[0] as HTMLElement;
    expect(pending.classList.contains("annotation-card-pending")).toBe(true);
    expect(quoteOf(pending)).toBe(`«${NBSP}tout au début${NBSP}»`);
    expect(pending.getAttribute("aria-label")).toBe(`Annotation sur «${NBSP}tout au début${NBSP}»`);
    expect(area()).toBe(field);
    expect(field.value).toBe("Pourquoi ?");
    expect(field.getAttribute("aria-label")).toBe(
      `Texte de l'annotation sur «${NBSP}tout au début${NBSP}»`,
    );
    expect(document.activeElement).toBe(field);
  });

  it("la fin de l'annotation en attente retire sa carte ; pend(null) sans attente ne fait rien", () => {
    const { panel } = harness();
    panel.pend(null);
    panel.show([A]);
    panel.pend(PENDING);
    panel.pend(null);
    expect(cards()).toHaveLength(1);
    expect(area()).toBeNull();
    panel.show([]);
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(false);
  });

  it("une seconde annotation en attente remplace la première", () => {
    const { panel } = harness();
    panel.pend(PENDING);
    panel.pend({ passage: "autre", from: 5 });
    expect(cards()).toHaveLength(1);
    expect(quoteOf(cards()[0] as HTMLElement)).toBe(`«${NBSP}autre${NBSP}»`);
  });

  it("Cmd+Entrée valide : le texte se lit par `pendingText`, puis le focus revient au texte", async () => {
    const { panel, log } = harness();
    panel.pend(PENDING);
    type("Vérifier");
    expect(panel.pendingText()).toBe("Vérifier");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    expect(log).toEqual(["validate"]);
    await flush();
    expect(log).toEqual(["validate", "focusText"]);
  });

  it("sans carte en attente, `pendingText` est vide", () => {
    const { panel } = harness();
    expect(panel.pendingText()).toBe("");
  });

  it("un texte vide ou d'espaces abandonne, sans rien valider, et rend le focus au texte", () => {
    const { panel, log } = harness();
    panel.pend(PENDING);
    type("   ");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    expect(log).toEqual(["abandon", "focusText"]);
  });

  it("Échap avec du texte tapé demande la confirmation, puis abandonne et rend le focus au texte", async () => {
    const { panel, log } = harness();
    panel.pend(PENDING);
    type("Tapé");
    press(area() as HTMLElement, "Escape");
    expect(log).toEqual(["confirm"]);
    await flush();
    expect(log).toEqual(["confirm", "abandon", "focusText"]);
  });

  it("un clic ailleurs valide un texte non vide, sans reprendre le focus", async () => {
    const { panel, log } = harness();
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.pend(PENDING);
    type("Tapé");
    elsewhere.focus();
    await flush();
    expect(log).toEqual(["validate"]);
    expect(document.activeElement).toBe(elsewhere);
  });

  it("un clic ailleurs avec un texte vide abandonne, sans reprendre le focus", () => {
    const { panel, log } = harness();
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.pend(PENDING);
    elsewhere.focus();
    expect(log).toEqual(["abandon"]);
    expect(document.activeElement).toBe(elsewhere);
  });

  it("le bouton de la carte neuve l'abandonne", () => {
    const { panel, log } = harness();
    panel.pend(PENDING);
    deleteOf(cards()[0] as HTMLElement).click();
    expect(log).toEqual(["abandon", "focusText"]);
  });

  it("une validation refusée pour `<!--` garde la carte, le texte tapé et la raison ; tout autre refus ne dit rien ici", async () => {
    const answers: Refusal[] = ["commentOpening"];
    const { panel } = harness(() => Promise.resolve(answers.shift() ?? null));
    panel.pend(PENDING);
    type("Voir <!--");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    await flush();
    expect(area()?.value).toBe("Voir <!--");
    expect(area()?.getAttribute("aria-invalid")).toBe("true");
    type("Voir");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    await flush();
  });

  it("la réponse d'une validation qui arrive après la fin de l'annotation en attente est ignorée", async () => {
    let answer: (refusal: Refusal) => void = () => undefined;
    const { panel } = harness(() => new Promise((resolve) => (answer = resolve)));
    panel.pend(PENDING);
    type("Tapé");
    press(area() as HTMLElement, "Enter", { metaKey: true });
    panel.pend(null);
    panel.pend(PENDING);
    answer("commentOpening");
    await flush();
    expect(area()?.hasAttribute("aria-invalid")).toBe(false);
  });
});

describe("mise en évidence", () => {
  it("met une seule carte en évidence, la retire quand on la lui retire, et la fait voir", () => {
    const { panel } = harness();
    panel.element.style.height = "140px";
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...A,
      id: `a-${String(index).padStart(4, "0")}`,
      from: index * 10,
    }));
    panel.show(many);
    panel.current("a-0001");
    expect(cards().map((card) => card.classList.contains("annotation-card-current"))).toEqual(
      many.map((one) => one.id === "a-0001"),
    );
    panel.current("a-0011");
    expect(
      cards().filter((card) => card.classList.contains("annotation-card-current")),
    ).toHaveLength(1);
    expect(panel.element.scrollTop).toBeGreaterThan(0);
    panel.current(null);
    expect(cards().some((card) => card.classList.contains("annotation-card-current"))).toBe(false);
  });

  it("garde la carte en évidence à travers une relecture, et ne fait rien pour une annotation inconnue", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.current(B.id);
    panel.show([{ ...B, text: "Autre" }, A].reverse());
    expect(cards()[1]?.classList.contains("annotation-card-current")).toBe(true);
    panel.current("a-9999");
    expect(cards().some((card) => card.classList.contains("annotation-card-current"))).toBe(false);
  });

  it("dit quelle carte prend le focus, et aucune quand il en sort ; le passer au bouton de la carte ne dit rien", () => {
    const { panel, log } = harness();
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    panel.show([A, B]);
    (cards()[0] as HTMLElement).focus();
    deleteOf(cards()[0] as HTMLElement).focus();
    (cards()[1] as HTMLElement).focus();
    elsewhere.focus();
    expect(log).toEqual([`focused ${A.id}`, `focused ${B.id}`, "focused null"]);
  });
});

describe("clavier", () => {
  it("les flèches, Début et Fin passent d'une carte à l'autre, depuis la carte ou son bouton", () => {
    const { panel } = harness();
    panel.show([A, B, C]);
    const [first, second, third] = cards() as [HTMLElement, HTMLElement, HTMLElement];
    first.focus();
    expect(press(first, "ArrowDown")).toBe(false);
    expect(document.activeElement).toBe(second);
    press(second, "End");
    expect(document.activeElement).toBe(third);
    press(third, "ArrowDown");
    expect(document.activeElement).toBe(third);
    const button = deleteOf(third);
    button.focus();
    press(button, "ArrowUp");
    expect(document.activeElement).toBe(second);
    press(second, "Home");
    expect(document.activeElement).toBe(first);
  });

  it("une autre touche reste à qui la reçoit, et les flèches dans la zone de texte ne quittent pas la carte", () => {
    const { panel } = harness();
    panel.show([A, B]);
    const first = cards()[0] as HTMLElement;
    expect(press(first, "a")).toBe(true);
    panel.edit(A.id);
    const field = area() as HTMLTextAreaElement;
    expect(press(field, "ArrowDown")).toBe(true);
    expect(document.activeElement).toBe(field);
  });

  it("les flèches sautent la carte en attente, qui a sa zone de texte", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.pend({ passage: "milieu", from: 50 });
    (cards()[0] as HTMLElement).focus();
    press(cards()[0] as HTMLElement, "ArrowDown");
    expect(key(document.activeElement as HTMLElement)).toBe("a-2222");
  });

  it("Échap sur une carte au repos rend le focus au texte", () => {
    const { panel, log } = harness();
    panel.show([A]);
    const card = cards()[0] as HTMLElement;
    card.focus();
    expect(press(card, "Escape")).toBe(false);
    expect(log).toContain("focusText");
  });

  it("Entrée sur le bouton d'une carte ne la met jamais en modification", () => {
    const { panel, log } = harness();
    panel.show([A]);
    const button = deleteOf(cards()[0] as HTMLElement);
    button.focus();
    press(button, "Enter");
    expect(area()).toBeNull();
    expect(log.filter((entry) => entry.startsWith("reveal"))).toEqual([]);
  });
});
