import { afterEach, describe, expect, it } from "vitest";
import "../../theme.css";
import "../../style.css";
import { openPicker, type PickerEntry } from "./picker";

interface Choice {
  readonly name: string;
  readonly reason?: string;
}

function open(choices: readonly Choice[]) {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  const chosen: string[] = [];
  openPicker(dialog, {
    label: "Commandes",
    placeholder: "Commande",
    empty: "Aucune commande",
    entries: (query) => choices.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())),
    describe: (choice): PickerEntry => ({
      label: choice.name,
      ...(choice.reason === undefined ? {} : { disabled: true, reason: choice.reason }),
    }),
    choose: (choice) => chosen.push(choice.name),
  });
  const input = dialog.querySelector("input") as HTMLInputElement;
  return { dialog, input, chosen };
}

function press(input: HTMLInputElement, key: string) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

const rows = (dialog: HTMLElement) => [...dialog.querySelectorAll<HTMLElement>("[role=option]")];
const selected = (dialog: HTMLElement) =>
  rows(dialog).map((row) => row.getAttribute("aria-selected"));

afterEach(() => document.body.replaceChildren());

const LIST: readonly Choice[] = [
  { name: "Annoter", reason: "Sélectionnez d'abord un passage" },
  { name: "Corriger" },
  { name: "Résumer", reason: "Aucune note ouverte" },
  { name: "Reformuler" },
];

describe("choix grisé du sélecteur", () => {
  it("montre un choix grisé avec sa raison, lue avec lui, sans classe ni attribut sur les autres", () => {
    const { dialog } = open(LIST);
    const [annotate, correct] = rows(dialog);
    expect(annotate?.getAttribute("aria-disabled")).toBe("true");
    expect(annotate?.classList.contains("picker-option-disabled")).toBe(true);
    expect(annotate?.querySelector(".picker-reason")?.textContent).toBe(
      "Sélectionnez d'abord un passage",
    );
    expect(annotate?.textContent).toBe("AnnoterSélectionnez d'abord un passage");
    expect(correct?.hasAttribute("aria-disabled")).toBe(false);
    expect(correct?.className).toBe("picker-option");
    expect(correct?.querySelector(".picker-reason")).toBeNull();
  });

  it("garde son nom et son détail, et met la raison après eux", () => {
    const dialog = document.createElement("dialog");
    document.body.replaceChildren(dialog);
    openPicker(dialog, {
      label: "Commandes",
      placeholder: "Commande",
      empty: "Aucune commande",
      entries: () => ["x"],
      describe: () => ({
        label: "Annoter",
        detail: "⇧⌘M",
        disabled: true,
        reason: "Pas de passage",
      }),
      choose: () => undefined,
    });
    const row = dialog.querySelector("[role=option]") as HTMLElement;
    expect([...row.children].map((child) => child.className)).toEqual([
      "picker-label",
      "picker-detail",
      "picker-reason",
    ]);
  });

  it("un choix grisé sans raison reste grisé", () => {
    const dialog = document.createElement("dialog");
    document.body.replaceChildren(dialog);
    openPicker(dialog, {
      label: "Commandes",
      placeholder: "Commande",
      empty: "Aucune commande",
      entries: () => ["x"],
      describe: () => ({ label: "Annoter", disabled: true }),
      choose: () => undefined,
    });
    const row = dialog.querySelector("[role=option]") as HTMLElement;
    expect(row.getAttribute("aria-disabled")).toBe("true");
    expect(row.querySelector(".picker-reason")).toBeNull();
  });

  it("le premier choix en avant est le premier qui n'est pas grisé", () => {
    const { dialog, input } = open(LIST);
    expect(selected(dialog)).toEqual(["false", "true", "false", "false"]);
    expect(input.getAttribute("aria-activedescendant")).toBe("picker-option-1");
  });

  it("les flèches sautent les choix grisés, dans les deux sens, sans sortir de la liste", () => {
    const { dialog, input } = open(LIST);
    press(input, "ArrowDown");
    expect(selected(dialog)).toEqual(["false", "false", "false", "true"]);
    press(input, "ArrowDown");
    expect(selected(dialog)).toEqual(["false", "false", "false", "true"]);
    press(input, "ArrowUp");
    expect(selected(dialog)).toEqual(["false", "true", "false", "false"]);
    press(input, "ArrowUp");
    expect(selected(dialog)).toEqual(["false", "true", "false", "false"]);
  });

  it("Entrée ne choisit jamais un choix grisé", () => {
    const { dialog, input, chosen } = open(LIST);
    press(input, "Enter");
    expect(chosen).toEqual(["Corriger"]);
    expect(dialog.open).toBe(false);
  });

  it("un clic sur un choix grisé ne choisit rien et ne ferme pas la fenêtre", () => {
    const { dialog, chosen } = open(LIST);
    rows(dialog)[0]?.click();
    rows(dialog)[2]?.click();
    expect(chosen).toEqual([]);
    expect(dialog.open).toBe(true);
  });

  it("taper revient au premier choix qui n'est pas grisé", () => {
    const { dialog, input } = open(LIST);
    press(input, "ArrowDown");
    input.value = "o";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(rows(dialog).map((row) => row.querySelector(".picker-label")?.textContent)).toEqual([
      "Annoter",
      "Corriger",
      "Reformuler",
    ]);
    expect(selected(dialog)).toEqual(["false", "true", "false"]);
  });

  it("quand tous les choix sont grisés, aucun n'est en avant et Entrée ne fait rien", () => {
    const { dialog, input, chosen } = open([
      { name: "Annoter", reason: "Sélectionnez d'abord un passage" },
      { name: "Résumer", reason: "Aucune note ouverte" },
    ]);
    expect(selected(dialog)).toEqual(["false", "false"]);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    press(input, "ArrowDown");
    press(input, "ArrowUp");
    press(input, "Enter");
    expect(chosen).toEqual([]);
    expect(dialog.open).toBe(true);
    expect(selected(dialog)).toEqual(["false", "false"]);
  });
});
