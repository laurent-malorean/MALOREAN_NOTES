// Contrat des propositions du champ d'étiquettes (fiches 0070, 0084, 0138 et 0164) : la liste des étiquettes qui
// existent s'ouvre à la prise du curseur et à la saisie, se parcourt aux flèches, se choisit à Entrée ou au clic, se
// ferme par Échap, Tab ou un clic à côté ; le même champ partout où un contenu a des étiquettes.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  clickOutside,
  expectOnMenuLayer,
  origin,
  spokenName,
  windowLayer,
} from "../../../test-support/contract";
import { tagField } from "./tag-field";

function mount(compact = false, host: HTMLElement = document.body) {
  const changes: string[][] = [];
  const element = tagField({
    tags: ["projet"],
    suggestions: [
      { name: "urgent", count: 3 },
      { name: "salon", count: 1 },
    ],
    change: (tags) => changes.push(tags),
    compact,
  });
  host.append(element);
  const input = () => element.querySelector<HTMLInputElement>(".tag-input") as HTMLInputElement;
  return { element, changes, input };
}

const list = () => document.querySelector<HTMLElement>(".tag-suggestions");

afterEach(() => document.body.replaceChildren());

describe("contrat des propositions du champ d'étiquettes", () => {
  it("s'ouvrent au clavier (Tab jusqu'au champ) comme à la souris (clic dans le champ)", async () => {
    origin();
    const { input } = mount();
    // Tab passe par le « × » de l'étiquette « projet », puis entre dans le champ.
    await userEvent.keyboard("{Tab}{Tab}");
    expect(document.activeElement).toBe(input());
    expect(list()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(input());
    expect(list()).not.toBeNull();
  });

  it("Échap les ferme sans rien ajouter ; le focus reste au champ", async () => {
    const { input, changes } = mount();
    input().focus();
    await userEvent.keyboard("{ArrowDown}{Escape}");
    expect(list()).toBeNull();
    expect(input().getAttribute("aria-expanded")).toBe("false");
    expect(changes).toEqual([]);
    expect(document.activeElement).toBe(input());
  });

  it("un clic dehors les ferme sans rien ajouter", async () => {
    const { input, changes } = mount();
    input().focus();
    await userEvent.keyboard("{ArrowDown}");
    clickOutside();
    expect(list()).toBeNull();
    expect(changes).toEqual([]);
  });

  it("Tab les ferme", async () => {
    const { input } = mount();
    input().focus();
    await userEvent.keyboard("{Tab}");
    expect(list()).toBeNull();
  });

  it("les flèches parcourent, Entrée ajoute l'étiquette atteinte ; le focus reste au champ", async () => {
    const { input, changes } = mount();
    input().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(changes).toEqual([["projet", "salon"]]);
    expect(document.activeElement).toBe(input());
  });

  it("compact : Échap ferme la liste, puis annule la saisie et rend le focus à « + étiquette »", async () => {
    const { element } = mount(true);
    const opener = element.querySelector<HTMLButtonElement>(".tag-new") as HTMLButtonElement;
    opener.focus();
    await userEvent.keyboard("{Enter}");
    expect(list()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(list()).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(opener);
  });

  it("se lisent comme une liste nommée, chaque proposition nommée avec son nombre de notes", async () => {
    const { input } = mount();
    input().focus();
    expect(input().getAttribute("role")).toBe("combobox");
    expect(spokenName(input())).toBe("Ajouter une étiquette");
    const surface = list() as HTMLElement;
    expect(surface.getAttribute("role")).toBe("listbox");
    expect(input().getAttribute("aria-controls")).toBe(surface.id);
    expect(spokenName(surface)).toBe("Étiquettes proposées");
    await userEvent.keyboard("{ArrowDown}");
    const active = document.getElementById(input().getAttribute("aria-activedescendant") ?? "");
    expect(active?.getAttribute("role")).toBe("option");
    expect(active?.getAttribute("aria-selected")).toBe("true");
    expect(spokenName(active as Element)).toBe("urgent, 3 notes");
  });

  it("ouvertes dans une fenêtre, elles sont au-dessus d'elle, sur la couche des menus", () => {
    const { input } = mount(false, windowLayer());
    input().focus();
    expectOnMenuLayer(list() as HTMLElement);
  });
});
