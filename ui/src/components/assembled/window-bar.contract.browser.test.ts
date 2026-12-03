// Contrat de la réserve gauche de la bande du haut (fiches 0098, 0138 et 0164) : chaque bouton s'atteint au clavier,
// se nomme, a sa bulle d'aide ; les flèches du parcours grisées ne mènent nulle part.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { expectInert, expectNamedButtons, origin, tabbable } from "../../../test-support/contract";
import { buildWindowBar } from "./window-bar";

function mount() {
  const left = document.createElement("div");
  document.body.append(left);
  buildWindowBar(left);
  const buttons = [...left.querySelectorAll<HTMLButtonElement>("button")];
  const pressed: string[] = [];
  for (const button of buttons) button.addEventListener("click", () => pressed.push("clic"));
  return { left, buttons, pressed };
}

afterEach(() => document.body.replaceChildren());

describe("contrat de la réserve gauche", () => {
  it("le bouton des panneaux s'atteint par Tab ; les flèches grisées sont sautées", async () => {
    origin();
    const { left, buttons } = mount();
    expect(tabbable(left)).toEqual([buttons[0]]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(buttons[0]);
  });

  it("chaque bouton est nommé et a sa bulle d'aide ; le bouton des panneaux dit son état", () => {
    const { buttons } = mount();
    expect(buttons).toHaveLength(3);
    expectNamedButtons(buttons);
    expect(buttons[0]?.getAttribute("aria-pressed")).toBe("true");
  });

  it("les flèches du parcours grisées ne font rien", () => {
    const { buttons, pressed } = mount();
    expectInert(buttons[1] as HTMLButtonElement, pressed);
    expectInert(buttons[2] as HTMLButtonElement, pressed);
  });
});
