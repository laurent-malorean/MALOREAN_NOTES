// Contrat de la confirmation (fiche 0164 ; fiche 0094 : le bouton de l'action prend le focus à l'ouverture) : Échap ou
// « Annuler » ne fait rien, Entrée ou le bouton de l'action la lance, partout où elle est employée.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  expectOnTop,
  origin,
  spokenName,
  tabbable,
  windowLayer,
} from "../../../test-support/contract";
import { askClosing, askConfirmation } from "./confirmation";

function open() {
  const button = origin();
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  const answer = askConfirmation(dialog, { question: "Partir ?", confirm: "Partir" });
  return { button, dialog, answer };
}

const named = (dialog: HTMLElement, name: string) =>
  [...dialog.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => spokenName(b) === name,
  ) as HTMLButtonElement;

afterEach(() => document.body.replaceChildren());

describe("contrat de la confirmation", () => {
  it("s'ouvre avec le focus sur le bouton de l'action", () => {
    const { dialog } = open();
    expect(document.activeElement).toBe(named(dialog, "Partir"));
  });

  it("Échap refuse et rend le focus à l'élément d'origine", async () => {
    const { button, dialog, answer } = open();
    await userEvent.keyboard("{Escape}");
    await expect(answer).resolves.toBe(false);
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it("Entrée accepte et rend le focus à l'élément d'origine", async () => {
    const { button, answer } = open();
    await userEvent.keyboard("{Enter}");
    await expect(answer).resolves.toBe(true);
    expect(document.activeElement).toBe(button);
  });

  it("Tab passe d'« Annuler » au bouton de l'action ; « Annuler » choisi au clavier refuse", async () => {
    const { button, dialog, answer } = open();
    expect(tabbable(dialog).map(spokenName)).toEqual(["Annuler", "Partir"]);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(named(dialog, "Annuler"));
    await userEvent.keyboard("{Enter}");
    await expect(answer).resolves.toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it("se lit comme une fenêtre nommée, avec la question et des boutons nommés", () => {
    const { dialog } = open();
    expect(dialog.getAttribute("aria-label")).toBe("Confirmation");
    expect(dialog.querySelector(".confirmation-question")?.textContent).toBe("Partir ?");
    expect([...dialog.querySelectorAll("button")].map(spokenName)).toEqual(["Annuler", "Partir"]);
  });

  it("la question de clôture d'un événement suit le même contrat : Échap ne clôt rien", async () => {
    const button = origin();
    const dialog = document.createElement("dialog");
    document.body.append(dialog);
    const answer = askClosing(dialog, "Réunion");
    expect(dialog.getAttribute("aria-label")).toBe("Confirmation");
    await userEvent.keyboard("{Escape}");
    await expect(answer).resolves.toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("s'ouvre au-dessus des fenêtres", () => {
    windowLayer();
    const { dialog } = open();
    expectOnTop(dialog);
  });

  it("un clic à côté vaut « Annuler » : rien n'est fait et le focus revient à l'élément d'origine", async () => {
    const { button, dialog, answer } = open();
    const box = dialog.getBoundingClientRect();
    dialog.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: box.left - 5, clientY: box.top - 5 }),
    );
    await expect(answer).resolves.toBe(false);
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it("un clic dans la fenêtre, hors des boutons, ne la ferme pas", () => {
    const { dialog } = open();
    const box = dialog.getBoundingClientRect();
    dialog.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: box.left + 2, clientY: box.top + 2 }),
    );
    expect(dialog.open).toBe(true);
  });

  it("demandée pendant qu'une autre est ouverte, elle répond aussitôt « annulé » sans rien afficher", async () => {
    const first = open();
    const other = document.createElement("dialog");
    document.body.append(other);
    await expect(askConfirmation(other, { question: "Aussi ?", confirm: "Aussi" })).resolves.toBe(
      false,
    );
    await expect(askClosing(other, "Réunion")).resolves.toBeNull();
    await expect(
      askConfirmation(first.dialog, { question: "Encore ?", confirm: "Encore" }),
    ).resolves.toBe(false);
    expect(other.open).toBe(false);
    expect(first.dialog.open).toBe(true);
    expect(first.dialog.querySelector(".confirmation-question")?.textContent).toBe("Partir ?");
    await userEvent.keyboard("{Enter}");
    await expect(first.answer).resolves.toBe(true);
  });
});
