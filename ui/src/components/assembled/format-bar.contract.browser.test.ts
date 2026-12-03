// Contrat de la barre de mise en forme (fiches 0138 et 0164) : chaque bouton s'atteint au clavier, se nomme, a sa bulle
// d'aide (un bouton-icône n'a pas de texte à lire) ; le bouton grisé ne lance rien.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import type { CommandId } from "../../state/commands";
import {
  expectInert,
  expectNamedButtons,
  origin,
  spokenName,
  tabbable,
} from "../../../test-support/contract";
import { buildFormatBar } from "./format-bar";

function mount() {
  const bar = document.createElement("div");
  document.body.append(bar);
  const ran: CommandId[] = [];
  buildFormatBar(bar, (command) => ran.push(command));
  const buttons = [...bar.querySelectorAll<HTMLButtonElement>("button")];
  return { bar, ran, buttons };
}

afterEach(() => document.body.replaceChildren());

describe("contrat de la barre de mise en forme", () => {
  it("est une barre d'outils nommée", () => {
    const { bar } = mount();
    expect(bar.getAttribute("role")).toBe("toolbar");
    expect(spokenName(bar)).toBe("Mise en forme");
  });

  it("chaque bouton actif s'atteint par Tab, et Entrée lance sa commande", async () => {
    origin();
    const { bar, buttons, ran } = mount();
    const enabled = buttons.filter((button) => !button.disabled);
    expect(tabbable(bar)).toEqual(enabled);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(enabled[0]);
    await userEvent.keyboard("{Enter}");
    expect(ran).toEqual([enabled[0]?.dataset.command]);
  });

  it("chaque bouton est nommé et a sa bulle d'aide", () => {
    const { buttons } = mount();
    expectNamedButtons(buttons);
  });

  it("le bouton grisé ne lance rien", () => {
    const { buttons, ran } = mount();
    const disabled = buttons.filter((button) => button.disabled);
    expect(disabled).toHaveLength(1);
    expectInert(disabled[0] as HTMLButtonElement, ran);
  });
});
