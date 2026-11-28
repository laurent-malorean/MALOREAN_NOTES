import { EditorState } from "@codemirror/state";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, useCatalog } from "../../i18n";
import { findReplace } from "./find-replace";
import { longDate } from "./today";
import { statusText } from "./status-bar";

const FRENCH = import.meta.glob<string>("@locales/fr/*.ftl", {
  query: "?raw",
  import: "default",
  eager: true,
});

afterEach(() => {
  useCatalog();
  setLanguage("fr");
});

function phrase(text: string): string {
  const state = EditorState.create({ extensions: [findReplace()] });
  return state.phrase(text);
}

function shown(): string[] {
  const state = EditorState.create({ doc: "un deux trois" });
  return [
    statusText(state),
    statusText(state.update({ selection: { anchor: 0, head: 2 } }).state),
    longDate(new Date(2027, 2, 1)),
    longDate(new Date(2026, 7, 16)),
    phrase("Find"),
    phrase("replaced $ matches"),
  ];
}

describe("l'éditeur lit ses textes dans le catalogue", () => {
  it("affiche le français du catalogue, mot pour mot", () => {
    expect(shown()).toEqual([
      "3 mots · 13 caractères · 1 page",
      "Sélection : 1 mot · 2 caractères · 1 page",
      "1er mars 2027",
      "16 août 2026",
      "Rechercher",
      "occurrences remplacées : $",
    ]);
  });

  it("suit la langue de l'interface, et garde le français pour ce qui n'est pas traduit", () => {
    useCatalog({
      ...FRENCH,
      "/locales/en/editeur.ftl": [
        "editeur-selection = Selection: { $comptes }",
        "editeur-recherche-rechercher = Find",
      ].join("\n"),
      "/locales/en/commun.ftl":
        "commun-jour-du-mois = { $categorie ->\n    [one] { $jour }st\n   *[other] { $jour }\n  }",
    });
    setLanguage("en");
    expect(shown()).toEqual([
      "3 mots · 13 caractères · 1 page",
      "Selection: 1 mot · 2 caractères · 1 page",
      "March 1st, 2027",
      "August 16, 2026",
      "Find",
      "occurrences remplacées : $",
    ]);
  });
});
