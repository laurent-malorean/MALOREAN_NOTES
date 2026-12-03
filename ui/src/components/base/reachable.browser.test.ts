// Atteint par Tab (fiche 0166) : dans WebKit, réglage par défaut du Mac comme dans la fenêtre de l'application, Tab ne
// s'arrête sur un bouton, une case à cocher, un bouton radio, un curseur ou un lien que s'il porte un `tabindex`.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { reachable } from "./reachable";

afterEach(() => document.body.replaceChildren());

/** Les éléments que Tab atteint après `start`, jusqu'à `end`, dans l'ordre (par leur `id`). */
async function tabbedFrom(start: HTMLElement, end: HTMLElement): Promise<string[]> {
  start.focus();
  const seen: string[] = [];
  for (let step = 0; step < 20 && document.activeElement !== end; step += 1) {
    await userEvent.keyboard("{Tab}");
    seen.push(document.activeElement?.id ?? "");
  }
  return seen.filter((id) => id !== end.id);
}

function controls(): HTMLElement[] {
  const button = document.createElement("button");
  const box = document.createElement("input");
  box.type = "checkbox";
  const radio = document.createElement("input");
  radio.type = "radio";
  const range = document.createElement("input");
  range.type = "range";
  const link = document.createElement("a");
  link.href = "#ailleurs";
  link.textContent = "lien";
  const all = [button, box, radio, range, link];
  for (const [index, element] of all.entries()) element.id = `controle-${String(index)}`;
  return all;
}

function field(id: string): HTMLInputElement {
  const input = document.createElement("input");
  input.id = id;
  return input;
}

describe("atteint par Tab", () => {
  it("sans tabindex, WebKit saute bouton, case à cocher, bouton radio, curseur et lien", async () => {
    const [start, end] = [field("debut"), field("fin")];
    document.body.append(start, ...controls(), end);
    expect(await tabbedFrom(start, end)).toEqual([]);
  });

  it("chacun, rendu atteignable, est atteint par Tab dans l'ordre de la page", async () => {
    const [start, end] = [field("debut"), field("fin")];
    const all = controls().map((element) => reachable(element));
    document.body.append(start, ...all, end);
    expect(all.map((element) => element.getAttribute("tabindex"))).toEqual([
      "0",
      "0",
      "0",
      "0",
      "0",
    ]);
    expect(await tabbedFrom(start, end)).toEqual(all.map((element) => element.id));
  });

  it("rend l'élément reçu, et garde le tabindex qu'un composant a déjà posé", () => {
    const button = document.createElement("button");
    expect(reachable(button)).toBe(button);
    button.tabIndex = -1;
    expect(reachable(button).getAttribute("tabindex")).toBe("-1");
  });
});
