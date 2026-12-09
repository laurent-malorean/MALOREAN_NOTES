import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createDialogs } from "./dialogs";

function setup() {
  const element = document.createElement("dialog");
  document.body.replaceChildren(element);
  const question = () => element.querySelector(".confirmation-question")?.textContent;
  const button = (text: string) =>
    [...element.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === text);
  return { dialogs: createDialogs(element), element, question, button };
}

describe("les questions de l'application, posées dans la fenêtre des confirmations", () => {
  it("placer dans la corbeille nomme le contenu et compte les fiches qui partent avec lui", async () => {
    const { dialogs, element, question, button } = setup();
    const answer = dialogs.trash("CRM1", 2);
    expect(element.open).toBe(true);
    expect(question()).toBe("Placer « CRM1 » et ses 2 fiches dans la corbeille ?");
    await userEvent.click(button("Placer dans la corbeille") as HTMLElement);
    expect(await answer).toBe(true);
  });

  it("placer dans la corbeille sans fiches ne parle pas de fiches", () => {
    const { dialogs, question } = setup();
    void dialogs.trash("Courses");
    expect(question()).toBe("Placer « Courses » dans la corbeille ?");
  });

  it("retirer un espace de travail demande confirmation, et Annuler la refuse", async () => {
    const { dialogs, question, button } = setup();
    const answer = dialogs.removal("Travail");
    expect(question()).toContain("Retirer « Travail »");
    await userEvent.click(button("Annuler") as HTMLElement);
    expect(await answer).toBe(false);
  });

  it("nommer demande le nom proposé, et rend celui qui est confirmé", async () => {
    const { dialogs, element, button } = setup();
    const answer = dialogs.name({ question: "Nom ?", initial: "Notes", confirm: "Ajouter" });
    expect((element.querySelector("input") as HTMLInputElement).value).toBe("Notes");
    await userEvent.click(button("Ajouter") as HTMLElement);
    expect(await answer).toBe("Notes");
  });
});
