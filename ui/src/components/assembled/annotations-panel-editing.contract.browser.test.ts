// Contrat de l'édition d'une carte du panneau des annotations : une carte lue mise en modification prend la zone de
// texte et le focus ; « Annuler » sans texte changé rend l'ancien texte ; un texte changé est envoyé, un refus garde la
// carte en modification avec sa raison ; une réponse arrivée après un changement de note est ignorée ; la carte de
// l'annotation en attente est neuve, et la redire ne fait que citer le nouveau passage.
import { afterEach, describe, expect, it } from "vitest";
import type { AnnotationRefusalItem } from "../../bridge/annotations";
import { type CardView, CardEditing } from "./annotations-panel-editing";
import { frame } from "./annotations-panel-parts";
import { h } from "../base/element";

afterEach(() => document.body.replaceChildren());

function setup(answer: () => Promise<AnnotationRefusalItem | null> = async () => null) {
  const log: string[] = [];
  let generation = 0;
  let serial = 0;
  const editing = new CardEditing({
    callbacks: {
      change: (id, text) => (log.push(`change ${id} ${text}`), answer()),
      validate: () => (log.push("validate"), answer()),
      abandon: () => log.push("abandon"),
      focusText: () => log.push("focusText"),
      confirmDiscard: async () => true,
    },
    generation: () => generation,
    laying: () => false,
    nextId: (what) => `essai-${++serial}-${what}`,
  });
  const { li, card, cite } = frame("le devis");
  const text = h("p", "annotation-text", "À relire");
  card.append(text);
  document.body.append(h("ul", "", li));
  const view: CardView = {
    ...{ id: "a1", li, card, quote: cite, text },
    ...{ passage: "le devis", remark: "À relire", from: 3 },
  };
  return { editing, view, log, next: () => (generation += 1) };
}

describe("contrat de l'édition d'une carte d'annotation", () => {
  it("une carte ouverte prend la zone de texte et le focus ; « Annuler » sans changement rend l'ancien texte", () => {
    const m = setup();
    m.editing.open(m.view, "card");
    const session = m.editing.editing;
    expect(session?.field.value).toBe("À relire");
    expect(document.activeElement).toBe(session?.field);
    expect(m.view.card.classList.contains("annotation-card-editing")).toBe(true);
    expect(m.view.text.hidden).toBe(true);
    session?.input.cancelButton.click();
    expect(m.editing.editing).toBeNull();
    expect(m.view.text.hidden).toBe(false);
    expect(document.activeElement).toBe(m.view.card);
    expect(m.log).toEqual([]);
  });

  it("un texte changé est envoyé ; un refus garde la carte en modification, avec sa raison", async () => {
    const m = setup(async () => "emptyText" as AnnotationRefusalItem);
    m.editing.open(m.view, "text");
    const session = m.editing.editing;
    if (session === null) throw new Error("pas de modification");
    session.field.value = "Relu";
    session.input.saveButton.disabled = false;
    session.input.saveButton.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(m.log).toEqual(["change a1 Relu"]);
    expect(session.field.getAttribute("aria-invalid")).toBe("true");
    expect(m.view.card.classList.contains("annotation-card-refused")).toBe(true);
    expect(m.editing.editing).toBe(session);
  });

  it("une réponse arrivée après un changement de note est ignorée", async () => {
    let release: (refusal: AnnotationRefusalItem | null) => void = () => undefined;
    const m = setup(() => new Promise((resolve) => (release = resolve)));
    m.editing.open(m.view, "text");
    const session = m.editing.editing;
    if (session === null) throw new Error("pas de modification");
    session.field.value = "Relu";
    session.input.saveButton.disabled = false;
    session.input.saveButton.click();
    m.next();
    release("emptyText" as AnnotationRefusalItem);
    await Promise.resolve();
    expect(session.field.hasAttribute("aria-invalid")).toBe(false);
  });

  it("l'annotation en attente : une carte neuve et vide ; redite, elle cite le nouveau passage sans nouvelle carte ; finie, elle disparaît", () => {
    const m = setup();
    const session = m.editing.pend({ passage: "un passage", from: 1 });
    expect(session?.field.value).toBe("");
    expect(m.editing.pending?.session).toBe(session);
    expect(m.editing.pending?.li.querySelector(".annotation-card-pending")).not.toBeNull();
    session?.field.setRangeText("Note");
    expect(m.editing.pendingText()).toBe("Note");
    expect(m.editing.pend({ passage: "un autre", from: 7 })).toBeNull();
    expect(m.editing.pending?.from).toBe(7);
    expect(m.editing.pending?.cite.textContent).toContain("un autre");
    expect(m.editing.pend(null)).toBeNull();
    expect(m.editing.pending).toBeNull();
    expect(m.editing.pendingText()).toBe("");
  });
});
