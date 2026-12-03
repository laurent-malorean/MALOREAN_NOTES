// Contrat du sélecteur de date (fiches 0084 et 0164) : ouverture par le bouton, un clic ou la flèche du bas ;
// fermeture par Échap, un clic à côté, Tab ou le choix d'un jour ; flèches et Entrée ; le même partout où l'interface
// demande une date.
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  clickOutside,
  expectOnMenuLayer,
  spokenName,
  windowLayer,
} from "../../../test-support/contract";
import { dateField } from "./date-picker";

beforeAll(() => page.viewport(1000, 800));

function mount(host: HTMLElement = document.body) {
  const changes: string[] = [];
  const field = dateField({
    ...{ value: "2026-11-22", label: "Échéance", today: "2026-11-25", clearable: false },
    change: (date) => changes.push(date),
  });
  const parent = document.createElement("div");
  parent.style.cssText = "padding:40px;width:300px";
  parent.append(field.element);
  host.append(parent);
  const opener = field.element.querySelector<HTMLButtonElement>(".date-open") as HTMLButtonElement;
  return { ...field, changes, opener };
}

const popup = () => document.querySelector<HTMLElement>(".date-popup");
const cursor = () => document.querySelector<HTMLElement>(".date-day.cursor")?.dataset.date;

afterEach(() => document.body.replaceChildren());

describe("contrat du sélecteur de date", () => {
  it("s'ouvre au clavier par la flèche du bas, à la souris par son bouton", async () => {
    const { input, opener } = mount();
    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(popup()).not.toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Escape}");
    opener.click();
    expect(popup()).not.toBeNull();
  });

  it("Échap le ferme sans changer la date ; le focus reste au champ", async () => {
    const { input, changes } = mount();
    input.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{Escape}");
    expect(popup()).toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(changes).toEqual([]);
    expect(document.activeElement).toBe(input);
  });

  it("un clic dehors le ferme sans changer la date", async () => {
    const { input, changes } = mount();
    input.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    clickOutside();
    expect(popup()).toBeNull();
    expect(changes).toEqual([]);
  });

  it("Tab le ferme", async () => {
    const { input } = mount();
    input.focus();
    await userEvent.keyboard("{ArrowDown}{Tab}");
    expect(popup()).toBeNull();
  });

  it("les flèches parcourent les jours, Entrée choisit et rend le focus au champ", async () => {
    const { input, changes } = mount();
    input.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowDown}");
    expect(cursor()).toBe("2026-11-30");
    await userEvent.keyboard("{Enter}");
    expect(changes).toEqual(["2026-11-30"]);
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(input);
  });

  it("un jour choisi à la souris, depuis le bouton, rend le focus au champ", () => {
    const { input, opener, changes } = mount();
    opener.click();
    document.querySelector<HTMLButtonElement>('.date-day[data-date="2026-11-24"]')?.click();
    expect(changes).toEqual(["2026-11-24"]);
    expect(document.activeElement).toBe(input);
  });

  it("se lit comme un champ qui ouvre une fenêtre nommée, avec des jours et des boutons nommés", () => {
    const { input, opener } = mount();
    expect(spokenName(input)).toBe("Échéance");
    expect(input.getAttribute("aria-haspopup")).toBe("dialog");
    expect(spokenName(opener)).toBe("Ouvrir le calendrier");
    opener.click();
    const surface = popup() as HTMLElement;
    expect(surface.getAttribute("role")).toBe("dialog");
    expect(spokenName(surface)).not.toBe("");
    const unnamed = [...surface.querySelectorAll("button")].filter((b) => spokenName(b) === "");
    expect(unnamed).toEqual([]);
    const day = surface.querySelector('.date-day[data-date="2026-11-22"]') as HTMLElement;
    expect(spokenName(day)).toMatch(/22.*novembre.*2026/);
  });

  it("ouvert dans une fenêtre, il est au-dessus d'elle, sur la couche des menus", () => {
    const { opener } = mount(windowLayer());
    opener.click();
    expectOnMenuLayer(popup() as HTMLElement);
  });
});
