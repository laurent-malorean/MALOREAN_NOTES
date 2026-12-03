// Contrat de la barre de contrôles de la vue (fiches 0133 et 0164) : une seule entrée de tabulation, les flèches
// passent d'un bouton actif à l'autre, chaque bouton est nommé avec sa bulle d'aide ; « Exporter en image » grisé ne
// lance rien et les flèches le sautent.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import {
  expectInert,
  expectNamedButtons,
  origin,
  spokenName,
  tabbable,
} from "../../../test-support/contract";
import { createViewControls } from "./view-controls";

function mount() {
  const done: string[] = [];
  const controls = createViewControls({
    zoomOut: () => done.push("zoomOut"),
    zoomIn: () => done.push("zoomIn"),
    fitAll: () => done.push("fitAll"),
    exportImage: () => done.push("exportImage"),
    extras: [{ icon: "help", label: "Réglages du canvas", run: () => done.push("extra") }],
    help: () => done.push("help"),
  });
  document.body.append(controls.element);
  const buttons = [...controls.element.querySelectorAll<HTMLButtonElement>("button")];
  return { controls, buttons, done };
}

afterEach(() => document.body.replaceChildren());

describe("contrat de la barre de contrôles de la vue", () => {
  it("est une barre d'outils nommée, avec une seule entrée de tabulation", async () => {
    origin();
    const { controls, buttons } = mount();
    expect(controls.element.getAttribute("role")).toBe("toolbar");
    expect(spokenName(controls.element)).toBe("Contrôles de la vue");
    expect(tabbable(controls.element)).toEqual([buttons[0]]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(buttons[0]);
  });

  it("les flèches atteignent chaque bouton actif, en sautant le grisé ; Entrée le lance", async () => {
    const { controls, buttons, done } = mount();
    controls.exportable(false);
    const at = () => spokenName(document.activeElement as Element);
    buttons[0]?.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(at()).toBe("Zoom avant");
    await userEvent.keyboard("{ArrowRight}");
    expect(at()).toBe("Tout afficher");
    await userEvent.keyboard("{ArrowRight}");
    expect(at()).toBe("Réglages du canvas");
    await userEvent.keyboard("{ArrowRight}");
    expect(at()).toBe("Aide");
    await userEvent.keyboard("{Enter}");
    expect(done).toEqual(["help"]);
  });

  it("chaque bouton est nommé et a sa bulle d'aide", () => {
    const { buttons } = mount();
    expectNamedButtons(buttons);
  });

  it("« Exporter en image » grisé ne lance rien", () => {
    const { controls, buttons, done } = mount();
    controls.exportable(false);
    expectInert(buttons[3] as HTMLButtonElement, done);
  });
});
