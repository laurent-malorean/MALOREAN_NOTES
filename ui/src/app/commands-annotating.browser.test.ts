// « Annoter la sélection » dans les commandes : le raccourci Cmd+Maj+M, la palette (grisée avec sa raison quand l'annotation
// n'est pas possible), et le champ de saisie autre que l'éditeur (le texte d'une carte d'annotation) qui ne l'annote pas.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { workspaceScreen } from "../../test-support/app-fixture";
import { connectCommands, type CommandsDeps } from "./commands";

const picker = document.createElement("dialog");
const log: string[] = [];
let reason: string | null = null;

const deps = {
  backend: { listAllNotes: async () => [], openWebAddress: async () => null },
  screen: { get: () => workspaceScreen() },
  picker,
  columns: { activePane: () => ({}) },
  tags: { clear: () => false },
  voice: { toggle: () => undefined, escape: () => false, inField: () => false },
  annotating: { annotate: () => void log.push("annoter"), unavailable: () => reason },
  annotationsDisplay: { toggle: () => void log.push("afficher / masquer les annotations") },
  run: () => undefined,
} as unknown as CommandsDeps;
const actions = connectCommands(deps);

beforeEach(() => {
  document.body.replaceChildren(picker);
  log.length = 0;
  reason = null;
});
afterEach(() => picker.close());

const press = (target: EventTarget, key: string, modifiers: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  });
  target.dispatchEvent(event);
  return event;
};
const field = () => picker.querySelector("input") as HTMLInputElement;
const type = (text: string) => {
  field().value = text;
  field().dispatchEvent(new Event("input"));
};
const option = () => picker.querySelector<HTMLElement>(".picker-option") as HTMLElement;

describe("« Annoter la sélection »", () => {
  it("la commande annote la sélection de la colonne active", () => {
    actions["annotate-selection"]();
    expect(log).toEqual(["annoter"]);
  });

  it("Cmd+Maj+M l'annote, où que soit le curseur, et garde la touche", () => {
    expect(press(document.body, "m", { metaKey: true, shiftKey: true }).defaultPrevented).toBe(
      true,
    );
    expect(log).toEqual(["annoter"]);
  });

  it("dans un autre champ de saisie (le texte d'une carte d'annotation), Cmd+Maj+M n'annote rien", () => {
    const textarea = document.createElement("textarea");
    document.body.append(textarea);
    expect(press(textarea, "m", { metaKey: true, shiftKey: true }).defaultPrevented).toBe(true);
    expect(log).toEqual([]);
  });

  it("la palette la grise avec sa raison quand l'annotation n'est pas possible : elle ne se lance pas", () => {
    reason = "Seule une note ordinaire s'annote";
    actions["command-palette"]();
    type("Annoter");
    expect(option().getAttribute("aria-disabled")).toBe("true");
    expect(option().querySelector(".picker-reason")?.textContent).toBe(reason);
    option().click();
    field().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(log).toEqual([]);
  });

  it("la palette ne grise qu'elle, et seulement quand une raison existe", () => {
    reason = "Sélectionnez d'abord un passage à annoter";
    actions["command-palette"]();
    expect(picker.querySelectorAll(".picker-option-disabled")).toHaveLength(1);
    picker.close();
    reason = null;
    actions["command-palette"]();
    expect(picker.querySelectorAll(".picker-option-disabled")).toHaveLength(0);
    type("Annoter");
    option().click();
    expect(log).toEqual(["annoter"]);
  });
});

describe("« Afficher / masquer les annotations »", () => {
  it("la commande bascule le panneau des annotations", () => {
    actions["toggle-annotations"]();
    expect(log).toEqual(["afficher / masquer les annotations"]);
  });

  it("Cmd+Maj+A le bascule et garde la touche", () => {
    expect(press(document.body, "a", { metaKey: true, shiftKey: true }).defaultPrevented).toBe(
      true,
    );
    expect(log).toEqual(["afficher / masquer les annotations"]);
  });
});
