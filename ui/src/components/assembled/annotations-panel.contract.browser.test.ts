// Contrat du panneau des annotations (fiche 0164 ; plan d'interface § 8.2, plan technique § 5.2) : ce qu'il garantit
// partout où il est employé. Le panneau n'attend rien de Rust par lui-même : la règle « réponse tardive ignorée » vaut
// pour ses rappels (un enregistrement ou une validation qui répond après un changement de note), jouée ici.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  expectNamedButtons,
  outOfTabOrder,
  spokenName,
  tabbable,
} from "../../../test-support/contract";
import {
  A,
  B,
  C,
  type Refusal,
  area,
  cards,
  deleteOf,
  flush,
  harness,
  key,
  type,
} from "../../../test-support/annotations-panel";

afterEach(() => document.body.replaceChildren());

/** Un champ placé devant le panneau : le texte de la note, d'où l'on arrive. */
function textStandIn(): HTMLInputElement {
  const input = document.createElement("input");
  input.setAttribute("aria-label", "Texte");
  document.body.prepend(input);
  return input;
}

describe("contrat du panneau des annotations", () => {
  it("se lit comme une zone nommée par son titre, avec une liste de groupes nommés et décrits", () => {
    const { panel } = harness();
    panel.show([A, B]);
    const title = document.getElementById(panel.element.getAttribute("aria-labelledby") ?? "");
    expect(title?.textContent).toBe("Annotations");
    expect(panel.element.tagName).toBe("ASIDE");
    expect(panel.element.querySelector("ul")).not.toBeNull();
    for (const card of cards()) {
      expect(card.getAttribute("role")).toBe("group");
      expect(spokenName(card)).toContain("Annotation sur");
      expect(card.getAttribute("aria-describedby")?.split(" ")).toHaveLength(2);
    }
  });

  it("chaque carte et chaque bouton de suppression sont atteints par Tab, rien n'est laissé de côté", () => {
    const { panel } = harness();
    panel.show([A, B, C]);
    panel.pend({ passage: "autre", from: 100 });
    const reached = tabbable(panel.element);
    for (const card of cards()) expect(reached).toContain(card);
    for (const card of cards()) expect(reached).toContain(deleteOf(card));
    expect(outOfTabOrder(panel.element)).toEqual([]);
  });

  it("chaque bouton est nommé, avec sa bulle d'aide", () => {
    const { panel } = harness();
    panel.show([A, B]);
    expectNamedButtons([...panel.element.querySelectorAll("button")]);
  });

  it("une carte n'est jamais inactive : seul « Enregistrer » d'un texte vide est grisé", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.edit(A.id);
    expect(panel.element.querySelectorAll(":disabled")).toHaveLength(0);
    panel.pend({ passage: "autre", from: 100 });
    expect([...panel.element.querySelectorAll(":disabled")].map((b) => b.className)).toEqual([
      "primary annotation-save",
    ]);
    expect(panel.element.querySelectorAll("[aria-disabled]")).toHaveLength(0);
  });

  it("Tab parcourt une carte puis son bouton, puis la carte suivante ; Maj+Tab depuis la première passe par « Masquer » puis revient dans le texte", async () => {
    const { panel } = harness();
    const text = textStandIn();
    panel.show([A, B]);
    (cards()[0] as HTMLElement).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(deleteOf(cards()[0] as HTMLElement));
    await userEvent.tab();
    expect(document.activeElement).toBe(cards()[1]);
    (cards()[0] as HTMLElement).focus();
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(panel.element.querySelector(".annotations-hide"));
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(text);
  });

  it("Entrée sur une carte la modifie ; Échap sur un texte changé demande confirmation, annule et rend le focus à la carte", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    (cards()[0] as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(area());
    await userEvent.keyboard("texte abandonné{Escape}");
    await flush();
    expect(log).toContain("confirm");
    expect(area()).toBeNull();
    expect(document.activeElement).toBe(cards()[0]);
    expect(log.filter((entry) => entry.startsWith("change"))).toEqual([]);
  });

  it("Cmd+Entrée enregistre le texte tapé, Entrée allant à la ligne, et le focus revient à la carte", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    (cards()[0] as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    type("");
    await userEvent.keyboard("Un{Enter}nouveau texte{Meta>}{Enter}{/Meta}");
    await flush();
    expect(log).toContain(`change ${A.id} Un\nnouveau texte`);
    expect(area()).toBeNull();
    expect(document.activeElement).toBe(cards()[0]);
  });

  it("Entrée sur le bouton de suppression supprime sans jamais modifier la carte", async () => {
    const { panel, log } = harness();
    panel.show([A, B]);
    deleteOf(cards()[0] as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(log).toContain(`remove ${A.id}`);
    expect(log.filter((entry) => entry.startsWith("reveal"))).toEqual([]);
    expect(area()).toBeNull();
  });

  it("les flèches haut et bas, Début et Fin passent d'une carte à l'autre", async () => {
    const { panel } = harness();
    panel.show([A, B, C]);
    (cards()[0] as HTMLElement).focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(key(document.activeElement as HTMLElement)).toBe(C.id);
    await userEvent.keyboard("{ArrowUp}");
    expect(key(document.activeElement as HTMLElement)).toBe(B.id);
    await userEvent.keyboard("{Home}");
    expect(key(document.activeElement as HTMLElement)).toBe(A.id);
    await userEvent.keyboard("{End}");
    expect(key(document.activeElement as HTMLElement)).toBe(C.id);
  });

  it("Échap sur une carte au repos rend le focus au texte", async () => {
    const { panel, log } = harness();
    panel.show([A]);
    (cards()[0] as HTMLElement).focus();
    await userEvent.keyboard("{Escape}");
    expect(log).toContain("focusText");
  });

  it("avant la première lecture, ni invite ni liste ; l'invite vient après une lecture sans annotation", () => {
    const { panel } = harness();
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(true);
    expect(panel.element.getAttribute("aria-busy")).toBe("true");
    panel.show([]);
    expect(panel.element.querySelector<HTMLElement>(".annotations-empty")?.hidden).toBe(false);
    expect(panel.element.getAttribute("aria-busy")).toBe("false");
  });

  it("une carte en modification n'est pas recréée par une relecture identique", () => {
    const { panel } = harness();
    panel.show([A, B]);
    panel.edit(A.id);
    const field = area();
    type("Texte en cours");
    field?.setSelectionRange(5, 5);
    panel.show([A, B]);
    expect(area()).toBe(field);
    expect(field?.value).toBe("Texte en cours");
    expect(field?.selectionStart).toBe(5);
    expect(document.activeElement).toBe(field);
  });

  it("la réponse d'un enregistrement ou d'une validation qui arrive après un changement de note est ignorée", async () => {
    let answer: (refusal: Refusal) => void = () => undefined;
    const { panel, log } = harness(() => new Promise((resolve) => (answer = resolve)));
    panel.show([A]);
    panel.edit(A.id);
    type("Autre");
    await userEvent.keyboard("{Enter}");
    panel.show(null);
    panel.show([B]);
    answer("commentOpening");
    await flush();
    expect(area()).toBeNull();
    expect(cards()).toHaveLength(1);
    expect(log).not.toContain("focusText");
  });
});
