// Contrôles de choix (fiche 0166) : case à cocher, bouton radio et curseur, chacun atteint par Tab dès sa création.
import { describe, expect, it } from "vitest";
import { checkbox, radioButton, slider } from "./choice-input";

describe("contrôles de choix", () => {
  it("une case à cocher : son type, son état, son nom, et sa place dans l'ordre de Tab", () => {
    const box = checkbox({
      checked: true,
      id: "case",
      name: "bips",
      className: "crm-aw-check",
      label: "Cocher",
    });
    expect(box.type).toBe("checkbox");
    expect(box.checked).toBe(true);
    expect([box.id, box.name, box.className]).toEqual(["case", "bips", "crm-aw-check"]);
    expect(box.getAttribute("aria-label")).toBe("Cocher");
    expect(box.getAttribute("tabindex")).toBe("0");
    expect(box.disabled).toBe(false);
  });

  it("une case à cocher sans option : décochée, active, sans nom ni identifiant posés", () => {
    const box = checkbox();
    expect([box.checked, box.disabled, box.id, box.name, box.className]).toEqual([
      false,
      false,
      "",
      "",
      "",
    ]);
    expect(box.hasAttribute("aria-label")).toBe(false);
    expect(box.getAttribute("tabindex")).toBe("0");
  });

  it("une case à cocher grisée", () => {
    expect(checkbox({ disabled: true }).disabled).toBe(true);
  });

  it("un bouton radio : son groupe, sa valeur, son état, et sa place dans l'ordre de Tab", () => {
    const radio = radioButton({
      name: "modele",
      value: "petit",
      id: "modele-petit",
      checked: true,
    });
    expect(radio.type).toBe("radio");
    expect([radio.name, radio.value, radio.id, radio.checked]).toEqual([
      "modele",
      "petit",
      "modele-petit",
      true,
    ]);
    expect(radio.getAttribute("tabindex")).toBe("0");
    expect(radioButton({ name: "modele" }).checked).toBe(false);
  });

  it("un curseur à crans : ses bornes, son pas, sa valeur, et sa place dans l'ordre de Tab", () => {
    const range = slider({ max: 3, value: 2 });
    expect(range.type).toBe("range");
    expect([range.min, range.max, range.step, range.value]).toEqual(["0", "3", "1", "2"]);
    expect(range.getAttribute("tabindex")).toBe("0");
  });
});
