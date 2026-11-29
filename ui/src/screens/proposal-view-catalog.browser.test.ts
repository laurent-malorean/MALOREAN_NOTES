import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../i18n";
import { DISPLAY_TOOLS } from "../state/format-bar";
import { noSelection, WRITING_ACTIONS } from "../state/writing-assist";
import { buildDisplayTools, showFullScreen } from "./editor-tools";
import { buildFormatBar } from "./format-bar";
import { showProposal } from "./proposal-view";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function proposal(): string[] {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  showProposal(dialog, {
    action: WRITING_ACTIONS[0]?.label ?? "",
    proposal: new Promise(() => undefined),
    replace: () => undefined,
    insertBelow: () => undefined,
    error: () => undefined,
  });
  const texts = [
    dialog.getAttribute("aria-label") ?? "",
    dialog.querySelector("h2")?.textContent ?? "",
    ...[...dialog.querySelectorAll("h3")].map((title) => title.textContent ?? ""),
    dialog.querySelector(".proposal-text[role=status]")?.textContent ?? "",
    ...[...dialog.querySelectorAll("button")].map((button) => button.textContent ?? ""),
  ];
  dialog.close();
  return texts;
}

function tools(): string[] {
  const group = document.createElement("div");
  buildDisplayTools(group);
  const bar = document.createElement("div");
  buildFormatBar(bar, () => undefined);
  const full = document.createElement("button");
  showFullScreen(full, true);
  return [
    group.getAttribute("aria-label") ?? "",
    ...[...group.querySelectorAll("button")].map(
      (button) => button.getAttribute("aria-label") ?? "",
    ),
    bar.getAttribute("aria-label") ?? "",
    full.getAttribute("aria-label") ?? "",
  ];
}

describe("l'écriture lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(proposal()).toEqual([
      "Corriger la sélection",
      "Corriger la sélection",
      "Sélection",
      "Proposition",
      "Proposition en cours…",
      "Annuler",
      "Insérer dessous",
      "Remplacer",
    ]);
    expect(tools()).toEqual([
      "Affichage",
      "Focus",
      "Plan",
      "Machine à écrire",
      "Plein écran",
      "Claude",
      "Mise en forme",
      "Quitter le plein écran",
    ]);
    expect(WRITING_ACTIONS.map(noSelection)).toEqual([
      "Sélectionnez d'abord le texte à corriger",
      "Sélectionnez d'abord le texte à reformuler",
      "Sélectionnez d'abord le texte à résumer",
    ]);
    expect(DISPLAY_TOOLS).toHaveLength(5);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/commun.ftl": "commun-annuler = Cancel",
      "/locales/en/ecriture.ftl": [
        "ecriture-corriger = Correct",
        "ecriture-proposition-titre = { $action } the selection",
        "ecriture-plan = Outline",
        "ecriture-selectionner-corriger = Select the text to correct first",
      ].join("\n"),
    });
    setLanguage("en");
    expect(proposal()).toEqual([
      "Correct the selection",
      "Correct the selection",
      "Sélection",
      "Proposition",
      "Proposition en cours…",
      "Cancel",
      "Insérer dessous",
      "Remplacer",
    ]);
    expect(tools().slice(0, 3)).toEqual(["Affichage", "Focus", "Outline"]);
    expect(noSelection(WRITING_ACTIONS[0] as (typeof WRITING_ACTIONS)[number])).toBe(
      "Select the text to correct first",
    );
  });
});
