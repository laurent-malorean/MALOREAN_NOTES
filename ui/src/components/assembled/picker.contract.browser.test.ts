// Contrat du sélecteur (fiche 0164 ; fiche 0094 : le champ de saisie prend le focus à l'ouverture) : ce qu'il
// garantit partout où il est employé.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { expectOnTop, origin, spokenName, windowLayer } from "../../../test-support/contract";
import { openPicker } from "./picker";

function open(chosen: string[]) {
  const button = origin();
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  openPicker(dialog, {
    label: "Fruits",
    placeholder: "Nom du fruit",
    empty: "Aucun fruit",
    entries: (query) => ["Pomme", "Poire", "Prune"].filter((name) => name.includes(query)),
    describe: (name) => ({ label: name }),
    // Le choix note aussi qui a le focus quand il arrive : l'écran peut alors le déplacer.
    choose: (name) => chosen.push(name, document.activeElement?.textContent ?? ""),
  });
  const input = dialog.querySelector("input") as HTMLInputElement;
  return { button, dialog, input };
}

afterEach(() => document.body.replaceChildren());

describe("contrat du sélecteur", () => {
  it("s'ouvre avec le focus dans son champ : on tape aussitôt", () => {
    const { input } = open([]);
    expect(document.activeElement).toBe(input);
  });

  it("Échap le ferme sans choisir et rend le focus à l'élément d'origine", async () => {
    const chosen: string[] = [];
    const { button, dialog } = open(chosen);
    await userEvent.keyboard("{Escape}");
    expect(dialog.open).toBe(false);
    expect(chosen).toEqual([]);
    expect(document.activeElement).toBe(button);
  });

  it("un clic à côté le ferme sans choisir et rend le focus à l'élément d'origine", () => {
    const chosen: string[] = [];
    const { button, dialog } = open(chosen);
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(dialog.open).toBe(false);
    expect(chosen).toEqual([]);
    expect(document.activeElement).toBe(button);
  });

  it("les flèches et Entrée choisissent ; la fenêtre fermée rend le focus à l'origine avant le choix", async () => {
    const chosen: string[] = [];
    const { button, dialog } = open(chosen);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(chosen).toEqual(["Poire", "Origine"]);
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it("se lit comme une liste de choix nommée, le choix en avant désigné au champ", async () => {
    const { dialog, input } = open([]);
    expect(dialog.getAttribute("aria-label")).toBe("Fruits");
    expect(input.getAttribute("role")).toBe("combobox");
    expect(spokenName(input)).toBe("Fruits");
    const list = dialog.querySelector("[role=listbox]") as HTMLElement;
    expect(input.getAttribute("aria-controls")).toBe(list.id);
    await userEvent.keyboard("{ArrowDown}");
    const active = document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
    expect(active?.getAttribute("role")).toBe("option");
    expect(active?.getAttribute("aria-selected")).toBe("true");
    expect(spokenName(active as Element)).toBe("Poire");
  });

  it("s'ouvre au-dessus des fenêtres", () => {
    windowLayer();
    const { dialog } = open([]);
    expectOnTop(dialog);
  });

  it("un choix grisé ne se choisit pas, montre sa raison et est sauté par les flèches", async () => {
    const chosen: string[] = [];
    const dialog = document.createElement("dialog");
    document.body.append(dialog);
    openPicker(dialog, {
      label: "Commandes",
      placeholder: "Commande",
      empty: "Aucune commande",
      entries: () => ["Annoter", "Corriger", "Résumer"],
      describe: (name) =>
        name === "Corriger"
          ? { label: name, disabled: true, reason: "Aucune sélection" }
          : { label: name },
      choose: (name) => chosen.push(name),
    });
    const [, grayed, last] = [...dialog.querySelectorAll<HTMLElement>("[role=option]")];
    expect(grayed?.getAttribute("aria-disabled")).toBe("true");
    expect(spokenName(grayed as Element)).toBe("CorrigerAucune sélection");
    grayed?.click();
    expect(chosen).toEqual([]);
    await userEvent.keyboard("{ArrowDown}");
    const input = dialog.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("aria-activedescendant")).toBe(last?.id);
    await userEvent.keyboard("{Enter}");
    expect(chosen).toEqual(["Résumer"]);
  });
});
